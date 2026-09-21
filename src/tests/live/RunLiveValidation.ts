import { LocalStorageAdapter } from '../../infrastructure/storage/LocalStorageAdapter';
import { BrandProfileRepository } from '../../repositories/BrandProfileRepository';
import { BrandProfileService } from '../../services/BrandProfileService';
import { ICPSegmentRepository } from '../../repositories/ICPSegmentRepository';
import { EventRepository } from '../../repositories/EventRepository';
import { EventService } from '../../services/EventService';
import { ProspectRepository } from '../../repositories/ProspectRepository';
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
import { GovernedExecutor } from '../../services/GovernedExecutor';
import { SequencerService } from '../../services/SequencerService';
import { InboundEventRepository } from '../../repositories/InboundEventRepository';
import { InboundDeliveryBoundary } from '../../services/InboundDeliveryBoundary';
import { ResendEmailProvider } from '../../services/providers/ResendEmailProvider';
import { Prospect } from '../../data/mock';
import * as http from 'node:http';

export async function runLiveValidation() {
  console.log('--- STARTING CONTROLLED LIVE RESEND VALIDATION ---');

  const apiKey = process.env.RESEND_API_KEY;
  const webhookSecret = process.env.RESEND_WEBHOOK_SECRET;
  const senderEmail = process.env.AUTHORIZED_SENDER_EMAIL;
  const recipientEmail = process.env.CONTROLLED_RECIPIENT_EMAIL;

  if (!apiKey || !webhookSecret || !senderEmail || !recipientEmail) {
    console.error('LIVE VALIDATION: NOT YET PERFORMED');
    console.error('Missing required environment variables for live test:');
    console.error('RESEND_API_KEY, RESEND_WEBHOOK_SECRET, AUTHORIZED_SENDER_EMAIL, CONTROLLED_RECIPIENT_EMAIL');
    process.exit(0);
  }

  // Setup DI
  const storage = new LocalStorageAdapter();
  await storage._clearInMemory();
  
  // Inject into local storage fallback so provider can read it

  const eventRepo = new EventRepository(storage);
  const eventService = new EventService(eventRepo);
  const healthRepo = new HealthRepository(storage);
  const governorService = new GovernorService(healthRepo, eventService);
  
  const provider = new ResendEmailProvider(async () => apiKey, async () => webhookSecret, async () => senderEmail) as any;

  const prospectRepo = new ProspectRepository(storage);
  const actionRepo = new ActionRepository(storage);
  const messageRepo = new MessageRepository(storage);
  
  const executor = new GovernedExecutor(governorService, provider, actionRepo, messageRepo, prospectRepo, eventService);
  const sequencer = new SequencerService(actionRepo, messageRepo, prospectRepo, eventService, executor);
  
  const brandRepo = new BrandProfileRepository(storage);
  const brandService = new BrandProfileService(brandRepo);
  const icpRepo = new ICPSegmentRepository(storage);
  
  
  const inboxRepo = new InboxRepository(storage);
  const suppRepo = new SuppressionRepository(storage);
  const snippetRepo = new SnippetRepository(storage);
  const snippetService = new SnippetService(snippetRepo, messageRepo, inboxRepo, null as any, eventService);
  const expRepo = new ExperimentRepository(storage);
  const expService = new ExperimentService(expRepo, eventService, prospectRepo, messageRepo, inboxRepo, null as any, actionRepo);
  const composerService = new ComposerService(messageRepo, prospectRepo, brandService, eventService, snippetService, expService);
  
  const inboxService = new InboxService(inboxRepo, suppRepo, prospectRepo, actionRepo, composerService, eventService);
  const inboundEventRepo = new InboundEventRepository(storage);
  const inboundBoundary = new InboundDeliveryBoundary(provider, messageRepo, prospectRepo, inboundEventRepo, eventService, inboxService);
  
  // Start inbound boundary (In Node, we must mock the electronAPI for the webhook server)
  let webhookCallback: any = null;
  let webhookServer: http.Server | null = null;
  
  (global as any).window = {
    crypto: require('node:crypto').webcrypto, // native webcrypto
    electronAPI: {
      startWebhookServer: async (port: number) => {
        webhookServer = http.createServer((req, res) => {
          let body = '';
          req.on('data', chunk => body += chunk.toString());
          req.on('end', () => {
            let authenticity = 'unverified';
            const secret = process.env.RESEND_WEBHOOK_SECRET;
            if (secret) {
              try {
                const lowerHeaders: any = {};
                for (const k in req.headers) lowerHeaders[k.toLowerCase()] = req.headers[k];
                const svixId = lowerHeaders['svix-id'];
                const svixTimestamp = lowerHeaders['svix-timestamp'];
                const svixSignature = lowerHeaders['svix-signature'];
                if (svixId && svixTimestamp && svixSignature) {
                  const signedContent = `${svixId}.${svixTimestamp}.${body}`;
                  const secretBytes = Buffer.from(secret.replace(/^whsec_/, ''), 'base64');
                  const crypto = require('node:crypto');
                  const hmac = crypto.createHmac('sha256', secretBytes);
                  hmac.update(signedContent);
                  const computedSignature = hmac.digest('base64');
                  const signatures = svixSignature.split(',').map((s: string) => s.split('v1=')[1]);
                  authenticity = signatures.includes(computedSignature) ? 'verified' : 'failed';
                }
              } catch (e) {
                authenticity = 'failed';
              }
            }
            if (webhookCallback) webhookCallback({ body, headers: req.headers, authenticity });
            res.writeHead(200);
            res.end('OK');
          });
        });
        webhookServer.listen(port, () => console.log(`[LIVE TEST] Webhook listener running on port ${port}`));
      },
      stopWebhookServer: async () => {
        if (webhookServer) webhookServer.close();
      },
      onWebhookReceived: (cb: any) => { webhookCallback = cb; }
    }
  };

  await inboundBoundary.start();

  // Setup prerequisites
  await healthRepo.saveHealth({ id: 'h1', status: 'Healthy', issues: [], lastChecked: new Date().toISOString(), metrics: { invitesSentToday: 0, invitesDailyLimit: 100, messagesSentToday: 0, messagesDailyLimit: 100 }, circuitBreaker: { isTripped: false } });
  await brandRepo.saveProfile({ id: 'bp1', company: { name: 'Acme AI', type: 'Tech', description: '' }, offer: { name: 'Platform', description: '', deliveryModel: 'SaaS' }, outcomes: { primary: 'Efficiency', secondary: [] }, positioning: { category: 'Software', differentiators: [], alternatives: [], notStatement: '' }, voice: { bannedPhrases: [] }, proof: [], qualifiers: { mustHave: [], disqualifiers: [], redFlags: [] }, call: { name: 'demo', durationMinutes: 30, bookingUrl: '' }, version: 1, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() });
  await icpRepo.saveSegment({ id: 'icp1', brandId: 'bp1', name: 'Test', description: '', hardFilters: [], scoringRubric: [], evidenceMapping: [], searchSpecification: '', geography: { mode: 'include', countries: [], regions: [], cities: [] }, version: 1, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() });
  
  await snippetRepo.saveSnippets([{
    id: 'snip1', name: 'Opener', purpose: 'opener', text: 'Hello {{prospect.firstName}}, this is a governed live test.', status: 'approved', contexts: {}, version: 1, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString()
  }]);

  // Create LIVE test prospect
  const prospectId = 'live-test-p1';
  await prospectRepo.saveProspects([{
    id: prospectId,
    environment: 'live',
    icpSegmentId: 'icp1',
    name: 'Controlled Test Corp',
    company: 'Controlled Test Corp',
    title: '',
    fitScore: 100,
    status: 'Approved',
    selectedDecisionMaker: { id: 'p1', prospectId, fullName: 'Test User', firstName: 'Test', title: 'Tester', roleCategory: 'other', organizationName: 'Controlled Test Corp', provider: 'test', confidence: 'high', discoveredAt: new Date().toISOString(), status: 'selected', evidence: { sourceType: 'manual', retrievedAt: new Date().toISOString() } },
    selectedContact: { id: 'c1', prospectId, type: 'email', value: recipientEmail, normalizedValue: recipientEmail, sourceType: 'manual', provider: 'test', confidence: 'high', verificationStatus: 'user_confirmed', discoveredAt: new Date().toISOString(), status: 'selected' },
    createdAt: new Date().toISOString()
  } as unknown as Prospect]);

  console.log('[LIVE TEST] Generating message...');
  await composerService.generateMessage(prospectId);
  const msg = (await messageRepo.getMessages()).find(m => m.prospectId === prospectId)!;
  await composerService.setQaStatus(msg.id, 'Approved');
  
  console.log('[LIVE TEST] Scheduling sequence...');
  await sequencer.scheduleApprovedMessages();
  const act = (await actionRepo.getActions()).find(a => a.messageId === msg.id)!;
  
  console.log(`[LIVE TEST] Executing live governed send to ${recipientEmail}...`);
  await sequencer.executeActionNow(act.id);
  
  const updatedMsg = (await messageRepo.getMessages()).find(m => m.id === msg.id)!;
  if (updatedMsg.status !== 'Sent' || !updatedMsg.providerMessageId) {
    console.error('Send failed!', updatedMsg);
    process.exit(1);
  }
  
  console.log(`[LIVE TEST] SUCCESS! Outbound message sent.`);
  console.log(`[LIVE TEST] Resend Message ID: ${updatedMsg.providerMessageId}`);
  
  // Dummy future action to verify halt
  await actionRepo.saveActions([...await actionRepo.getActions(), {
    id: 'live-dummy-future', prospectId, messageId: 'dummy', stepNumber: 2, status: 'Pending', scheduledFor: new Date(Date.now() + 86400000).toISOString(), createdAt: new Date().toISOString(), updatedAt: new Date().toISOString()
  } as any]);

  console.log('\n======================================================');
  console.log('ACTION REQUIRED:');
  console.log(`Please reply to the email sent to ${recipientEmail}`);
  console.log('Waiting for Resend webhook on http://localhost:3000/webhook ...');
  console.log('(Ensure ngrok is running and forwarding port 3000 to Resend)');
  console.log('======================================================\n');

  // We wait here indefinitely until the webhook arrives
  setInterval(async () => {
    const replies = await inboxRepo.getReplies();
    if (replies.length > 0) {
      console.log('\n[LIVE TEST] WEBHOOK RECEIVED AND PROCESSED!');
      console.log('[LIVE TEST] Reply Classification:', replies[0].classification);
      
      const events = await eventRepo.getAllEvents();
      const haltEvent = events.find(e => e.type === 'sequence_halted' && e.prospectId === prospectId);
      if (haltEvent) {
        console.log('[LIVE TEST] Sequence Halt Event Confirmed!');
        console.log('--- LIVE VALIDATION FULLY COMPLETE ---');
        process.exit(0);
      }
    }
  }, 2000);
}
