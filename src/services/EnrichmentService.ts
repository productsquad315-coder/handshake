import { Prospect, ProspectEnrichment, EnrichedField, LinkedInEvidence } from '@/data/mock';
import { ProspectRepository } from '@/repositories/ProspectRepository';
import { EventService } from './EventService';
import { ILinkedInBrowserProvider } from './providers/ILinkedInBrowserProvider';

export class EnrichmentService {
  private linkedinProvider?: ILinkedInBrowserProvider;

  constructor(
    private repo: ProspectRepository,
    private eventService?: EventService,
    linkedinProvider?: ILinkedInBrowserProvider
  ) {
    this.linkedinProvider = linkedinProvider;
  }

  async enrichLinkedInProfile(prospectId: string): Promise<Prospect> {
    if (!this.linkedinProvider) throw new Error('LinkedIn provider not configured');

    const prospects = await this.repo.getProspects();
    const prospect = prospects.find(p => p.id === prospectId);
    
    if (!prospect) throw new Error('Prospect not found');

    const profileUrl = prospect.enrichmentData?.linkedInUrl?.value || '';
    if (!profileUrl || typeof profileUrl !== 'string' || !profileUrl.includes('linkedin.com')) {
       throw new Error('Valid LinkedIn URL required for enrichment');
    }

    if (this.eventService) await this.eventService.logEvent({ type: 'LinkedInProfileOpened', actor: 'system', prospectId });

    const result = await this.linkedinProvider.extractProfile(profileUrl);

    if (!result || !result.name) { // Wait, extractProfile returns `{ success, health, data }` in M34. Let's fix this depending on provider response.
       // Actually `extractProfile` returns `LinkedInProfileEvidence | null` from ILinkedInBrowserProvider interface!
       if (this.eventService) await this.eventService.logEvent({ type: 'LinkedInProfileExtractionFailed', actor: 'system', prospectId });
       return prospect;
    }

    const now = new Date().toISOString();

    const evidence: LinkedInEvidence[] = [];
    const addEvidence = (field: string, value: any) => {
      const isObserved = value && value !== 'NOT_OBSERVED' && value !== 'Unknown';
      evidence.push({
        field,
        value: isObserved ? value : null,
        sourceUrl: profileUrl,
        sourceType: 'linkedin_rendered_page',
        observedAt: now,
        confidence: isObserved ? 'observed' : 'not_observed'
      });
    };

    addEvidence('name', result.name);
    addEvidence('headline', result.headline);
    addEvidence('currentCompany', result.currentCompany);
    addEvidence('location', result.location);
    addEvidence('about', result.about);
    addEvidence('openToWork', result.openToWork);

    if (!prospect.enrichmentData) prospect.enrichmentData = {};
    prospect.enrichmentData.evidence = evidence;

    prospect.status = 'Enriched';

    await this.repo.saveProspects([prospect]);

    if (this.eventService) await this.eventService.logEvent({ type: 'ProspectEnrichmentUpdated', actor: 'system', prospectId });
    if (this.eventService) await this.eventService.logEvent({ type: 'LinkedInProfileExtractionCompleted', actor: 'system', prospectId });

    return prospect;
  }


  async simulateEnrichment(prospectId: string): Promise<Prospect> {
    const prospects = await this.repo.getProspects();
    const prospect = prospects.find(p => p.id === prospectId);
    
    if (!prospect) throw new Error('Prospect not found');

    // First mark as Enriching
    prospect.status = 'Enriching';
    await this.repo.saveProspects([prospect]);

    // Simulate network latency (2 seconds)
    await new Promise(resolve => setTimeout(resolve, 2000));

    const now = new Date().toISOString();

    const createField = (value: string | string[], source: string, confidence: 'high' | 'medium' | 'low' = 'high'): EnrichedField => ({
      value,
      source,
      timestamp: now,
      confidence
    });

    const mockEnrichment: ProspectEnrichment = {
      linkedInUrl: createField(`linkedin.com/in/${prospect.name.toLowerCase().replace(' ', '')}`, 'LinkedIn Profile', 'high'),
      location: createField('San Francisco, CA', 'LinkedIn Profile', 'high'),
      companySize: createField('50-200', 'Clearbit API', 'medium'),
      industry: createField('Computer Software', 'Company Website', 'high'),
      technologies: createField(['React', 'TypeScript', 'Node.js'], 'Wappalyzer API', 'high'),
    };

    // Randomly add some recent activity for realism
    if (Math.random() > 0.5) {
      mockEnrichment.recentActivity = createField('Posted about AI agents 2 days ago', 'LinkedIn Post', 'medium');
    }

    prospect.status = 'Enriched';
    prospect.enrichmentData = mockEnrichment;
    prospect.lastEnrichedAt = now;

    await this.repo.saveProspects([prospect]);

    if (this.eventService) {
      await this.eventService.logEvent({
        type: 'prospect_enriched',
        prospectId: prospect.id,
        actor: 'system',
        previousState: 'Enriching',
        nextState: 'Enriched',
        metadata: { fieldsAdded: Object.keys(mockEnrichment).length }
      });
    }

    return prospect;
  }

  async runBatchEnrichment(prospectIds: string[], onProgress: (completed: number, total: number) => void): Promise<void> {
    const total = prospectIds.length;
    let completed = 0;
    
    for (const id of prospectIds) {
      await this.simulateEnrichment(id);
      completed++;
      onProgress(completed, total);
    }
  }
}
