import { Prospect, PersonCandidate, ContactCandidate } from '@/data/mock';
import { IContactResolutionProvider } from './IContactResolutionProvider';

export class PublicWebsiteContactProvider implements IContactResolutionProvider {
  id = 'public_website_contact';
  name = 'Public Website Contact Discovery';

  async resolveContacts(prospect: Prospect, person?: PersonCandidate): Promise<ContactCandidate[]> {
    if (!prospect.provenance?.sourceUrl) {
      return [];
    }

    let baseUrl = prospect.provenance.sourceUrl;
    if (!baseUrl.startsWith('http')) {
      baseUrl = 'https://' + baseUrl;
    }

    try {
      const html = await this.fetchHtml(baseUrl);
      if (!html) return [];

      return this.extractContacts(html, baseUrl, prospect, person);
    } catch (e) {
      console.error('PublicWebsiteContactProvider error:', e);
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

  private extractContacts(html: string, sourceUrl: string, org: Prospect, person?: PersonCandidate): ContactCandidate[] {
    const candidates: ContactCandidate[] = [];
    
    const mailtoRegex = /href=["']mailto:([^"']+)["']/gi;
    let match;
    const emails = new Set<string>();

    while ((match = mailtoRegex.exec(html)) !== null) {
      const email = match[1].trim().toLowerCase();
      if (!email || !email.includes('@')) continue;
      emails.add(email);
    }

    let personFirstName = person?.firstName?.toLowerCase() || '';
    let personLastName = person?.lastName?.toLowerCase() || '';
    
    if (person && !personFirstName && !personLastName && person.fullName) {
      const parts = person.fullName.split(' ');
      if (parts.length > 0) {
        personFirstName = parts[0].toLowerCase();
        personLastName = parts[parts.length - 1].toLowerCase();
      }
    }

    const genericPrefixes = ['info@', 'contact@', 'hello@', 'support@', 'sales@', 'admin@', 'office@'];

    for (const email of Array.from(emails)) {
      
      let matchedPerson = false;

      const isGeneric = genericPrefixes.some(prefix => email.startsWith(prefix));

      if (person && !isGeneric) {
        if (personFirstName && email.includes(personFirstName) && personLastName && email.includes(personLastName)) {
          
          matchedPerson = true;
        } else if (personFirstName && email.startsWith(personFirstName + '@')) {
          
          matchedPerson = true;
        }
      }
      
      const belongsToPersonId = matchedPerson ? person?.id : undefined;
      
      candidates.push({
        id: crypto.randomUUID(),
        prospectId: org.id,
        personId: belongsToPersonId,
        type: 'email',
        value: email,
        normalizedValue: email,
        sourceType: 'Public Website',
        provider: this.id,
        sourceUrl: sourceUrl,
        evidence: 'Found mailto link: ' + email,
        confidence: matchedPerson ? 'high' : (isGeneric ? 'high' : 'medium'),
        verificationStatus: 'source_confirmed',
        discoveredAt: new Date().toISOString(),
        status: 'candidate'
      });
    }

    return candidates;
  }
}
