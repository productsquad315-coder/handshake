import { BrandProfile } from '@/data/mock';

export interface CompletenessResult {
  percentage: number;
  missingRequired: string[];
  missingRecommended: string[];
}

export function calculateCompleteness(data: Partial<BrandProfile>): CompletenessResult {
  const missingRequired: string[] = [];
  const missingRecommended: string[] = [];

  // Required Fields
  if (!data.company?.name?.trim()) missingRequired.push('Company name');
  if (!data.company?.type?.trim()) missingRequired.push('Business type');
  if (!data.company?.description?.trim()) missingRequired.push('Company description');
  
  if (!data.offer?.name?.trim()) missingRequired.push('Offer name');
  if (!data.offer?.description?.trim()) missingRequired.push('Offer description');
  
  if (!data.outcomes?.primary?.trim()) missingRequired.push('Primary outcome');
  
  // Case Studies - Need at least one valid case study for "Proof" to be considered "recommended complete"
  // Wait, prompt says: "Recommend: Add a quantified proof point, Add one more case study"
  // Is Proof required? Usually yes, you need proof for outbound, but let's make 1 case study required, or maybe just recommended?
  // PRD says: "Case studies will later be indexed". Let's assume at least 1 case study is recommended, not strictly required to save the profile.
  // Actually, wait. Let's check Prompt 1/2. In my previous implementation I didn't require a case study to save. I will keep it that way, but recommend it.
  
  const validProof = (data.proof || []).filter(p => p.clientName && p.industry && p.headcountBand && p.outcome && typeof p.permissionToName === 'boolean');
  
  if (!data.positioning?.category?.trim()) missingRequired.push('Positioning category');
  const diffs = (data.positioning?.differentiators || []).filter(d => !!d.trim());
  if (diffs.length < 3) missingRequired.push('3 differentiators');
  
  // Voice is required? The prompt says "A value only counts toward completion after the user has explicitly selected it."
  if (data.voice?.formality === undefined) missingRequired.push('Voice formality');
  if (data.voice?.emojiPolicy === undefined) missingRequired.push('Emoji policy');
  
  if (!data.call?.name?.trim()) missingRequired.push('Discovery call name');

  // Recommended Fields
  if (!data.outcomes?.quantifiedProof?.trim()) missingRecommended.push('Quantified proof point');
  if (validProof.length === 0) missingRecommended.push('At least one case study');
  if (validProof.length === 1) missingRecommended.push('One more case study');

  // Calculate percentage (based on required fields)
  // Let's count how many required fields exist.
  const totalRequired = 10;
  const completedRequired = totalRequired - missingRequired.length;
  
  const percentage = Math.round((completedRequired / totalRequired) * 100);

  return {
    percentage,
    missingRequired,
    missingRecommended
  };
}
