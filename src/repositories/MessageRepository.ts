import { GeneratedMessage } from '@/data/mock';
import { LocalStorageAdapter } from '@/infrastructure/storage/LocalStorageAdapter';

const MESSAGES_KEY = 'handshake_generated_messages';

export class MessageRepository {
  constructor(private storage: LocalStorageAdapter) {}

  async getMessages(): Promise<GeneratedMessage[]> {
    const data = await this.storage.get<GeneratedMessage[]>(MESSAGES_KEY);
    return data || [];
  }

  async saveMessages(messages: GeneratedMessage[]): Promise<void> {
    const existing = await this.getMessages();
    const map = new Map(existing.map(m => [m.id, m]));
    for (const m of messages) {
      map.set(m.id, m);
    }
    await this.storage.set(MESSAGES_KEY, Array.from(map.values()));
  }
  async clearMessages(): Promise<void> {
    await this.storage.remove(MESSAGES_KEY);
  }
}
