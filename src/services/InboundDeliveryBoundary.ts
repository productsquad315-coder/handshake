import { InboundEmailEvent, IInboundEmailProvider } from './providers/IInboundEmailProvider';
import { EventService } from './EventService';
import { MessageRepository } from '@/repositories/MessageRepository';
import { ProspectRepository } from '@/repositories/ProspectRepository';
import { InboundEventRepository } from '@/repositories/InboundEventRepository';
import { InboxService } from './InboxService';

export class InboundDeliveryBoundary {
  constructor(
    private inboundProvider: IInboundEmailProvider,
    private messageRepo: MessageRepository,
    private prospectRepo: ProspectRepository,
    private inboundRepo: InboundEventRepository,
    private eventService: EventService,
    private inboxService: InboxService
  ) {}

  async start(): Promise<void> {
    await this.inboundProvider.startListening(this.handleInboundEvent.bind(this));
  }

  async stop(): Promise<void> {
    await this.inboundProvider.stopListening();
  }

  public async handleInboundEvent(event: InboundEmailEvent): Promise<void> {
    const hasProcessed = await this.inboundRepo.hasProcessed(event.provider, event.providerEventId);
    if (hasProcessed) {
      console.log('[InboundDelivery] Ignoring duplicate event ' + event.providerEventId);
      return;
    }

    if (event.authenticity === 'failed') {
      console.warn('[InboundDelivery] Dropping event due to failed authenticity check: ' + event.providerEventId);
      await this.inboundRepo.recordEvent({
        id: crypto.randomUUID(),
        provider: event.provider,
        providerEventId: event.providerEventId,
        providerMessageId: event.providerMessageId,
        status: 'rejected_authenticity',
        authenticity: event.authenticity,
        receivedAt: event.receivedAt,
        processedAt: new Date().toISOString(),
        fromEmail: event.from.email
      });
      return;
    }

    let prospectId: string | undefined;
    let messageId: string | undefined;

    if (event.inReplyToProviderMessageId) {
      const messages = await this.messageRepo.getMessages();
      const correlatedMessage = messages.find(m => m.providerMessageId === event.inReplyToProviderMessageId);
      
      if (correlatedMessage) {
        messageId = correlatedMessage.id;
        prospectId = correlatedMessage.prospectId;
      }
    }

    if (!prospectId) {
      const prospects = await this.prospectRepo.getProspects();
      const fromEmail = event.from.email.toLowerCase();
      
      const correlatedProspect = prospects.find(p => {
        if (p.selectedContact && p.selectedContact.normalizedValue === fromEmail) return true;
        return false;
      });

      if (correlatedProspect) {
        prospectId = correlatedProspect.id;
      }
    }

    if (!prospectId) {
      console.warn('[InboundDelivery] Uncorrelated inbound message from ' + event.from.email + '. Persisting as uncorrelated.');
      await this.inboundRepo.recordEvent({
        id: crypto.randomUUID(),
        provider: event.provider,
        providerEventId: event.providerEventId,
        providerMessageId: event.providerMessageId,
        status: 'uncorrelated',
        authenticity: event.authenticity,
        receivedAt: event.receivedAt,
        processedAt: new Date().toISOString(),
        fromEmail: event.from.email
      });
      return;
    }

    await this.inboundRepo.recordEvent({
        id: crypto.randomUUID(),
        provider: event.provider,
        providerEventId: event.providerEventId,
        providerMessageId: event.providerMessageId,
        status: 'processed',
        authenticity: event.authenticity,
        receivedAt: event.receivedAt,
        processedAt: new Date().toISOString(),
        prospectId,
        messageId,
        fromEmail: event.from.email
    });

    await this.eventService.logEvent({
      type: 'reply_received',
      prospectId,
      messageId,
      actor: 'prospect',
      outcome: 'Inbound reply received and correlated',
      metadata: {
        providerEventId: event.providerEventId,
        providerMessageId: event.providerMessageId,
        fromEmail: event.from.email,
        authenticity: event.authenticity
      }
    });

    try {
      const reply = await this.inboxService.processInboundReply(prospectId, event.bodyText);
      reply.providerEventId = event.providerEventId;
      if (messageId) {
        reply.messageId = messageId;
      }
    } catch (e) {
      console.error('[InboundDelivery] Failed to process reply in InboxService: ', e);
    }
  }
}
