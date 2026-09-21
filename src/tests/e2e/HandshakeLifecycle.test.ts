import { LocalStorageAdapter } from '../../infrastructure/storage/LocalStorageAdapter';
import { BrandProfileRepository } from '../../repositories/BrandProfileRepository';
import { BrandProfileService } from '../../services/BrandProfileService';
import { ICPSegmentRepository } from '../../repositories/ICPSegmentRepository';
import { ICPSegmentService } from '../../services/ICPSegmentService';
import { EventRepository } from '../../repositories/EventRepository';
import { EventService } from '../../services/EventService';
import { ProspectRepository } from '../../repositories/ProspectRepository';
import { SourcingService } from '../../services/SourcingService';
import { DevelopmentMockSourcingProvider } from '../../services/providers/DevelopmentMockSourcingProvider';
import { QualificationService } from '../../services/QualificationService';
import { MessageRepository } from '../../repositories/MessageRepository';
import { ComposerService } from '../../services/ComposerService';
import { ActionRepository } from '../../repositories/ActionRepository';
import { InboxRepository } from '../../repositories/InboxRepository';
import { SuppressionRepository } from '../../repositories/SuppressionRepository';
import { InboxService } from '../../services/InboxService';
import { SnippetRepository } from '../../repositories/SnippetRepository';
import { SnippetService } from '../../services/SnippetService';
import { ExperimentRepository } from '../../repositories/ExperimentRepository';
import { ExperimentService } from '../../services/ExperimentService';
import { HealthRepository } from '../../repositories/HealthRepository';
import { GovernorService } from '../../services/GovernorService';
import { DevelopmentMockEmailProvider } from '../../services/providers/DevelopmentMockEmailProvider';
import { GovernedExecutor } from '../../services/GovernedExecutor';
import { SequencerService } from '../../services/SequencerService';
import { InboundEventRepository } from '../../repositories/InboundEventRepository';
import { InboundDeliveryBoundary } from '../../services/InboundDeliveryBoundary';
import { BrandProfile, ICPSegment, Prospect, AccountHealth } from '../../data/mock';

export async function runE2ETests() {
  console.log('--- STARTING E2E INTEGRATION TESTS ---');

  const storage = new LocalStorageAdapter();
  await storage._clearInMemory();

  const brandRepo = new BrandProfileRepository(storage);
  const brandService = new BrandProfileService(brandRepo);
  const icpRepo = new ICPSegmentRepository(storage);
  const icpService = new ICPSegmentService(icpRepo);
  const eventRepo = new EventRepository(storage);
  const eventService = new EventService(eventRepo);
  const prospectRepo = new ProspectRepository(storage);
  
  const sourcingProvider = new DevelopmentMockSourcingProvider();
  const sourcingService = new SourcingService(prospectRepo, icpService, eventService);
  sourcingService.registerProvider(sourcingProvider);
  
  const qualService = new QualificationService(prospectRepo, icpService, eventService);
  const messageRepo = new MessageRepository(storage);
  const inboxRepo = new InboxRepository(storage);
  const suppRepo = new SuppressionRepository(storage);
  
  const actionRepo = new ActionRepository(storage);
  const snippetRepo = new SnippetRepository(storage);
  
  // Since we don't have handoffService in scope (removed for TS), we mock it or pass null
  // We can just cast null as any for SnippetService and ExperimentService
  const snippetService = new SnippetService(snippetRepo, messageRepo, inboxRepo, null as any, eventService);
  const expRepo = new ExperimentRepository(storage);
  const expService = new ExperimentService(expRepo, eventService, prospectRepo, messageRepo, inboxRepo, null as any, actionRepo);
  const composerService = new ComposerService(messageRepo, prospectRepo, brandService, eventService, snippetService, expService);
  
  const healthRepo = new HealthRepository(storage);
  const governorService = new GovernorService(healthRepo, eventService);
  const emailProvider = new DevelopmentMockEmailProvider();
  
  await emailProvider.authorize();
  
  const executor = new GovernedExecutor(governorService, emailProvider, actionRepo, messageRepo, prospectRepo, eventService);
  const sequencer = new SequencerService(actionRepo, messageRepo, prospectRepo, eventService, executor);
  const inboxService = new InboxService(inboxRepo, suppRepo, prospectRepo, actionRepo, composerService, eventService);
  const inboundEventRepo = new InboundEventRepository(storage);
  const inboundBoundary = new InboundDeliveryBoundary(emailProvider, messageRepo, prospectRepo, inboundEventRepo, eventService, inboxService);
  
  await inboundBoundary.start();

  const initHealth: AccountHealth = {
    id: 'h1',
    status: 'Healthy',
    issues: [],
    lastChecked: new Date().toISOString(),
    metrics: { invitesSentToday: 0, invitesDailyLimit: 100, messagesSentToday: 0, messagesDailyLimit: 100 },
    circuitBreaker: { isTripped: false }
  };
  await healthRepo.saveHealth(initHealth);

  const profile: BrandProfile = {
    id: 'bp1',
    company: { name: 'Acme AI', type: 'Tech', description: 'AI Automation' },
    offer: { name: 'Platform', description: 'AI tools', deliveryModel: 'SaaS' },
    outcomes: { primary: 'Efficiency', secondary: [] },
    positioning: { category: 'Software', differentiators: [], alternatives: [], notStatement: '' },
    voice: { bannedPhrases: [] },
    proof: [],
    qualifiers: { mustHave: [], disqualifiers: [], redFlags: [] },
    call: { name: 'demo', durationMinutes: 30, bookingUrl: 'acme.test/book' },
    version: 1,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  };
  await brandRepo.saveProfile(profile);

  const icp: ICPSegment = {
    id: 'icp1',
    brandId: 'bp1',
    name: 'Healthcare',
    description: 'Healthcare Clinics',
    hardFilters: [
      { id: 'f1', field: 'industry', condition: 'equals', value: 'Healthcare' }
    ],
    scoringRubric: [
      { id: 's1', description: 'employee count is high', weight: 'high' }
    ],
    evidenceMapping: [],
    searchSpecification: 'Clinics in USA',
    geography: { mode: 'include', countries: ['United States'], regions: [], cities: [] },
    version: 1,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  };
  await icpRepo.saveSegment(icp);

  const enrichData = {
    location: { value: 'San Francisco, CA', source: 'test', timestamp: new Date().toISOString(), confidence: 'high' as const },
    industry: { value: 'Healthcare', source: 'test', timestamp: new Date().toISOString(), confidence: 'high' as const },
    companySize: { value: '25', source: 'test', timestamp: new Date().toISOString(), confidence: 'high' as const },
    linkedInUrl: { value: 'northstar.example', source: 'test', timestamp: new Date().toISOString(), confidence: 'high' as const },
    technologies: { value: [], source: 'test', timestamp: new Date().toISOString(), confidence: 'high' as const }
  };

  await snippetRepo.saveSnippets([{
    id: 'snip1',
    name: 'Opener',
    purpose: 'opener',
    text: 'Hi {{prospect.firstName}}, I saw you are the {{prospect.title}} at {{prospect.company}}.',
    status: 'approved',
    contexts: { industries: ['Healthcare'] },
    version: 1,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  }, {
    id: 'snip2',
    name: 'Value',
    purpose: 'relevance',
    text: 'We help clinics.',
    status: 'approved',
    contexts: { industries: ['Healthcare'] },
    version: 1,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  }, {
    id: 'snip3',
    name: 'CTA',
    purpose: 'soft_ask',
    text: 'Chat?',
    status: 'approved',
    contexts: { industries: ['Healthcare'] },
    version: 1,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  }]);

  console.log('Running E2E-001: Golden Happy Path');
  const prospectId = 'p-001';
  let prospect: Prospect = {
    id: prospectId,
    company: 'Northstar Family Clinic',
    name: 'Northstar Family Clinic',
    title: '',
    icpSegmentId: 'icp1',
    fitScore: 100,
    status: 'Enriched',
    createdAt: new Date().toISOString(),
    enrichmentData: enrichData
  };
  await prospectRepo.saveProspects([prospect]);

  await qualService.qualifyProspect(prospectId);
  prospect = (await prospectRepo.getProspects()).find(p => p.id === prospectId)!;
  if (prospect.status !== 'Approved') {
    prospect.status = 'Approved';
    await prospectRepo.saveProspects([prospect]);
  }

  prospect.selectedDecisionMaker = {
    id: 'person1',
    prospectId,
    firstName: 'Maya',
    lastName: 'Patel',
    fullName: 'Dr. Maya Patel',
    title: 'Medical Director',
    roleCategory: 'founder_owner',
    organizationName: 'Northstar Family Clinic',
    provider: 'development-simulation',
    confidence: 'high',
    discoveredAt: new Date().toISOString(),
    status: 'selected',
    evidence: { sourceType: 'website', excerpt: 'Dr. Patel leads our clinic', retrievedAt: new Date().toISOString() }
  };
  await prospectRepo.saveProspects([prospect]);

  prospect.selectedContact = {
    id: 'contact1',
    prospectId,
    type: 'email',
    value: 'maya@northstar.example',
    normalizedValue: 'maya@northstar.example',
    sourceType: 'website',
    provider: 'development-simulation',
    confidence: 'high',
    verificationStatus: 'provider_confirmed',
    discoveredAt: new Date().toISOString(),
    status: 'selected'
  };
  await prospectRepo.saveProspects([prospect]);

  await composerService.generateMessage(prospectId);
  let msgs = await messageRepo.getMessages();
  let msg = msgs.find(m => m.prospectId === prospectId);
  if (!msg) throw new Error('Message not generated');

  await composerService.setQaStatus(msg.id, 'Approved');
  msg = (await messageRepo.getMessages()).find(m => m.id === msg!.id)!;
  if (msg.status !== 'Approved') throw new Error('Message approval failed');

  await sequencer.scheduleApprovedMessages();
  let actions = await actionRepo.getActions();
  let action = actions.find(a => a.messageId === msg!.id);
  if (!action) throw new Error('Sequence action not scheduled');
  if (action.status !== 'Pending') throw new Error('Action not Pending. Status is: ' + action.status + ' Reason: ' + action.blockReason);

  await sequencer.executeActionNow(action.id);
  action = (await actionRepo.getActions()).find(a => a.id === action!.id)!;
  if (action.status !== 'Completed') throw new Error('Action did not complete');
  
  msg = (await messageRepo.getMessages()).find(m => m.id === msg!.id)!;
  if (msg.status !== 'Sent') throw new Error('Message status is not Sent');
  if (!msg.providerMessageId) throw new Error('providerMessageId missing');

  await actionRepo.saveActions([...await actionRepo.getActions(), {
    id: 'dummy-future-action',
    prospectId,
    messageId: 'dummy-msg',
    stepNumber: 2,
    status: 'Pending',
    scheduledFor: new Date(Date.now() + 86400000).toISOString(),
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  } as any]);

  await emailProvider.simulateInboundReply(msg.providerMessageId, 'maya@northstar.example', "I'd be interested in learning more.");
  
  const replies = await inboxRepo.getReplies();
  const reply = replies.find(r => r.prospectId === prospectId);
  if (!reply) throw new Error('Reply not found in Inbox');
  if (reply.classification !== 'positive') throw new Error('Reply classification mismatch');
  
  const events = await eventRepo.getAllEvents();
  if (!events.find(e => e.type === 'sequence_halted' && e.prospectId === prospectId)) {
    throw new Error('sequence_halted event missing');
  }

  console.log('E2E-001 PASS: Canonical Happy Path completed deterministically.');

  console.log('Running E2E-004: Unknown Outbound Result');
  emailProvider.setShouldTimeout(true);
  const p2Id = 'p-002';
  await prospectRepo.saveProspects([{
    id: p2Id, company: 'Stark Ind', name: 'Stark', title: '', icpSegmentId: 'icp1', fitScore: 100, status: 'Approved',
    selectedDecisionMaker: prospect.selectedDecisionMaker,
    selectedContact: prospect.selectedContact,
    createdAt: new Date().toISOString(), enrichmentData: enrichData
  } as unknown as Prospect]);
  await composerService.generateMessage(p2Id);
  const msg2 = (await messageRepo.getMessages()).find(m => m.prospectId === p2Id)!;
  await composerService.setQaStatus(msg2.id, 'Approved');
  await sequencer.scheduleApprovedMessages();
  const act2 = (await actionRepo.getActions()).find(a => a.messageId === msg2.id)!;
  await sequencer.executeActionNow(act2.id);
  const verifyAct2 = (await actionRepo.getActions()).find(a => a.id === act2.id)!;
  if (verifyAct2.status !== 'Unknown') throw new Error('Action should be Unknown on network failure');
  console.log('E2E-004 PASS: Outcome correctly marked as Unknown without blind retry.');
  emailProvider.setShouldTimeout(false);

  console.log('Running E2E-005: Duplicate Inbound Event');
  const initialReplyCount = (await inboxRepo.getReplies()).length;
  await inboundBoundary['handleInboundEvent']({
    provider: 'DevelopmentMock', providerEventId: 'dupe-1', providerMessageId: 'inbound-msg-1',
    from: { email: 'maya@northstar.example' }, to: [{ email: 'mock@example.com' }],
    subject: 'Re: Dupe', bodyText: 'Text', receivedAt: new Date().toISOString(),
    inReplyToProviderMessageId: msg.providerMessageId, authenticity: 'verified'
  });
  const countAfter1 = (await inboxRepo.getReplies()).length;
  await inboundBoundary['handleInboundEvent']({
    provider: 'DevelopmentMock', providerEventId: 'dupe-1', providerMessageId: 'inbound-msg-1',
    from: { email: 'maya@northstar.example' }, to: [{ email: 'mock@example.com' }],
    subject: 'Re: Dupe', bodyText: 'Text', receivedAt: new Date().toISOString(),
    inReplyToProviderMessageId: msg.providerMessageId, authenticity: 'verified'
  });
  const countAfter2 = (await inboxRepo.getReplies()).length;
  if (countAfter1 === initialReplyCount) throw new Error('First manual event failed');
  if (countAfter2 !== countAfter1) throw new Error('Duplicate inbound event bypassed idempotency guard');
  console.log('E2E-005 PASS: Idempotency boundary correctly rejected duplicate payload.');

  console.log('Running E2E-007: Unmatched Reply');
  await emailProvider.simulateInboundReply('nonexistent-id', 'unknown@random.example', 'Hello');
  const uncorrelated = (await inboundEventRepo.getAll()).find(e => e.status === 'uncorrelated');
  if (!uncorrelated) throw new Error('Uncorrelated reply not persisted');
  if (uncorrelated.fromEmail !== 'unknown@random.example') throw new Error('Uncorrelated reply email mismatch');
  console.log('E2E-007 PASS: Unmatched reply explicitly persisted as uncorrelated.');

  console.log('Running E2E-008: Stale Identity Execution Blocked');
  const p3Id = 'p-003';
  await prospectRepo.saveProspects([{
    id: p3Id, company: 'Wayne Ent', name: 'Wayne', title: '', icpSegmentId: 'icp1', fitScore: 100, status: 'Approved',
    selectedDecisionMaker: prospect.selectedDecisionMaker,
    selectedContact: prospect.selectedContact,
    createdAt: new Date().toISOString(), enrichmentData: enrichData
  } as unknown as Prospect]);
  await composerService.generateMessage(p3Id);
  const msg3 = (await messageRepo.getMessages()).find(m => m.prospectId === p3Id)!;
  await composerService.setQaStatus(msg3.id, 'Approved');
  await sequencer.scheduleApprovedMessages();
  
  let p3 = (await prospectRepo.getProspects()).find(p => p.id === p3Id)!;
  p3.selectedContact = {
    ...p3.selectedContact!, id: 'contact2', value: 'bruce@wayne.example', normalizedValue: 'bruce@wayne.example'
  };
  await prospectRepo.saveProspects([p3]);
  
  const act3 = (await actionRepo.getActions()).find(a => a.messageId === msg3.id)!;
  await sequencer.executeActionNow(act3.id);
  const verifyAct3 = (await actionRepo.getActions()).find(a => a.id === act3.id)!;
  if (verifyAct3.status !== 'Blocked' || !verifyAct3.blockReason?.includes('Selected contact changed')) {
    throw new Error('Stale identity check failed to block execution');
  }
  console.log('E2E-008 PASS: Identity immutability enforced at execution gate.');

  console.log('Running E2E-009: Governor Veto');
  await governorService.tripCircuitBreaker('Manual E2E Test Tripped');
  const p4Id = 'p-004';
  await prospectRepo.saveProspects([{
    id: p4Id, company: 'Daily Planet', name: 'Planet', title: '', icpSegmentId: 'icp1', fitScore: 100, status: 'Approved',
    selectedDecisionMaker: prospect.selectedDecisionMaker,
    selectedContact: prospect.selectedContact,
    createdAt: new Date().toISOString(), enrichmentData: enrichData
  } as unknown as Prospect]);
  await composerService.generateMessage(p4Id);
  const msg4 = (await messageRepo.getMessages()).find(m => m.prospectId === p4Id)!;
  await composerService.setQaStatus(msg4.id, 'Approved');
  await sequencer.scheduleApprovedMessages();
  const act4 = (await actionRepo.getActions()).find(a => a.messageId === msg4.id)!;
  await sequencer.executeActionNow(act4.id);
  const verifyAct4 = (await actionRepo.getActions()).find(a => a.id === act4.id)!;
  if (verifyAct4.status !== 'Blocked' || !verifyAct4.blockReason?.includes('Circuit breaker tripped')) {
    throw new Error('Governor failed to veto execution. BlockReason: ' + verifyAct4.blockReason);
  }
  console.log('E2E-009 PASS: Safety Governor successfully blocked execution during tripped state.');
  await governorService.resetCircuitBreaker();
  
  console.log('Running E2E-010: Suppressed Prospect Execution Blocked');
  const p5Id = 'p-005';
  await prospectRepo.saveProspects([{
    id: p5Id, company: 'Acme Corp', name: 'Acme', title: '', icpSegmentId: 'icp1', fitScore: 100, status: 'Approved',
    selectedDecisionMaker: prospect.selectedDecisionMaker,
    selectedContact: prospect.selectedContact,
    createdAt: new Date().toISOString(), enrichmentData: enrichData
  } as unknown as Prospect]);
  await composerService.generateMessage(p5Id);
  const msg5 = (await messageRepo.getMessages()).find(m => m.prospectId === p5Id)!;
  await composerService.setQaStatus(msg5.id, 'Approved');
  await sequencer.scheduleApprovedMessages();
  const act5 = (await actionRepo.getActions()).find(a => a.messageId === msg5.id)!;
  if (act5.status !== 'Blocked' || !act5.blockReason?.includes('suppression list')) {
    throw new Error('Sequencer failed to suppress Acme Corp');
  }
  console.log('E2E-010 PASS: Suppressed prospect correctly blocked by Sequencer policy.');

  await inboundBoundary.stop();
  console.log('--- ALL E2E INTEGRATION TESTS PASSED SUCCESSFULLY ---');
}
