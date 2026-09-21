import { Reply } from '@/data/mock';
import { ReplyClassifier } from './ReplyClassifier';
import { InboxRepository } from '@/repositories/InboxRepository';
import { SuppressionRepository } from '@/repositories/SuppressionRepository';
import { ProspectRepository } from '@/repositories/ProspectRepository';
import { ActionRepository } from '@/repositories/ActionRepository';
import { ComposerService } from './ComposerService';
import { EventService } from './EventService';

export class InboxService {
  private classifier: ReplyClassifier;

  constructor(
    private inboxRepo: InboxRepository,
    private suppressionRepo: SuppressionRepository,
    private prospectRepo: ProspectRepository,
    private actionRepo: ActionRepository,
    private composerService: ComposerService,
    private eventService?: EventService
  ) {
    this.classifier = new ReplyClassifier();
  }

  async processInboundReply(prospectId: string, content: string): Promise<Reply> {
    const prospects = await this.prospectRepo.getProspects();
    const prospect = prospects.find(p => p.id === prospectId);
    
    if (!prospect) {
      throw new Error('Prospect not found');
    }

    // 1. Deterministic Classification
    const classification = this.classifier.classify(content);

    // 2. Draft suggested response safely (NEVER auto-reply)
    let suggestedResponse: string | undefined;
    const drafted = await this.composerService.draftReply(prospectId, classification.intent);
    if (drafted) {
      suggestedResponse = drafted;
    }

    const reply: Reply = {
      id: crypto.randomUUID(),
      prospectId,
      content,
      classification: classification.intent,
      matchedRule: classification.matchedRule,
      matchedSpan: classification.matchedSpan,
      suggestedResponse,
      status: 'Requires_Action',
      receivedAt: new Date().toISOString()
    };

    // 3. Save the reply for human review
    await this.inboxRepo.addReply(reply);

    // 4. Determine new Prospect Status
    let newStatus: 'Replied' | 'Suppressed' = 'Replied';
    if (classification.intent === 'hard_no' || classification.intent === 'angry') {
      newStatus = 'Suppressed';
      // 5. Global suppression addition
      await this.suppressionRepo.addSuppression({
        id: crypto.randomUUID(),
        domain: prospect.domain || prospect.company,
        reason: `Reply classification: ${classification.intent}`,
        addedAt: new Date().toISOString()
      });
    }

    // Update prospect status
    prospect.status = newStatus;
    await this.prospectRepo.saveProspects([prospect]);

    // 6. Halt active sequences (cancel pending/blocked actions)
    const actions = await this.actionRepo.getActions();
    let actionsModified = false;
    let haltedActionCount = 0;
    
    for (const a of actions) {
      if (a.prospectId === prospectId && (a.status === 'Pending' || a.status === 'Blocked')) {
        a.status = 'Cancelled';
        a.blockReason = `Sequence halted due to inbound reply (${classification.intent})`;
        actionsModified = true;
        haltedActionCount++;
      }
    }
    
    if (actionsModified) {
      await this.actionRepo.saveActions(actions);
    }

    if (this.eventService) {
      await this.eventService.logEvent({
        type: 'reply_received',
        prospectId,
        actor: 'system',
        outcome: `Reply intent: ${classification.intent}`
      });

      if (haltedActionCount > 0) {
        await this.eventService.logEvent({
          type: 'sequence_halted',
          prospectId,
          actor: 'system',
          outcome: `Sequence halted: ${haltedActionCount} actions cancelled`
        });
      }
    }

    return reply;
  }

  async markAsHandled(replyId: string): Promise<void> {
    const replies = await this.inboxRepo.getReplies();
    const reply = replies.find(r => r.id === replyId);
    if (reply) {
      reply.status = 'Handled';
      await this.inboxRepo.saveReplies(replies);
    }
  }

  async getInbox(): Promise<Reply[]> {
    return await this.inboxRepo.getReplies();
  }
}
