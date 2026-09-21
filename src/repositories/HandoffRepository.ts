import { CallOutcome } from '@/data/mock';
import { LocalStorageAdapter } from '@/infrastructure/storage/LocalStorageAdapter';

const HANDOFF_KEY = 'handshake_handoff_outcomes';

export class HandoffRepository {
  constructor(private storage: LocalStorageAdapter) {}

  async getOutcomes(): Promise<CallOutcome[]> {
    return (await this.storage.get<CallOutcome[]>(HANDOFF_KEY)) || [];
  }

  async saveOutcomes(outcomes: CallOutcome[]): Promise<void> {
    await this.storage.set(HANDOFF_KEY, outcomes);
  }
  async clearOutcomes(): Promise<void> {
    await this.storage.remove(HANDOFF_KEY);
  }
}
