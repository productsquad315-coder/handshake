import { BrandProfile } from './mock';

export const DEFAULT_BRAND_PROFILE: Partial<BrandProfile> = {
  company: { name: '', type: 'Service', description: '', website: '' },
  offer: { name: '', description: '', deliveryModel: 'Project', engagementMin: 0, engagementMax: 0, currency: 'USD', timeline: '< 1 week' },
  outcomes: { primary: 'Increase revenue', quantifiedProof: '', secondary: [] },
  proof: [],
  positioning: { category: '', differentiators: ['', '', ''], alternatives: [], notStatement: '' },
  voice: { formality: undefined, emojiPolicy: undefined, signOff: '', bannedPhrases: [] },
  qualifiers: { mustHave: [], disqualifiers: [], redFlags: [] },
  call: { name: 'Discovery call', durationMinutes: 30, bookingUrl: '', prospectGets: '' },
};
