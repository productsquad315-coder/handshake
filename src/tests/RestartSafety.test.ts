import { LocalStorageAdapter } from '../infrastructure/storage/LocalStorageAdapter';
import { InboundEventRepository } from '../repositories/InboundEventRepository';
import { ActionRepository } from '../repositories/ActionRepository';
import { InboxRepository } from '../repositories/InboxRepository';
import { InboundEmailEvent } from '../services/providers/IInboundEmailProvider';
import { InboxService } from '../services/InboxService';
import { InboundDeliveryBoundary } from '../services/InboundDeliveryBoundary';
import { MessageRepository } from '../repositories/MessageRepository';
import { ProspectRepository } from '../repositories/ProspectRepository';
import { EventService } from '../services/EventService';
import { EventRepository } from '../repositories/EventRepository';

export async function runRestartSafetyTests() {
  console.log('--- STARTING RESTART SAFETY & IDEMPOTENCY TESTS ---');
  
  const storage1 = new LocalStorageAdapter();
  
  const inboundRepo1 = new InboundEventRepository(storage1);
  const inboxRepo1 = new InboxRepository(storage1);
  const actionRepo1 = new ActionRepository(storage1);
  const prospectRepo1 = new ProspectRepository(storage1);
  const msgRepo1 = new MessageRepository(storage1);
  const eventRepo1 = new EventRepository(storage1);
  const eventService1 = new EventService(eventRepo1);
  const inboxService1 = new InboxService(inboxRepo1, null as any, prospectRepo1, actionRepo1, { draftReply: async () => 'mock reply' } as any, eventService1);
  const boundary1 = new InboundDeliveryBoundary(null as any, msgRepo1, prospectRepo1, inboundRepo1, eventService1, inboxService1);

  await prospectRepo1.saveProspects([{ id: 'p1', name: 'Restart Test', status: 'Approved', selectedContact: { value: 'test@test.com' } } as any]);
  await msgRepo1.saveMessages([{ id: 'm1', prospectId: 'p1', providerMessageId: 're_123' } as any]);

  const eventPayload: InboundEmailEvent = {
    provider: 'Resend',
    providerEventId: 'evt_1',
    providerMessageId: 're_456',
    inReplyToProviderMessageId: 're_123',
    from: { email: 'reply@test.com' },
    to: [{ email: 'me@me.com' }],
    subject: 'Re: Test',
    bodyText: 'Yes',
    receivedAt: new Date().toISOString(),
    authenticity: 'verified'
  };

  await boundary1.handleInboundEvent(eventPayload);
  
  // Verify it saved
  const evts1 = await inboundRepo1.getAll();
  if (evts1.length !== 1) throw new Error('Inbound event not saved');

  // --- PROCESS RESTART ---
  const state = storage1._exportState();
  const storage2 = new LocalStorageAdapter();
  storage2._importState(state);

  const inboundRepo2 = new InboundEventRepository(storage2);
  const inboxRepo2 = new InboxRepository(storage2);
  const actionRepo2 = new ActionRepository(storage2);
  const prospectRepo2 = new ProspectRepository(storage2);
  const msgRepo2 = new MessageRepository(storage2);
  const eventRepo2 = new EventRepository(storage2);
  const eventService2 = new EventService(eventRepo2);
  const inboxService2 = new InboxService(inboxRepo2, null as any, prospectRepo2, actionRepo2, { draftReply: async () => 'mock reply' } as any, eventService2);
  const boundary2 = new InboundDeliveryBoundary(null as any, msgRepo2, prospectRepo2, inboundRepo2, eventService2, inboxService2);

  const evts2 = await inboundRepo2.getAll();
  if (evts2.length !== 1) throw new Error('Inbound event did not survive restart');
  console.log('PASS: Inbound persistence survives restart');

  const replies2 = await inboxRepo2.getReplies();
  if (replies2.length !== 1) throw new Error('Correlation did not survive restart');
  console.log('PASS: Correlation survives restart');

  // Inject duplicate
  await boundary2.handleInboundEvent(eventPayload);
  const evts3 = await inboundRepo2.getAll();
  if (evts3.length !== 1) throw new Error('Duplicate bypass survived idempotency check');
  console.log('PASS: Idempotency survives restart (Duplicate dropped)');

  console.log('--- RESTART SAFETY TESTS PASSED ---');
}
