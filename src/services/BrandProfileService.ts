import { BrandProfile } from '@/data/mock';
import { DEFAULT_BRAND_PROFILE } from '@/data/defaults';
import { BrandProfileRepository } from '@/repositories/BrandProfileRepository';
import { calculateCompleteness } from '@/lib/completeness';

export interface ProfileStatus {
  isComplete: boolean;
  percentage: number;
}

export class BrandProfileService {
  constructor(private repo: BrandProfileRepository) {}

  async getDraft(): Promise<Partial<BrandProfile>> {
    const draft = await this.repo.getDraft();
    const profile = await this.repo.getProfile();
    
    const source: any = draft || profile || {};
    const defaultProfile: any = DEFAULT_BRAND_PROFILE;
    
    return {
      ...defaultProfile,
      ...source,
      company: { ...defaultProfile.company, ...(source.company || {}) },
      offer: { ...defaultProfile.offer, ...(source.offer || {}) },
      outcomes: { ...defaultProfile.outcomes, ...(source.outcomes || {}) },
      positioning: { 
        ...defaultProfile.positioning, 
        ...(source.positioning || {}),
        alternatives: source.positioning?.alternatives || [],
        differentiators: source.positioning?.differentiators || [],
        notStatement: source.positioning?.notStatement || ''
      },
      voice: { 
        ...defaultProfile.voice, 
        ...(source.voice || {}),
        bannedPhrases: source.voice?.bannedPhrases || []
      },
      qualifiers: { ...defaultProfile.qualifiers, ...(source.qualifiers || {}) },
      call: { ...defaultProfile.call, ...(source.call || {}) },
      proof: source.proof || []
    } as Partial<BrandProfile>;
  }

  async saveDraft(updates: Partial<BrandProfile>): Promise<void> {
    const current = await this.getDraft();
    const newDraft = { ...current, ...updates };
    await this.repo.saveDraft(newDraft);
  }

  async publishProfile(): Promise<{ success: boolean; errors?: string[] }> {
    const draft = await this.getDraft();
    const { missingRequired } = calculateCompleteness(draft);
    
    if (missingRequired.length > 0) {
      return { success: false, errors: missingRequired };
    }

    const now = new Date().toISOString();
    
    const profileToSave: BrandProfile = {
      ...(draft as BrandProfile),
      id: draft.id || crypto.randomUUID(),
      version: (draft.version || 0) + 1,
      createdAt: draft.createdAt || now,
      updatedAt: now,
    };

    await this.repo.saveProfile(profileToSave);
    await this.repo.clearDraft(); // Ensure draft doesn't override future reads
    return { success: true };
  }

  async getProfileStatus(): Promise<ProfileStatus> {
    const profile = await this.repo.getProfile();
    
    if (!profile) {
      return { isComplete: false, percentage: 0 };
    }

    const { missingRequired, percentage } = calculateCompleteness(profile);
    
    return {
      isComplete: missingRequired.length === 0,
      percentage
    };
  }
}
