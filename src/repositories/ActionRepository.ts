import { ScheduledAction } from '@/data/mock';
import { LocalStorageAdapter } from '@/infrastructure/storage/LocalStorageAdapter';

const ACTIONS_KEY = 'handshake_scheduled_actions';

export class ActionRepository {
  constructor(private storage: LocalStorageAdapter) {}

  async getActions(): Promise<ScheduledAction[]> {
    const data = await this.storage.get<ScheduledAction[]>(ACTIONS_KEY);
    return data || [];
  }

  async saveActions(actions: ScheduledAction[]): Promise<void> {
    const existing = await this.getActions();
    const map = new Map(existing.map(a => [a.id, a]));
    for (const a of actions) {
      map.set(a.id, a);
    }
    await this.storage.set(ACTIONS_KEY, Array.from(map.values()));
  }
  async clearActions(): Promise<void> {
    await this.storage.remove(ACTIONS_KEY);
  }
}
