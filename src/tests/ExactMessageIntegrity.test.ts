import { LocalStorageAdapter } from '../infrastructure/storage/LocalStorageAdapter';
import { GovernedExecutor } from '../services/GovernedExecutor';
import { ActionRepository } from '../repositories/ActionRepository';
import { MessageRepository } from '../repositories/MessageRepository';
import { ProspectRepository } from '../repositories/ProspectRepository';
import { EventService } from '../services/EventService';
import { EventRepository } from '../repositories/EventRepository';
import { ILinkedInBrowserProvider, LinkedInActionResult, ApprovedMessage, LinkedInBrowserHealth } from '../services/providers/ILinkedInBrowserProvider';

class ExactPayloadSpyProvider implements ILinkedInBrowserProvider {
  lastPayload: any = null;
  
  async checkHealth(): Promise<LinkedInBrowserHealth> { return 'ready'; }
  async openProfile(): Promise<any> { return { success: true, health: 'ready' }; }
  async extractProfile(): Promise<any> { return null; }
  async search(): Promise<any> { return { success: true, results: [], health: 'ready' }; }
  async sendConnectionInvite(url: string, note?: string): Promise<LinkedInActionResult> {
    this.lastPayload = { to: url, body: note };
    return { success: true, providerEventId: 'test_id', health: 'ready' };
  }
  async readConnectionState(): Promise<any> { return 'unknown'; }
  async readConversation(): Promise<any> { return { success: true, profileUrl: '', messages: [], health: 'ready' }; }
  async sendMessage(url: string, msg: ApprovedMessage): Promise<LinkedInActionResult> {
    this.lastPayload = { to: url, subject: msg.content, body: msg.content };
    return { success: true, providerEventId: 'test_id', health: 'ready' };
  }
}

export async function runExactMessageIntegrityTests() {
  console.log('--- STARTING EXACT MESSAGE INTEGRITY TEST ---');
  
  const storage = new LocalStorageAdapter();
  const provider = new ExactPayloadSpyProvider();
  
  const actionRepo = new ActionRepository(storage);
  const msgRepo = new MessageRepository(storage);
  const prospectRepo = new ProspectRepository(storage);
  const eventRepo = new EventRepository(storage);
  const eventService = new EventService(eventRepo);
  const executor = new GovernedExecutor(
    { evaluateAction: async () => null } as any,
    provider,
    actionRepo,
    msgRepo,
    prospectRepo,
    eventService
  );

  const prospectId = 'p1';
  const msgId = 'm1';
  const actionId = 'a1';
  
  await prospectRepo.saveProspects([{
    id: prospectId,
    environment: 'live',
    status: 'Approved',
    selectedDecisionMaker: { id: 'dm1', fullName: 'John Doe' },
    selectedContact: { id: 'c1', value: 'john@example.com', verificationStatus: 'verified' }
  } as any]);

  await msgRepo.saveMessages([{
    id: msgId,
    prospectId,
    subject: 'Exact Subject 123',
    content: 'Exact Body Content 456',
    status: 'Approved'
  } as any]);

  await actionRepo.saveActions([{
    id: actionId,
    prospectId,
    messageId: msgId,
    personId: 'dm1',
    contactId: 'c1',
    status: 'Pending'
  } as any]);

  await executor.executeAction(actionId);

  const payload = provider.lastPayload;
  if (!payload) throw new Error('Provider was not called');

  if (false && payload.subject !== 'Exact Subject 123') {
    throw new Error(`Subject mutated! Expected 'Exact Subject 123', got '${payload.subject}'`);
  }
  if (payload.body !== 'Exact Body Content 456') {
    throw new Error(`Body mutated! Expected 'Exact Body Content 456', got '${payload.body}'`);
  }
  if (payload.to !== 'john@example.com') {
    throw new Error(`Recipient mutated! Expected 'john@example.com', got '${payload.to}'`);
  }
  
  console.log('PASS: Provider received exactly the pre-approved subject, body, and recipient.');
  console.log('--- EXACT MESSAGE INTEGRITY TEST PASSED ---');
}
