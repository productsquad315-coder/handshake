import { BrandProfile } from '@/data/mock';
import { LocalStorageAdapter } from '@/infrastructure/storage/LocalStorageAdapter';

const PROFILE_KEY = 'handshake_brand_profile';
const DRAFT_KEY = 'handshake_brand_draft';

export class BrandProfileRepository {
  constructor(private storage: LocalStorageAdapter) {}

  async getProfile(): Promise<BrandProfile | null> {
    return this.storage.get<BrandProfile>(PROFILE_KEY);
  }

  async saveProfile(profile: BrandProfile): Promise<void> {
    await this.storage.set(PROFILE_KEY, profile);
  }

  async getDraft(): Promise<Partial<BrandProfile> | null> {
    return this.storage.get<Partial<BrandProfile>>(DRAFT_KEY);
  }

  async saveDraft(draft: Partial<BrandProfile>): Promise<void> {
    await this.storage.set(DRAFT_KEY, draft);
  }

  async clearDraft(): Promise<void> {
    await this.storage.remove(DRAFT_KEY);
  }
  async clearProfile(): Promise<void> {
    await this.storage.remove(PROFILE_KEY);
  }
}
