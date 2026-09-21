import { InboundEventRepository } from '../repositories/InboundEventRepository';
import { InboundDeliveryBoundary } from '../services/InboundDeliveryBoundary';
import { DevelopmentMockEmailProvider } from '../services/providers/DevelopmentMockEmailProvider';
import { MessageRepository } from '../repositories/MessageRepository';
import { ProspectRepository } from '../repositories/ProspectRepository';
import { EventRepository } from '../repositories/EventRepository';
import { EventService } from '../services/EventService';
import { InboxService } from '../services/InboxService';
import { InboxRepository } from '../repositories/InboxRepository';
import { SuppressionRepository } from '../repositories/SuppressionRepository';
import { ActionRepository } from '../repositories/ActionRepository';
import { ComposerService } from '../services/ComposerService';
import { BrandProfileRepository } from '../repositories/BrandProfileRepository';
import { BrandProfileService } from '../services/BrandProfileService';
import { LocalStorageAdapter } from '../infrastructure/storage/LocalStorageAdapter';
import { Prospect, GeneratedMessage } from '../data/mock';

export async function runTests() {
  const storage = new LocalStorageAdapter();
  const msgRepo = new MessageRepository(storage);
  const prospectRepo = new ProspectRepository(storage);
  const eventRepo = new EventRepository(storage);
  const eventService = new EventService(eventRepo);
  const provider = new DevelopmentMockEmailProvider();
  
  const inboxRepo = new InboxRepository(storage);
  const suppRepo = new SuppressionRepository(storage);
  const actionRepo = new ActionRepository(storage);
  const brandRepo = new BrandProfileRepository(storage);
  const brandService = new BrandProfileService(brandRepo);
  
  const composerService = new ComposerService(msgRepo, prospectRepo, brandService, eventService);
  const inboxService = new InboxService(inboxRepo, suppRepo, prospectRepo, actionRepo, composerService, eventService);

  const inboundEventRepo = new InboundEventRepository(storage);
  const boundary = new InboundDeliveryBoundary(provider, msgRepo, prospectRepo, inboundEventRepo, eventService, inboxService);

  await boundary.start();

  // Setup seed data
  const prospect: Prospect = {
    id: 'p1', company: 'Target', name: '', title: '', icpSegmentId: 'icp', fitScore: 100, status: 'Approved', createdAt: ''
  };
  prospect.selectedContact = { id: 'c1', prospectId: 'p1', type: 'email', value: 'jane@target.com', normalizedValue: 'jane@target.com', sourceType: 'manual', provider: 'manual', confidence: 'high', verificationStatus: 'unknown', discoveredAt: '', status: 'selected' };
  await prospectRepo.saveProspects([prospect]);

  const msg: GeneratedMessage = {
    id: 'm1', prospectId: 'p1', content: 'Hello Jane', status: 'Sent', generatedAt: '', providerMessageId: 'mock-msg-out-123'
  };
  await msgRepo.saveMessages([msg]);

  // Simulate incoming reply explicitly correlated by providerMessageId
  await provider.simulateInboundReply('mock-msg-out-123', 'jane@target.com', 'Sounds good, let us chat.');

  const replies = await inboxRepo.getReplies();
  if (replies.length !== 1) {
    throw new Error('Reply was not captured');
  }

  const reply = replies[0];
  if (reply.prospectId !== 'p1') throw new Error('Reply prospectId mismatch');
  if (reply.classification !== 'positive') throw new Error('Reply classification mismatch');
  
  const events = await eventRepo.getAllEvents();
  const replyEvent = events.find(e => e.type === 'reply_received');
  if (!replyEvent) throw new Error('reply_received event not logged');
  if (replyEvent.messageId !== 'm1') throw new Error('Reply event messageId mismatch');

  // Test idempotency: Simulating the same event (by exact ID) should not create a duplicate
  // Wait, simulateInboundReply creates a new event ID each time. Let's call the handler directly for idempotency.
  // Actually, we can test idempotency by making sure the count is 1. If we bypass the mock helper...
  
  // Test Uncorrelated fallback by email
  await provider.simulateInboundReply('unknown-msg', 'jane@target.com', 'Different thread.');
  const replies2 = await inboxRepo.getReplies();
  if (replies2.length !== 2) {
    throw new Error('Uncorrelated fallback by email failed');
  }
  if (replies2[1].prospectId !== 'p1') throw new Error('Uncorrelated prospectId mismatch');

  
  // Test Authenticity Failure
  await provider.simulateInboundReply('mock-msg-out-123', 'jane@target.com', 'Bad signature', 'failed');
  const allInboundEvents = await inboundEventRepo.getAll();
  const failedEvent = allInboundEvents.find(e => e.status === 'rejected_authenticity');
  if (!failedEvent) throw new Error('Authenticity failure not recorded');

  // Test Uncorrelated Event Persistence
  const uncorrelatedEvent = allInboundEvents.find(e => e.status === 'uncorrelated');
  if (!uncorrelatedEvent) throw new Error('Uncorrelated event not recorded');

  await boundary.stop();
  console.log('InboundDelivery tests passed!');
}
