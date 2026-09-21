import { Prospect } from '@/data/mock';
import { ProspectRepository } from '@/repositories/ProspectRepository';
import { ICPSegmentService } from './ICPSegmentService';
import { ISourcingProvider } from './providers/ISourcingProvider';
import { EventService } from './EventService';

import { ILinkedInBrowserProvider } from './providers/ILinkedInBrowserProvider';
import { LinkedInSearchCompiler } from './providers/LinkedInSearchCompiler';
import { canonicalizeLinkedInUrl } from '../utils/linkedinUrl';

export interface SourcingResult {
  runId: string;
  source: string;
  searchSpecification: any;
  timestamp: string;
  discoveredProspects: Prospect[];
  newProspects: Prospect[];
  duplicateProspects: Prospect[];
  failedRecords: number;
  health: string;
  errorReason?: string;
}

export class SourcingService {
  private providers = new Map<string, ISourcingProvider>();
  private linkedinProvider?: ILinkedInBrowserProvider;

  constructor(
    private repo: ProspectRepository,
    private icpService: ICPSegmentService,
    private eventService?: EventService,
    linkedinProvider?: ILinkedInBrowserProvider
  ) {
    this.linkedinProvider = linkedinProvider;
  }

  async runLinkedInSearch(segmentId: string): Promise<SourcingResult> {
    if (!this.linkedinProvider) throw new Error('LinkedIn provider not configured');

    const runId = crypto.randomUUID();
    const timestamp = new Date().toISOString();
    
    const segment = await this.icpService.getAllSegments().then(segs => segs.find(s => s.id === segmentId));
    if (!segment) throw new Error('Segment not found');

    if (this.linkedinProvider.ensureBrowserRunning) {
      const launchResult = await this.linkedinProvider.ensureBrowserRunning();
      if (!launchResult.success) {
         if (this.eventService) await this.eventService.logEvent({ type: 'LinkedInSearchFailed', actor: 'system', outcome: `Browser launch failed: ${launchResult.errorReason}` });
         return { runId, source: 'linkedin_search', searchSpecification: segment.searchSpecification, timestamp, discoveredProspects: [], newProspects: [], duplicateProspects: [], failedRecords: 0, health: launchResult.health || 'error', errorReason: launchResult.errorReason };
      }
    }

    const health = await this.linkedinProvider.checkHealth();
    if (health !== 'ready') {
      if (this.eventService) await this.eventService.logEvent({ type: 'LinkedInSearchFailed', actor: 'system', outcome: `Health check failed: ${health}` });
      return { runId, source: 'linkedin_search', searchSpecification: segment.searchSpecification, timestamp, discoveredProspects: [], newProspects: [], duplicateProspects: [], failedRecords: 0, health };
    }

    if (this.eventService) await this.eventService.logEvent({ type: 'LinkedInSearchStarted', actor: 'system', metadata: { segmentId, spec: segment.searchSpecification } });

    const compiledSpec = LinkedInSearchCompiler.compile(segment, 'company');
    const searchResult = await this.linkedinProvider.search(compiledSpec);
    
    if (!searchResult.success) {
      if (this.eventService) await this.eventService.logEvent({ type: 'LinkedInSearchFailed', actor: 'system', outcome: `Search failed: ${searchResult.health}` });
      return { runId, source: 'linkedin_search', searchSpecification: segment.searchSpecification, timestamp, discoveredProspects: [], newProspects: [], duplicateProspects: [], failedRecords: 0, health: searchResult.health };
    }

    const existingProspects = await this.repo.getProspects();
    
    const discoveredProspects: Prospect[] = [];
    const newProspects: Prospect[] = [];
    const duplicateProspects: Prospect[] = [];
    let failedRecords = 0;

    for (const res of searchResult.results) {
      const canonicalUrl = canonicalizeLinkedInUrl(res.linkedinUrl);
      if (!canonicalUrl) {
        failedRecords++;
        continue;
      }
      // Exact deduplication by canonical URL
      const isDuplicate = existingProspects.some(p => canonicalizeLinkedInUrl(p.enrichmentData?.linkedInUrl?.value as string || '') === canonicalUrl);
      
      const p: Prospect = {
        id: crypto.randomUUID(),
        name: res.name || 'Unknown',
        title: res.headline && res.headline !== 'NOT_OBSERVED' ? res.headline : 'Organization',
        company: res.currentCompany || res.name || 'Unknown',
        location: res.location && res.location !== 'NOT_OBSERVED' ? res.location : undefined,
        status: 'Sourced',
        icpSegmentId: segmentId,
        environment: 'development',
        createdAt: timestamp,
        fitScore: 0,
        enrichmentData: {
          linkedInUrl: { value: canonicalUrl, source: 'linkedin_search', timestamp, confidence: 'high' }
        },
        provenance: {
          provider: 'linkedin',
          sourceId: canonicalUrl,
          retrievedAt: timestamp,
          sourceUrl: canonicalUrl,
          confidence: 100
        }
      };


      discoveredProspects.push(p);

      if (isDuplicate) {
        duplicateProspects.push(p);
        if (this.eventService) await this.eventService.logEvent({ type: 'ProspectDeduplicated', actor: 'system', metadata: { url: canonicalUrl } });
      } else {
        newProspects.push(p);
        if (this.eventService) await this.eventService.logEvent({ type: 'ProspectCreated', actor: 'system', metadata: { url: canonicalUrl } });
      }
    }

    if (newProspects.length > 0) {
      await this.repo.saveProspects(newProspects);
    }

    if (this.eventService) await this.eventService.logEvent({ type: 'LinkedInSearchCompleted', actor: 'system', metadata: { newCount: newProspects.length, dupCount: duplicateProspects.length } });

    // DIAGNOSTIC LOGGING
    console.log(`[DIAGNOSTIC] Provider extracted: ${searchResult.results?.length || 0}`);
    console.log(`[DIAGNOSTIC] SourcingService accepted: ${discoveredProspects.length}`);
    console.log(`[DIAGNOSTIC] Review received: ${discoveredProspects.length}`);
    if (discoveredProspects.length > 0) {
      console.log(`[DIAGNOSTIC] First 3 Orgs:`, JSON.parse(JSON.stringify(discoveredProspects.slice(0, 3))));
    }

    return {
      runId,
      source: 'linkedin_search',
      searchSpecification: segment.searchSpecification,
      timestamp,
      discoveredProspects,
      newProspects,
      duplicateProspects,
      failedRecords,
      health: searchResult.health
    };
  }


  registerProvider(provider: ISourcingProvider) {
    this.providers.set(provider.id, provider);
  }
  getProviders() {
    const list = Array.from(this.providers.values());
    if (this.linkedinProvider) {
      list.push({
        id: 'linkedin',
        name: 'LinkedIn',
        isMock: false,
        search: async () => { throw new Error('Use runLinkedInSearch directly'); }
      });
    }
    return list;
  }


  async runSourcing(segmentId: string, providerId: string, limit: number = 20): Promise<Prospect[]> {
    const provider = this.providers.get(providerId);
    if (!provider) {
      throw new Error(`Sourcing provider '${providerId}' is not registered.`);
    }

    const segment = await this.icpService.getAllSegments().then(segs => segs.find(s => s.id === segmentId));
    if (!segment) throw new Error('Segment not found');

    const criteria = {
      segmentId: segment.id,
      segmentName: segment.name,
      searchSpecification: segment.searchSpecification,
      geography: segment.geography,
      hardFilters: segment.hardFilters
    };

    if (this.eventService) {
      await this.eventService.logEvent({
         type: 'sourcing_run_started',
         actor: 'system',
         metadata: { segmentId, providerId, isMock: provider.isMock }
      });
    }

    try {
      const results = await provider.search(criteria, limit);
      
      if (this.eventService && !provider.isMock) {
         await this.eventService.logEvent({
            type: 'sourcing_run_completed',
            actor: 'system',
            metadata: { segmentId, providerId, resultCount: results.length }
         });
      }

      return results;
    } catch (error: any) {
      if (this.eventService) {
         await this.eventService.logEvent({
            type: 'sourcing_run_failed',
            actor: 'system',
            metadata: { segmentId, providerId, error: error.message }
         });
      }
      throw error;
    }
  }

  // Deterministic deduplication
  async deduplicate(prospects: Prospect[]): Promise<{ unique: Prospect[]; duplicates: Prospect[] }> {
    const existing = await this.repo.getProspects();
    const existingDomains = new Set(existing.filter(p => p.domain).map(p => p.domain));
    const existingNames = new Set(existing.map(p => p.company ? (p.company.toLowerCase() + (p.location ? p.location.toLowerCase() : '')) : p.name.toLowerCase()));
    const existingSourceIds = new Set(existing.filter(p => p.provenance?.sourceId).map(p => p.provenance!.sourceId!));

    const unique: Prospect[] = [];
    const duplicates: Prospect[] = [];

    for (const p of prospects) {
      const companyLocationKey = p.company ? (p.company.toLowerCase() + (p.location ? p.location.toLowerCase() : '')) : p.name.toLowerCase();

      if (
        (p.provenance?.sourceId && existingSourceIds.has(p.provenance.sourceId)) ||
        (p.domain && existingDomains.has(p.domain)) || 
        existingNames.has(companyLocationKey)
      ) {
        duplicates.push(p);
      } else {
        unique.push(p);
        // Add to sets so we dedupe within the same batch as well
        if (p.provenance?.sourceId) existingSourceIds.add(p.provenance.sourceId);
        if (p.domain) existingDomains.add(p.domain);
        existingNames.add(companyLocationKey);
      }
    }

    return { unique, duplicates };
  }

  async importProspects(prospects: Prospect[]): Promise<void> {
    const p = prospects.map(prospect => ({ ...prospect, status: 'Review' as any }));
    await this.repo.saveProspects(p);
    
    if (this.eventService) {
       for (const prospect of p) {
          if (prospect.provenance?.provider !== 'mock') {
            await this.eventService.logEvent({
               type: 'prospect_sourced',
               actor: 'system',
               prospectId: prospect.id,
               metadata: { provider: prospect.provenance?.provider }
            });
          }
       }
    }
  }
}
