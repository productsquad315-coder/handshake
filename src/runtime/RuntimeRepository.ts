import { Event, ScheduledAction } from '@/data/mock';
import { LocalStorageAdapter } from '@/infrastructure/storage/LocalStorageAdapter';
import { ActionRepository } from '@/repositories/ActionRepository';
import { ProspectRepository } from '@/repositories/ProspectRepository';

const EVENTS_KEY = 'handshake_events';

export class RuntimeRepository {
  constructor(
    private storage: LocalStorageAdapter,
    private actionRepo: ActionRepository,
    private prospectRepo: ProspectRepository
  ) {}

  async getAction(actionId: string): Promise<ScheduledAction | undefined> {
    const actions = await this.actionRepo.getActions();
    return actions.find(a => a.id === actionId);
  }

  async updateActionStatus(actionId: string, status: ScheduledAction['status'], reason?: string): Promise<void> {
    const actions = await this.actionRepo.getActions();
    const action = actions.find(a => a.id === actionId);
    if (!action) return;

    action.status = status;
    if (reason) action.blockReason = reason;
    action.updatedAt = new Date().toISOString();
    await this.actionRepo.saveActions([action]);
  }

  async recordSentEvent(action: ScheduledAction): Promise<void> {
    const events = await this.storage.get<Event[]>(EVENTS_KEY) || [];
    
    events.push({
      id: crypto.randomUUID(),
      type: 'action_executed',
      timestamp: new Date().toISOString(),
      prospectId: action.prospectId,
      actor: 'system',
      actionId: action.id,
      outcome: 'Action executed via mock runtime'
    });

    await this.storage.set(EVENTS_KEY, events);

    // Also update prospect status
    const prospects = await this.prospectRepo.getProspects();
    const prospect = prospects.find(p => p.id === action.prospectId);
    if (prospect) {
      prospect.status = 'Approved'; // Remains approved for now, or could change to something else
      await this.prospectRepo.saveProspects([prospect]);
    }
  }
}
