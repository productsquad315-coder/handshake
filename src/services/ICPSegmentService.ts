import { ICPSegment } from '@/data/mock';
import { ICPSegmentRepository } from '@/repositories/ICPSegmentRepository';

export class ICPSegmentService {
  constructor(
    private repo: ICPSegmentRepository
  ) {}

  async getAllSegments(): Promise<ICPSegment[]> {
    return this.repo.getSegments();
  }

  async getDraft(): Promise<Partial<ICPSegment>> {
    const draft = await this.repo.getDraft();
    if (draft) return draft;

    return {
      name: '',
      description: '',
      hardFilters: [],
      scoringRubric: [],
      evidenceMapping: [],
      searchSpecification: '',
    };
  }

  async loadIntoDraft(id: string): Promise<void> {
    const segments = await this.getAllSegments();
    const segment = segments.find(s => s.id === id);
    if (segment) {
      await this.repo.saveDraft(segment);
    }
  }

  async clearDraft(): Promise<void> {
    await this.repo.clearDraft();
  }

  async saveDraft(updates: Partial<ICPSegment>): Promise<void> {
    const current = await this.getDraft();
    const newDraft = { ...current, ...updates };
    await this.repo.saveDraft(newDraft);
  }

  async publishDraft(): Promise<{ success: boolean; errors?: string[] }> {
    const draft = await this.getDraft();
    const errors: string[] = [];

    if (!draft.name?.trim()) errors.push('Name is required');
    if (!draft.hardFilters || draft.hardFilters.length < 3) errors.push('At least 3 hard filters are required');
    if (!draft.searchSpecification?.trim()) errors.push('Search specification is required');

    if (errors.length > 0) {
      return { success: false, errors };
    }

    // In a real app we'd fetch the actual brandId based on the status, 
    // using a placeholder if we just use local storage 
    const brandId = 'brand-1'; 
    const now = new Date().toISOString();
    
    const segmentToSave: ICPSegment = {
      ...(draft as ICPSegment),
      id: draft.id || crypto.randomUUID(),
      brandId,
      version: (draft.version || 0) + 1,
      createdAt: draft.createdAt || now,
      updatedAt: now,
    };

    await this.repo.saveSegment(segmentToSave);
    await this.repo.clearDraft();
    
    return { success: true };
  }

  async deleteSegment(id: string): Promise<void> {
    await this.repo.deleteSegment(id);
  }
}
