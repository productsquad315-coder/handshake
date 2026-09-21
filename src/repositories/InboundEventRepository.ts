import { InboundEventRecord } from '@/data/mock';
import { LocalStorageAdapter } from '@/infrastructure/storage/LocalStorageAdapter';

export class InboundEventRepository {
  private readonly key = 'inbound_events';

  constructor(private adapter: LocalStorageAdapter) {}

  async getAll(): Promise<InboundEventRecord[]> {
    const records = await this.adapter.get<InboundEventRecord[]>(this.key);
    return records || [];
  }

  async saveAll(records: InboundEventRecord[]): Promise<void> {
    await this.adapter.set(this.key, records);
  }

  async get(provider: string, providerEventId: string): Promise<InboundEventRecord | null> {
    const all = await this.getAll();
    return all.find(r => r.provider === provider && r.providerEventId === providerEventId) || null;
  }

  async hasProcessed(provider: string, providerEventId: string): Promise<boolean> {
    const record = await this.get(provider, providerEventId);
    return !!record;
  }

  async recordEvent(record: InboundEventRecord): Promise<void> {
    const all = await this.getAll();
    const existingIndex = all.findIndex(r => r.provider === record.provider && r.providerEventId === record.providerEventId);
    if (existingIndex >= 0) {
      all[existingIndex] = record;
    } else {
      all.push(record);
    }
    await this.saveAll(all);
  }
}
