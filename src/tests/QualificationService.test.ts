import { QualificationService } from '../services/QualificationService';

// Mock classes
class MockProspectRepository {
  prospects: any[] = [];
  async getProspects() { return this.prospects; }
  async saveProspects(p: any[]) { this.prospects = p; }
}

class MockICPSegmentService {
  segments: any[] = [];
  async getAllSegments() { return this.segments; }
}

export async function runTests() {
  const repo = new MockProspectRepository();
  const icp = new MockICPSegmentService();
  const service = new QualificationService(repo as any, icp as any);

  // 1. Geography Include Test
  icp.segments = [{
    id: 'seg-1',
    geography: { mode: 'include', countries: ['United States'], regions: [], cities: [] },
    hardFilters: [],
    scoringRubric: []
  }];

  repo.prospects = [{
    id: 'p-1',
    icpSegmentId: 'seg-1',
    company: 'Test Corp',
    location: 'Austin, Texas, United States',
    enrichmentData: {}
  }];

  let p = await service.qualifyProspect('p-1');
  if (p.qualificationData?.isDisqualified === true) throw new Error('Should pass include geo');

  // 2. Geography Exclude Test
  icp.segments = [{
    id: 'seg-2',
    geography: { mode: 'exclude', countries: ['Canada'], regions: [], cities: [] },
    hardFilters: [],
    scoringRubric: []
  }];

  repo.prospects = [{
    id: 'p-2',
    icpSegmentId: 'seg-2',
    company: 'Test Corp',
    location: 'Toronto, Canada',
    enrichmentData: {}
  }];

  p = await service.qualifyProspect('p-2');
  if (p.qualificationData?.isDisqualified === false) throw new Error('Should fail exclude geo');

  // 3. Deterministic Soft Signal Test
  icp.segments = [{
    id: 'seg-3',
    geography: null,
    hardFilters: [],
    scoringRubric: [{ id: '1', description: 'Uses React', weight: 'high' }]
  }];

  repo.prospects = [{
    id: 'p-3',
    icpSegmentId: 'seg-3',
    company: 'Test Corp',
    location: 'Unknown',
    enrichmentData: { technologies: ['React', 'Node'] }
  }];

  p = await service.qualifyProspect('p-3');
  if (p.qualificationData?.score !== 35) throw new Error('Score should be exactly 35 deterministically');
  
  console.log('All deterministic qualification tests passed!');
}
