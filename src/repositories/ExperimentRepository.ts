import { Experiment, ExperimentAssignment } from '@/data/mock';
import { LocalStorageAdapter } from '@/infrastructure/storage/LocalStorageAdapter';

export class ExperimentRepository {
  private EXP_KEY = 'handshake_experiments';
  private ASSIGN_KEY = 'handshake_experiment_assignments';

  constructor(private storage: LocalStorageAdapter) {}

  async getExperiments(): Promise<Experiment[]> {
    const data = await this.storage.get(this.EXP_KEY);
    return data && typeof data === 'string' ? JSON.parse(data) : [];
  }

  async saveExperiments(experiments: Experiment[]): Promise<void> {
    await this.storage.set(this.EXP_KEY, JSON.stringify(experiments));
  }

  async getAssignments(): Promise<ExperimentAssignment[]> {
    const data = await this.storage.get(this.ASSIGN_KEY);
    return data && typeof data === 'string' ? JSON.parse(data) : [];
  }

  async saveAssignments(assignments: ExperimentAssignment[]): Promise<void> {
    await this.storage.set(this.ASSIGN_KEY, JSON.stringify(assignments));
  }
  async clearExperiments(): Promise<void> {
    await this.storage.remove(this.EXP_KEY);
    await this.storage.remove(this.ASSIGN_KEY);
  }
}
