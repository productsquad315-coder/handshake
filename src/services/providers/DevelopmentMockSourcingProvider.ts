import { Prospect } from '@/data/mock';
import { ISourcingProvider, SourcingCriteria } from './ISourcingProvider';

export class DevelopmentMockSourcingProvider implements ISourcingProvider {
  id = 'mock';
  name = 'Development Simulation';
  isMock = true;

  async search(criteria: SourcingCriteria, limit: number = 20): Promise<Prospect[]> {
    // Simulate network delay
    await new Promise(resolve => setTimeout(resolve, 2000));

    const mockNames = ['Sarah Chen', 'Arjun Mehta', 'James Wilson', 'Elena Rodriguez', 'David Kim'];
    const mockCompanies = ['Acme Corp', 'Nova Tech', 'Orbit Inc', 'Apex', 'Nexus'];
    const mockTitles = ['Founder', 'CEO', 'VP Engineering', 'CTO', 'Director of Product'];

    const numProspects = Math.min(Math.floor(Math.random() * 5) + 5, limit); // 5 to 9 prospects
    const results: Prospect[] = [];

    const now = new Date().toISOString();
    for (let i = 0; i < numProspects; i++) {
      const name = mockNames[i % mockNames.length];
      const company = mockCompanies[i % mockCompanies.length];
      const prospect: Prospect = {
        id: crypto.randomUUID(),
        icpSegmentId: criteria.segmentId,
        name,
        company,
        domain: company.toLowerCase().replace(' ', '') + '.com',
        title: mockTitles[i % mockTitles.length],
        fitScore: 0,
        status: 'Sourced', // Updated to match Review-first workflow
        provenance: {
          provider: 'mock',
          retrievedAt: now,
          sourceUrl: 'simulated'
        },
        createdAt: now,
      };
      results.push(prospect);
    }

    return results;
  }
}
