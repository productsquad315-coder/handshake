import { Snippet } from '@/data/mock';
import { LocalStorageAdapter } from '@/infrastructure/storage/LocalStorageAdapter';

export class SnippetRepository {
  private readonly STORAGE_KEY = 'handshake_snippets';

  constructor(private storage: LocalStorageAdapter) {}

  async getSnippets(): Promise<Snippet[]> {
    const snippets = await this.storage.get<Snippet[]>(this.STORAGE_KEY);
    return snippets || [];
  }

  async saveSnippets(snippets: Snippet[]): Promise<void> {
    await this.storage.set(this.STORAGE_KEY, snippets);
  }

  async getSnippetById(id: string): Promise<Snippet | undefined> {
    const snippets = await this.getSnippets();
    return snippets.find(s => s.id === id);
  }
  async clearSnippets(): Promise<void> {
    await this.storage.remove(this.STORAGE_KEY);
  }
}
