import { ICPSegment } from '@/data/mock';
import { LocalStorageAdapter } from '@/infrastructure/storage/LocalStorageAdapter';

const SEGMENTS_KEY = 'handshake_icp_segments';
const DRAFT_KEY = 'handshake_icp_draft';

export class ICPSegmentRepository {
  constructor(private storage: LocalStorageAdapter) {}

  async getSegments(): Promise<ICPSegment[]> {
    const data = await this.storage.get<ICPSegment[]>(SEGMENTS_KEY);
    return data || [];
  }

  async getSegment(id: string): Promise<ICPSegment | null> {
    const segments = await this.getSegments();
    return segments.find(s => s.id === id) || null;
  }

  async saveSegment(segment: ICPSegment): Promise<void> {
    const segments = await this.getSegments();
    const index = segments.findIndex(s => s.id === segment.id);
    if (index >= 0) {
      segments[index] = segment;
    } else {
      segments.push(segment);
    }
    await this.storage.set(SEGMENTS_KEY, segments);
  }

  async deleteSegment(id: string): Promise<void> {
    const segments = await this.getSegments();
    await this.storage.set(SEGMENTS_KEY, segments.filter(s => s.id !== id));
  }

  async getDraft(): Promise<Partial<ICPSegment> | null> {
    return this.storage.get<Partial<ICPSegment>>(DRAFT_KEY);
  }

  async saveDraft(draft: Partial<ICPSegment>): Promise<void> {
    await this.storage.set(DRAFT_KEY, draft);
  }

  async clearDraft(): Promise<void> {
    await this.storage.remove(DRAFT_KEY);
  }
}
