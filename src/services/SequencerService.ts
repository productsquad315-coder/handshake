import { ScheduledAction } from '@/data/mock';
import { ActionRepository } from '@/repositories/ActionRepository';
import { MessageRepository } from '@/repositories/MessageRepository';
import { ProspectRepository } from '@/repositories/ProspectRepository';
import { EventService } from './EventService';
import { GovernedExecutor } from './GovernedExecutor';

export class SequencerService {
  constructor(
    private actionRepo: ActionRepository,
    private messageRepo: MessageRepository,
    private prospectRepo: ProspectRepository,
    private eventService?: EventService,
    private governedExecutor?: GovernedExecutor
  ) {}

  async scheduleApprovedMessages(): Promise<ScheduledAction[]> {
    const messages = await this.messageRepo.getMessages();
    const actions = await this.actionRepo.getActions();
    const prospects = await this.prospectRepo.getProspects();
    
    const approvedMessages = messages.filter(m => m.status === 'Approved');
    const existingActionMessageIds = new Set(actions.map(a => a.messageId));

    const newActions: ScheduledAction[] = [];
    let offsetMinutes = 15;

    for (const msg of approvedMessages) {
      if (existingActionMessageIds.has(msg.id)) continue;

      const prospect = prospects.find(p => p.id === msg.prospectId);
      if (!prospect) continue;

      const isBlocked = prospect.company.toLowerCase().includes('acme') || Math.random() > 0.9;
      
      const now = new Date();
      const scheduledDate = new Date(now.getTime() + offsetMinutes * 60000);
      offsetMinutes += 15;

      const newAction: ScheduledAction = {
        id: crypto.randomUUID(),
        messageId: msg.id,
        prospectId: msg.prospectId,
        personId: msg.personId,
        contactId: msg.contactId,
        type: 'LinkedIn_Invite',
        status: isBlocked ? 'Blocked' : 'Pending',
        blockReason: isBlocked ? 'Domain detected on suppression list' : undefined,
        scheduledFor: scheduledDate.toISOString(),
        createdAt: now.toISOString(),
        updatedAt: now.toISOString(),
      };

      newActions.push(newAction);

      if (this.eventService) {
        this.eventService.logEvent({
          type: 'action_scheduled',
          prospectId: newAction.prospectId,
          actionId: newAction.id,
          messageId: newAction.messageId,
          actor: 'system',
          outcome: newAction.status === 'Blocked' ? 'Blocked by suppression list' : 'Scheduled'
        });
      }
    }

    if (newActions.length > 0) {
      await this.actionRepo.saveActions(newActions);
    }

    return newActions;
  }


  async executeActionNow(actionId: string): Promise<void> {
    if (!this.governedExecutor) {
      throw new Error("Executor unavailable");
    }
    await this.governedExecutor.executeAction(actionId);
  }

  async updateActionStatus(actionId: string, status: ScheduledAction['status'], reason?: string): Promise<void> {
    const actions = await this.actionRepo.getActions();
    const action = actions.find(a => a.id === actionId);
    if (!action) return;

    const previousStatus = action.status;
    action.status = status;
    if (reason) action.blockReason = reason;
    action.updatedAt = new Date().toISOString();
    await this.actionRepo.saveActions([action]);

    if (this.eventService && previousStatus !== status) {
      let type: any = 'action_scheduled';
      if (status === 'Completed') type = 'action_executed';
      if (status === 'Cancelled') type = 'action_cancelled';
      if (status === 'Blocked' || status === 'Failed') type = 'action_blocked';

      await this.eventService.logEvent({
        type,
        prospectId: action.prospectId,
        actionId: action.id,
        messageId: action.messageId,
        actor: 'system',
        previousState: previousStatus,
        nextState: status,
        outcome: `Action marked as ${status}`,
        reason: reason
      });
    }
  }
}
