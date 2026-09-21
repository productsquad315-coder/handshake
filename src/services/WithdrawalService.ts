import { Prospect, ScheduledAction } from '@/data/mock';
import { ProspectRepository } from '@/repositories/ProspectRepository';
import { ActionRepository } from '@/repositories/ActionRepository';
import { EventService } from './EventService';
import { GovernorService } from './GovernorService';
import { SystemClock } from '@/utils/clock';

export interface WithdrawalCandidate {
  prospect: Prospect;
  invitationAction: ScheduledAction;
  ageDays: number;
  status: 'eligible' | 'not_eligible' | 'blocked' | 'withdrawn';
  reason: string;
}

export class WithdrawalService {
  public static readonly THRESHOLD_DAYS = 21;

  constructor(
    private prospectRepo: ProspectRepository,
    private actionRepo: ActionRepository,
    private governorService: GovernorService,
    private eventService: EventService
  ) {}

  async getCandidates(): Promise<WithdrawalCandidate[]> {
    const prospects = await this.prospectRepo.getProspects();
    const actions = await this.actionRepo.getActions();

    const candidates: WithdrawalCandidate[] = [];

    for (const prospect of prospects) {
      
      // If already withdrawn or suppressed
      if (prospect.withdrawnAt || prospect.status === 'Suppressed' || prospect.status === 'Replied' || prospect.status === 'Meeting_Booked' || prospect.status === 'Meeting_Completed') continue;

      const inviteAction = actions.find(a => 
        a.prospectId === prospect.id && 
        a.type === 'LinkedIn_Invite' && 
        a.status === 'Completed'
      );

      if (!inviteAction || !inviteAction.updatedAt) continue;

      const ageMs = SystemClock.now() - new Date(inviteAction.updatedAt).getTime();
      const ageDays = ageMs / (1000 * 60 * 60 * 24);

      // Protect against accepted connections by checking if any messages were sent after invite
      const subsequentActions = actions.filter(a => a.prospectId === prospect.id && a.type === 'LinkedIn_Message' && a.status === 'Completed');
      if (subsequentActions.length > 0) continue;

      if (ageDays >= WithdrawalService.THRESHOLD_DAYS) {
        // Ensure no pending withdraw action already exists
        const existingWithdrawal = actions.find(a => 
          a.prospectId === prospect.id && 
          a.type === 'Withdraw_Invite' && 
          (a.status === 'Pending' || a.status === 'Executing')
        );

        candidates.push({
          prospect,
          invitationAction: inviteAction,
          ageDays,
          status: existingWithdrawal ? 'not_eligible' : 'eligible',
          reason: existingWithdrawal ? 'Withdrawal action already pending.' : 'Invitation is stale.'
        });
      }
    }

    return candidates;
  }

  async scheduleWithdrawal(prospectId: string): Promise<ScheduledAction | null> {
    const prospects = await this.prospectRepo.getProspects();
    const prospect = prospects.find(p => p.id === prospectId);
    if (!prospect) throw new Error('Prospect not found');

    const actions = await this.actionRepo.getActions();

    // Check idempotency
    const existingWithdrawal = actions.find(a => 
      a.prospectId === prospectId && 
      a.type === 'Withdraw_Invite' && 
      (a.status === 'Pending' || a.status === 'Executing' || a.status === 'Completed')
    );

    if (existingWithdrawal) {
      return existingWithdrawal;
    }

    const permission = await this.governorService.evaluateAction({
      id: crypto.randomUUID(),
      prospectId,
      type: 'Withdraw_Invite',
      scheduledFor: SystemClock.toISOString(),
      status: 'Pending',
      createdAt: SystemClock.toISOString(),
      updatedAt: SystemClock.toISOString(),
      messageId: 'system_withdrawal'
    });

    if (permission !== null) {
      await this.eventService.logEvent({
        type: 'withdrawal_blocked',
        prospectId,
        actor: 'system',
        outcome: `Withdrawal blocked: ${permission}`
      });
      return null;
    }

    const action: ScheduledAction = {
      id: crypto.randomUUID(),
      prospectId,
      type: 'Withdraw_Invite',
      status: 'Pending',
      scheduledFor: SystemClock.toISOString(),
      createdAt: SystemClock.toISOString(),
      updatedAt: SystemClock.toISOString(),
      messageId: 'system_withdrawal'
    };

    
    const _allActions = await this.actionRepo.getActions();
    const _idx = _allActions.findIndex(a => a.id === action.id);
    if (_idx >= 0) _allActions[_idx] = action;
    else _allActions.push(action);
    await this.actionRepo.saveActions(_allActions);

    await this.eventService.logEvent({
      type: 'withdrawal_scheduled',
      prospectId,
      actor: 'system',
      outcome: `Scheduled withdrawal for stale invitation.`
    });

    return action;
  }

  // To simulate execution since actual execution boundary is mock in this project
  async executeWithdrawal(actionId: string): Promise<void> {
    const actions = await this.actionRepo.getActions();
    const idx = actions.findIndex(a => a.id === actionId);
    if (idx === -1) return;
    
    const action = actions[idx];
    if (action.status !== 'Pending') return;

    action.status = 'Completed';
    action.updatedAt = SystemClock.toISOString();
    
    const _allActions = await this.actionRepo.getActions();
    const _idx = _allActions.findIndex(a => a.id === action.id);
    if (_idx >= 0) _allActions[_idx] = action;
    else _allActions.push(action);
    await this.actionRepo.saveActions(_allActions);


    const prospects = await this.prospectRepo.getProspects();
    const pIdx = prospects.findIndex(p => p.id === action.prospectId);
    if (pIdx >= 0) {
      const prospect = prospects[pIdx];
      
      const now = SystemClock.now();
      prospect.withdrawnAt = new Date(now).toISOString();
      
      // Re-invite lock: 21 days
      prospect.reInviteEligibleAt = new Date(now + 21 * 24 * 60 * 60 * 1000).toISOString();
      
      
      await this.prospectRepo.saveProspects(prospects);


      await this.eventService.logEvent({
        type: 'withdrawal_executed',
        prospectId: prospect.id,
        actor: 'system',
        outcome: `Invitation withdrawn. Re-invite locked until ${prospect.reInviteEligibleAt}`
      });
      
      await this.eventService.logEvent({
        type: 'reinvite_locked',
        prospectId: prospect.id,
        actor: 'system',
        outcome: `Re-invite lockout applied.`
      });
    }
  }
}
