import { AccountHealth } from '@/data/mock';
import { LocalStorageAdapter } from '@/infrastructure/storage/LocalStorageAdapter';

const HEALTH_KEY = 'handshake_account_health';

export class HealthRepository {
  constructor(private storage: LocalStorageAdapter) {}

  async getHealth(): Promise<AccountHealth> {
    const data = await this.storage.get<AccountHealth>(HEALTH_KEY);
    if (data) return data;

    // Default health
    return {
      id: 'default-health',
      status: 'Healthy',
      issues: [],
      lastChecked: new Date().toISOString(),
      metrics: {
        invitesSentToday: 0,
        invitesDailyLimit: 25,
        messagesSentToday: 0,
        messagesDailyLimit: 50
      },
      circuitBreaker: {
        isTripped: false
      }
    };
  }

  async saveHealth(health: AccountHealth): Promise<void> {
    await this.storage.set(HEALTH_KEY, health);
  }

  async _simulateCorruptedState(): Promise<void> {
    await this.storage.set(HEALTH_KEY, { status: 'Unknown' });
  }
}
