import { GovernedExecutor } from '../services/GovernedExecutor';
import { GovernorService } from '../services/GovernorService';
import { DevelopmentMockEmailProvider } from '../services/providers/DevelopmentMockEmailProvider';
import { ActionRepository } from '../repositories/ActionRepository';
import { MessageRepository } from '../repositories/MessageRepository';
import { ProspectRepository } from '../repositories/ProspectRepository';
import { HealthRepository } from '../repositories/HealthRepository';
import { LocalStorageAdapter } from '../infrastructure/storage/LocalStorageAdapter';
import { EventService } from '../services/EventService';
import { EventRepository } from '../repositories/EventRepository';
import { ScheduledAction, Prospect, GeneratedMessage, AccountHealth } from '../data/mock';

export async function runTests() {
  const storage = new LocalStorageAdapter();
  const actionRepo = new ActionRepository(storage);
  const messageRepo = new MessageRepository(storage);
  const prospectRepo = new ProspectRepository(storage);
  const healthRepo = new HealthRepository(storage);
  const eventRepo = new EventRepository(storage);
  const eventService = new EventService(eventRepo);
  
  const governor = new GovernorService(healthRepo, eventService);
  const provider = new DevelopmentMockEmailProvider();
  
  const executor = new GovernedExecutor(governor, provider, actionRepo, messageRepo, prospectRepo, eventService);

  // Setup basic health so governor permits
  const health: AccountHealth = {
    id: 'h1',
    status: 'Healthy',
    metrics: { invitesSentToday: 0, messagesSentToday: 0, invitesDailyLimit: 10, messagesDailyLimit: 10 },
    issues: [],
    circuitBreaker: { isTripped: false },
    lastChecked: new Date().toISOString()
  };
  await healthRepo.saveHealth(health);

  const prospect: Prospect = {
    id: 'p1', company: 'Target', name: '', title: '', icpSegmentId: 'icp', fitScore: 100, status: 'Approved', createdAt: ''
  };
  prospect.selectedDecisionMaker = { id: 'dm1', prospectId: 'p1', fullName: 'Jane', title: 'Founder', roleCategory: 'founder_owner', organizationName: 'Target', provider: 'manual', confidence: 'high', discoveredAt: '', status: 'selected', evidence: { sourceType: 'manual', excerpt: '', retrievedAt: '' } };
  prospect.selectedContact = { id: 'c1', prospectId: 'p1', type: 'email', value: 'jane@target.com', normalizedValue: 'jane@target.com', sourceType: 'manual', provider: 'manual', confidence: 'high', verificationStatus: 'unknown', discoveredAt: '', status: 'selected' };
  await prospectRepo.saveProspects([prospect]);

  const msg: GeneratedMessage = {
    id: 'm1', prospectId: 'p1', personId: 'dm1', contactId: 'c1', content: 'Hello Jane', status: 'Approved', qaStatus: 'passed', generatedAt: ''
  };
  await messageRepo.saveMessages([msg]);

  const action: ScheduledAction = {
    id: 'a1', messageId: 'm1', prospectId: 'p1', personId: 'dm1', contactId: 'c1', type: 'Email', status: 'Pending', scheduledFor: '', createdAt: '', updatedAt: ''
  };
  await actionRepo.saveActions([action]);

  // Test 1: Provider not connected blocks send
  await executor.executeAction('a1');
  let a = (await actionRepo.getActions())[0];
  if (a.status !== 'Blocked' || !a.blockReason?.includes('Authorized email account not connected')) {
    throw new Error('Should block if provider disconnected. Found: ' + a.blockReason);
  }

  // Connect provider
  await provider.authorize();

  // Reset action
  a.status = 'Pending';
  await actionRepo.saveActions([a]);

  // Test 2: Successful send
  await executor.executeAction('a1');
  a = (await actionRepo.getActions())[0];
  if (a.status !== 'Completed') throw new Error('Action should be Completed');
  
  let m = (await messageRepo.getMessages())[0];
  if (m.status !== 'Sent') throw new Error('Message should be Sent');

  // Test 3: Idempotency (Executing again should be ignored and stay Completed)
  await executor.executeAction('a1');
  a = (await actionRepo.getActions())[0];
  if (a.status !== 'Completed') throw new Error('Action should remain Completed');

  // Test 4: Provider Timeout (Unknown)
  const a2: ScheduledAction = {
    id: 'a2', messageId: 'm1', prospectId: 'p1', personId: 'dm1', contactId: 'c1', type: 'Email', status: 'Pending', scheduledFor: '', createdAt: '', updatedAt: ''
  };
  await actionRepo.saveActions([a2]);
  
  // Reset message for next action
  m.status = 'Approved';
  await messageRepo.saveMessages([m]);

  provider.setShouldTimeout(true);
  await executor.executeAction('a2');
  let fetchedA2 = (await actionRepo.getActions()).find(act => act.id === 'a2')!;
  if (fetchedA2.status !== 'Unknown') throw new Error('Action should be Unknown on network timeout');

  console.log('Governed Execution tests passed!');
}
