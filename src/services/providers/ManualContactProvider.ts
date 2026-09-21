import { Prospect, PersonCandidate, ContactCandidate } from '@/data/mock';
import { IContactResolutionProvider } from './IContactResolutionProvider';

export class ManualContactProvider implements IContactResolutionProvider {
  id = 'manual';
  name = 'Manual Entry';

  async resolveContacts(_prospect: Prospect, _person?: PersonCandidate): Promise<ContactCandidate[]> {
    // Manual provider doesn't resolve automatically. 
    // It is primarily a factory for standardizing manual input.
    return [];
  }

  createManualContact(
    prospectId: string,
    personId: string | undefined,
    type: 'email' | 'phone' | 'website_contact' | 'manual_other',
    value: string,
    sourceUrl?: string
  ): ContactCandidate {
    const normalized = value.trim().toLowerCase();
    
    return {
      id: crypto.randomUUID(),
      prospectId,
      personId,
      type,
      value: value.trim(),
      normalizedValue: normalized,
      sourceType: 'Manual',
      provider: this.id,
      sourceUrl,
      evidence: 'User explicitly entered this contact channel',
      confidence: 'unknown',
      verificationStatus: 'unknown',
      discoveredAt: new Date().toISOString(),
      status: 'candidate'
    };
  }
}
