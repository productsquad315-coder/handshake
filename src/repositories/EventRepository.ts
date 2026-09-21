import { Event } from '@/data/mock';
import { LocalStorageAdapter } from '@/infrastructure/storage/LocalStorageAdapter';

export class EventRepository {
  private storage: LocalStorageAdapter;
  private readonly STORAGE_KEY = 'handshake_events';

  constructor(storage: LocalStorageAdapter) {
    this.storage = storage;
  }

  async getAllEvents(): Promise<Event[]> {
    const events = await this.storage.get<Event[]>(this.STORAGE_KEY) || [];
    return events.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
  }

  async getEventsForProspect(prospectId: string): Promise<Event[]> {
    const events = await this.storage.get<Event[]>(this.STORAGE_KEY) || [];
    return events
      .filter(e => e.prospectId === prospectId)
      .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
  }

  async addEvent(event: Event): Promise<void> {
    const events = await this.storage.get<Event[]>(this.STORAGE_KEY) || [];
    events.push(event);
    await this.storage.set(this.STORAGE_KEY, events);
  }
  async clearEvents(): Promise<void> {
    await this.storage.remove(this.STORAGE_KEY);
  }
}
