import { Prospect, PersonCandidate, RoleCategory } from '@/data/mock';
import { IPeopleDiscoveryProvider } from './IPeopleDiscoveryProvider';

export class PublicWebsitePeopleDiscoveryProvider implements IPeopleDiscoveryProvider {
  id = 'public_website';
  name = 'Public Website Discovery';
  isMock = false;

  private targetPaths = ['/about', '/about-us', '/team', '/our-team', '/leadership', '/meet-our-team', '/doctors', '/providers'];

  async discoverPeople(organization: Prospect): Promise<PersonCandidate[]> {
    if (!organization.provenance?.sourceUrl) {
      return [];
    }
    
    let baseUrl = organization.provenance.sourceUrl;
    if (!baseUrl.startsWith('http')) {
      baseUrl = 'https://' + baseUrl;
    }

    try {
      const candidates: PersonCandidate[] = [];
      const visited = new Set<string>();
      
      const homeHtml = await this.fetchHtml(baseUrl);
      if (!homeHtml) return [];
      visited.add(baseUrl);

      candidates.push(...this.extractCandidates(homeHtml, baseUrl, organization));

      const links = this.extractLinks(homeHtml, baseUrl);
      const teamLinks = links.filter(l => this.targetPaths.some(p => l.toLowerCase().includes(p)));
      
      let pagesFetched = 0;
      for (const link of teamLinks) {
        if (visited.has(link) || pagesFetched >= 3) continue;
        const html = await this.fetchHtml(link);
        if (html) {
          candidates.push(...this.extractCandidates(html, link, organization));
          pagesFetched++;
        }
        visited.add(link);
      }

      const uniqueCandidates = this.deduplicateCandidates(candidates);
      return this.rankCandidates(uniqueCandidates);
    } catch (e) {
      console.error('PublicWebsitePeopleDiscovery error:', e);
      return [];
    }
  }

  private async fetchHtml(url: string): Promise<string | null> {
    if (typeof window !== 'undefined' && (window as any).electronAPI) {
      try {
        const response = await (window as any).electronAPI.webFetch(url);
        if (response.success) {
          return response.data;
        }
      } catch (e) {
        return null;
      }
    }
    return null;
  }

  private extractLinks(html: string, baseUrl: string): string[] {
    const links: string[] = [];
    const hrefRegex = /href=["']([^"']+)["']/g;
    let match;
    while ((match = hrefRegex.exec(html)) !== null) {
      const href = match[1];
      if (href.startsWith('http')) {
        if (href.includes(new URL(baseUrl).hostname)) {
          links.push(href);
        }
      } else if (href.startsWith('/')) {
        links.push(new URL(href, baseUrl).toString());
      }
    }
    return Array.from(new Set(links));
  }

  private extractCandidates(html: string, sourceUrl: string, org: Prospect): PersonCandidate[] {
    const candidates: PersonCandidate[] = [];
    
    const textContext = html.replace(/<style[^>]*>[\s\S]*?<\/style>/gi, '')
                           .replace(/<script[^>]*>[\s\S]*?<\/script>/gi, '')
                           .replace(/<[^>]+>/g, ' ');

    const patterns = [
      /(?:Dr\.\s+)?([A-Z][a-z]+ [A-Z][a-z]+)(?:\s*[-|,]\s*)(Founder|Owner|Medical Director|Practice Manager|Director of Operations|CEO|Chief Executive Officer|Director)/gi,
      /(Founder|Owner|Medical Director|Practice Manager|Director of Operations|CEO|Chief Executive Officer|Director)(?:\s*[-|:]\s*)(?:Dr\.\s+)?([A-Z][a-z]+ [A-Z][a-z]+)/gi
    ];

    for (const pattern of patterns) {
      let match;
      while ((match = pattern.exec(textContext)) !== null) {
        const name = match[1].toLowerCase() === match[1] ? match[2] : match[1]; 
        const rawTitle = match[1].toLowerCase() === match[1] ? match[1] : match[2];
        const fullName = name.trim();
        
        if (fullName.length > 30 || rawTitle.length > 50) continue;

        candidates.push({
          id: crypto.randomUUID(),
          prospectId: org.id,
          fullName,
          title: rawTitle.trim(),
          roleCategory: this.normalizeTitle(rawTitle),
          organizationName: org.company,
          evidence: {
            sourceUrl: sourceUrl,
            sourceType: 'Public Website',
            excerpt: '"' + match[0].trim() + '"',
            retrievedAt: new Date().toISOString()
          },
          provider: this.id,
          confidence: 'high',
          discoveredAt: new Date().toISOString(),
          status: 'discovered'
        });
      }
    }

    return candidates;
  }

  private normalizeTitle(title: string): RoleCategory {
    const lower = title.toLowerCase();
    if (lower.includes('founder') || lower.includes('owner')) return 'founder_owner';
    if (lower.includes('director of operations') || lower.includes('operations')) return 'operations';
    if (lower.includes('practice manager')) return 'practice_manager';
    if (lower.includes('ceo') || lower.includes('chief')) return 'executive';
    if (lower.includes('medical director') || lower.includes('lead physician')) return 'clinical_leadership';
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
