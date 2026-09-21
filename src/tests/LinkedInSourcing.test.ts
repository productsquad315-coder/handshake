// @ts-nocheck
import { SourcingService } from '../services/SourcingService';
import { EnrichmentService } from '../services/EnrichmentService';
import { MockLinkedInBrowserProvider } from '../services/providers/MockLinkedInBrowserProvider';
import { LocalStorageAdapter } from '../infrastructure/storage/LocalStorageAdapter';
import { ProspectRepository } from '../repositories/ProspectRepository';
import { ICPSegmentRepository } from '../repositories/ICPSegmentRepository';
import { ICPSegmentService } from '../services/ICPSegmentService';
import { EventRepository } from '../repositories/EventRepository';
import { EventService } from '../services/EventService';
import { canonicalizeLinkedInUrl } from '../utils/linkedinUrl';

async function runTests() {
  const storage = new LocalStorageAdapter();
  await storage._clearInMemory();

  const provider = new MockLinkedInBrowserProvider();
  const prospectRepo = new ProspectRepository(storage);
  const segmentRepo = new ICPSegmentRepository(storage);
  const icpService = new ICPSegmentService(segmentRepo);
  const eventRepo = new EventRepository(storage);
  const eventService = new EventService(eventRepo);

  const sourcingService = new SourcingService(prospectRepo, icpService, eventService, provider);
  const enrichmentService = new EnrichmentService(prospectRepo, eventService, provider);

  await segmentRepo.saveSegments([{
    id: 'test-seg',
    brandId: 'brand-1',
    name: 'Test',
    description: 'Test',
    hardFilters: [],
    scoringRubric: [],
    evidenceMapping: [],
    searchSpecification: 'test query',
    version: 1,
    createdAt: '',
    updatedAt: ''
  }]);

  const segmentId = 'test-seg';

  console.log('Testing URL Canonicalization...');
  if (canonicalizeLinkedInUrl('https://www.linkedin.com/in/user/?trackingId=123') !== 'https://www.linkedin.com/in/user') throw new Error('Fail');
  
  console.log('Testing Search deduplicates results...');
  const res = await sourcingService.runLinkedInSearch(segmentId);
  if (res.health !== 'ready') throw new Error('Fail');
  if (res.newProspects.length !== 2) throw new Error('Fail');
  if (res.duplicateProspects.length !== 1) throw new Error('Fail');

  console.log('Testing Malformed URLs fail safely...');
  await segmentRepo.saveSegments([{
    id: 'test-seg2',
    brandId: 'brand-1',
    name: 'Test',
    description: 'Test',
    hardFilters: [],
    scoringRubric: [],
    evidenceMapping: [],
    searchSpecification: 'malformed',
    version: 1,
    createdAt: '',
    updatedAt: ''
  }]);
  const resM = await sourcingService.runLinkedInSearch('test-seg2');
  if (resM.failedRecords !== 1) throw new Error('Fail');

  console.log('Testing Profile Enrichment captures evidence...');
  const prospect = res.newProspects[0];
  const enriched = await enrichmentService.enrichLinkedInProfile(prospect.id);
  const nameEvidence = enriched.enrichmentData?.evidence?.find((e: any) => e.field === 'name');
  if (nameEvidence?.value !== 'Mock User') throw new Error('Fail');

  console.log('Testing Profile Enrichment handles missing fields...');
  await prospectRepo.saveProspects([{
    id: 'missing-field',
    name: 'Missing',
    title: 'Unknown',
    company: 'Unknown',
    status: 'Sourced',
    icpSegmentId: segmentId,
    environment: 'development',
    createdAt: '',
    updatedAt: '',
    fitScore: 0,
    enrichmentData: { linkedInUrl: { value: 'https://www.linkedin.com/in/missing-field', source: '', timestamp: '', confidence: 'high' } }
  }]);

  const enriched2 = await enrichmentService.enrichLinkedInProfile('missing-field');
  const headlineEvidence = enriched2.enrichmentData?.evidence?.find((e: any) => e.field === 'headline');
  if (headlineEvidence?.value !== null) throw new Error('Fail');
  if (headlineEvidence?.confidence !== 'not_observed') throw new Error('Fail');

  console.log('All tests passed.');
}
