import { Prospect } from '@/data/mock';
import { LocalStorageAdapter } from '@/infrastructure/storage/LocalStorageAdapter';

const PROSPECTS_KEY = 'handshake_prospects';

export class ProspectRepository {
  constructor(private storage: LocalStorageAdapter) {}

  async getProspects(): Promise<Prospect[]> {
    const data = await this.storage.get<Prospect[]>(PROSPECTS_KEY);
    return data || [];
  }

  async saveProspects(prospects: Prospect[]): Promise<void> {
    const existing = await this.getProspects();
    // For simplicity, just append and overwrite by ID
    const prospectMap = new Map(existing.map(p => [p.id, p]));
    for (const p of prospects) {
      prospectMap.set(p.id, p);
    }
    await this.storage.set(PROSPECTS_KEY, Array.from(prospectMap.values()));
  }

  async clearProspects(): Promise<void> {
    await this.storage.remove(PROSPECTS_KEY);
  }
}
