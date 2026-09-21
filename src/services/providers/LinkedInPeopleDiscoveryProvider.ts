import { Prospect, PersonCandidate, RoleCategory } from '@/data/mock';
import { IPeopleDiscoveryProvider } from './IPeopleDiscoveryProvider';

export class LinkedInPeopleDiscoveryProvider implements IPeopleDiscoveryProvider {
  id = 'linkedin_people';
  name = 'LinkedIn People Discovery';
  isMock = false;

  async discoverPeople(organization: Prospect): Promise<PersonCandidate[]> {
    if (!organization.enrichmentData?.linkedInUrl?.value) {
      return [];
    }
    
    const companyUrl = organization.enrichmentData.linkedInUrl.value;

    try {
      if (typeof window !== 'undefined' && (window as any).electronAPI) {
        // Ensure browser is running first!
        await (window as any).electronAPI.linkedin.ensureBrowserRunning();
        const response = await (window as any).electronAPI.linkedin.discoverPeople(companyUrl);
        if (response && response.success && response.results) {
          const candidates: PersonCandidate[] = response.results.map((r: any) => ({
            id: crypto.randomUUID(),
            prospectId: organization.id,
            fullName: r.name,
            title: r.title || null,
            roleCategory: this.normalizeTitle(r.title || ''),
            organizationName: organization.company,
            evidence: {
              sourceUrl: r.linkedinUrl,
              sourceType: 'LinkedIn',
              excerpt: `Found on ${organization.name} LinkedIn People page as ${r.title || 'employee'}`,
              retrievedAt: new Date().toISOString()
            },
            provider: this.id,
            confidence: 'high',
            discoveredAt: new Date().toISOString(),
            status: 'discovered'
          }));

          const uniqueCandidates = this.deduplicateCandidates(candidates);
          return this.rankCandidates(uniqueCandidates);
        }
      }
      return [];
    } catch (e) {
      console.error('LinkedInPeopleDiscovery error:', e);
      return [];
    }
  }

  private normalizeTitle(title: string): RoleCategory {
    const lower = title.toLowerCase();
    if (lower.includes('founder') || lower.includes('owner')) return 'founder_owner';
    if (lower.includes('director of operations') || lower.includes('operations')) return 'operations';
    if (lower.includes('practice manager')) return 'practice_manager';
    if (lower.includes('ceo') || lower.includes('chief') || lower.includes('managing director')) return 'executive';
    if (lower.includes('medical director') || lower.includes('lead physician')) return 'clinical_leadership';
    if (lower.includes('technology') || lower.includes('digital') || lower.includes('transformation')) return 'technology';
    return 'other';
  }

  private deduplicateCandidates(candidates: PersonCandidate[]): PersonCandidate[] {
    const seen = new Set<string>();
    return candidates.filter(c => {
      const key = c.fullName.toLowerCase();
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  }

  private rankCandidates(candidates: PersonCandidate[]): PersonCandidate[] {
    const roleWeights: Record<RoleCategory, number> = {
      'founder_owner': 100,
      'executive': 90,
      'practice_manager': 80,
      'operations': 70,
      'clinical_leadership': 60,
      'technology': 50,
      'other': 10,
      'unknown': 0
    };

    return candidates.sort((a, b) => roleWeights[b.roleCategory] - roleWeights[a.roleCategory]);
  }
}
