import { Suppression } from '@/data/mock';
import { LocalStorageAdapter } from '@/infrastructure/storage/LocalStorageAdapter';

const SUPPRESSION_KEY = 'handshake_suppression';

export class SuppressionRepository {
  constructor(private storage: LocalStorageAdapter) {}

  async getSuppressions(): Promise<Suppression[]> {
    return (await this.storage.get<Suppression[]>(SUPPRESSION_KEY)) || [];
  }

  async addSuppression(suppression: Suppression): Promise<void> {
    const list = await this.getSuppressions();
    list.push(suppression);
    await this.storage.set(SUPPRESSION_KEY, list);
  }
}
