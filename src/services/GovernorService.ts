import { ScheduledAction, AccountHealth } from '@/data/mock';
import { HealthRepository } from '@/repositories/HealthRepository';
import { EventService } from './EventService';

export class GovernorService {
  constructor(
    private repo: HealthRepository,
    private eventService?: EventService
  ) {}

  async getHealth(): Promise<AccountHealth> {
    return await this.repo.getHealth();
  }

  async _simulateCorruptedState(): Promise<void> {
    await this.repo._simulateCorruptedState();
  }

  async tripCircuitBreaker(reason: string): Promise<void> {
    const health = await this.repo.getHealth();
    health.circuitBreaker = {
      isTripped: true,
      reason,
      trippedAt: new Date().toISOString()
    };
    health.status = 'Critical';
    if (!health.issues.includes(reason)) {
      health.issues.push(reason);
    }
    await this.repo.saveHealth(health);
  }

  async resetCircuitBreaker(): Promise<void> {
    const health = await this.repo.getHealth();
    health.circuitBreaker = {
      isTripped: false
    };
    health.status = 'Healthy';
    health.issues = [];
    await this.repo.saveHealth(health);
  }

  async updateLimits(invitesLimit: number, messagesLimit: number): Promise<void> {
    const health = await this.repo.getHealth();
    health.metrics.invitesDailyLimit = invitesLimit;
    health.metrics.messagesDailyLimit = messagesLimit;
    await this.repo.saveHealth(health);
  }

  // Returns reason for rejection, or null if approved
  async evaluateAction(action: ScheduledAction): Promise<string | null> {
    const logRejection = async (reason: string) => {
      if (this.eventService) {
        await this.eventService.logEvent({
          type: 'action_blocked',
          prospectId: action.prospectId,
          actionId: action.id,
          messageId: action.messageId,
          actor: 'system',
          outcome: 'Action blocked by Safety Governor',
          governorDecision: {
            allowed: false,
            reasons: [reason]
          }
        });
      }
      return reason;
    };

    try {
      const health = await this.repo.getHealth();

      // Ensure critical safety state exists
      if (!health || !health.circuitBreaker || !health.metrics) {
        return await logRejection('Safety state unavailable — execution blocked by fail-closed policy.');
      }

      // 1. Check Circuit Breaker
      if (health.circuitBreaker.isTripped) {
        return await logRejection(`Circuit breaker tripped: ${health.circuitBreaker.reason}`);
      }

      // 2. Check Budgets
      if (action.type === 'LinkedIn_Invite') {
        if (health.metrics.invitesSentToday >= health.metrics.invitesDailyLimit) {
          return await logRejection('Daily invite limit reached');
        }
      } else if (action.type === 'LinkedIn_Message') {
        if (health.metrics.messagesSentToday >= health.metrics.messagesDailyLimit) {
          return await logRejection('Daily message limit reached');
        }
      } else if (action.type === 'Withdraw_Invite') {
        const wToday = health.metrics.withdrawalsToday || 0;
        const wLimit = health.metrics.withdrawalsDailyLimit || 15;
        if (wToday >= wLimit) {
          return await logRejection('Daily withdrawal limit reached');
        }
      }

      // 3. Approve and increment budget
      if (action.type === 'LinkedIn_Invite') {
        health.metrics.invitesSentToday++;
      } else if (action.type === 'LinkedIn_Message') {
        health.metrics.messagesSentToday++;
      } else if (action.type === 'Withdraw_Invite') {
        health.metrics.withdrawalsToday = (health.metrics.withdrawalsToday || 0) + 1;
      }

      await this.repo.saveHealth(health);
      return null;
    } catch (error) {
      return await logRejection('Safety state unavailable — execution blocked by fail-closed policy.');
    }
  }
}
