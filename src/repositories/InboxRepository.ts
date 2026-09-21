import { Reply } from '@/data/mock';
import { LocalStorageAdapter } from '@/infrastructure/storage/LocalStorageAdapter';

const INBOX_KEY = 'handshake_inbox';

export class InboxRepository {
  constructor(private storage: LocalStorageAdapter) {}

  async getReplies(): Promise<Reply[]> {
    return (await this.storage.get<Reply[]>(INBOX_KEY)) || [];
  }

  async saveReplies(replies: Reply[]): Promise<void> {
    await this.storage.set(INBOX_KEY, replies);
  }

  async addReply(reply: Reply): Promise<void> {
    const replies = await this.getReplies();
    replies.push(reply);
    await this.saveReplies(replies);
  }
  async clearReplies(): Promise<void> {
    await this.storage.remove(INBOX_KEY);
  }
}
