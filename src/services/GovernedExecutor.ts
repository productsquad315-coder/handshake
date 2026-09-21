import { GovernorService } from './GovernorService';
import { ILinkedInBrowserProvider } from './providers/ILinkedInBrowserProvider';
import { ActionRepository } from '@/repositories/ActionRepository';
import { MessageRepository } from '@/repositories/MessageRepository';
import { ProspectRepository } from '@/repositories/ProspectRepository';
import { EventService } from './EventService';

export class GovernedExecutor {
  constructor(
    private governor: GovernorService,
    private linkedinProvider: ILinkedInBrowserProvider,
    private actionRepo: ActionRepository,
    private messageRepo: MessageRepository,
    private prospectRepo: ProspectRepository,
    private eventService: EventService
  ) {}

  async executeAction(actionId: string): Promise<void> {
    const actions = await this.actionRepo.getActions();
    const action = actions.find(a => a.id === actionId);
    
    if (!action) throw new Error('Action not found');
    
    if (action.status === 'Completed' || action.status === 'Executing' || action.status === 'Unknown') {
        return; 
    }

    await this.eventService.logEvent({
      type: 'message_execution_requested',
      prospectId: action.prospectId,
      actionId: action.id,
      messageId: action.messageId,
      actor: 'system',
      outcome: 'Execution requested'
    });

    const rejectAction = async (reason: string) => {
        action.status = 'Blocked';
        action.blockReason = reason;
        action.updatedAt = new Date().toISOString();
        await this.actionRepo.saveActions([action]);
        await this.eventService.logEvent({
            type: 'message_execution_blocked',
            prospectId: action.prospectId,
            actionId: action.id,
            messageId: action.messageId,
            actor: 'system',
            outcome: 'Execution blocked: ' + reason
        });
    };

    const prospects = await this.prospectRepo.getProspects();
    const prospect = prospects.find(p => p.id === action.prospectId);
    if (!prospect) return rejectAction('Prospect not found');
    if (prospect.status !== 'Approved') return rejectAction('Organization not qualified');
    if (!prospect.selectedDecisionMaker) return rejectAction('Decision maker not selected');
    if (!prospect.selectedContact) return rejectAction('Contact not selected');
    if (prospect.selectedContact.verificationStatus === 'invalid' || prospect.selectedContact.verificationStatus === 'unavailable') {
        return rejectAction('Contact usable verification failed');
    }

    if (action.personId && action.personId !== prospect.selectedDecisionMaker.id) {
        return rejectAction('Selected decision maker changed after scheduling');
    }
    if (action.contactId && action.contactId !== prospect.selectedContact.id) {
        return rejectAction('Selected contact changed after scheduling');
    }

    const messages = await this.messageRepo.getMessages();
    const message = messages.find(m => m.id === action.messageId);
    if (!message) return rejectAction('Message missing');
    if (message.status === 'Stale') return rejectAction('Message is stale');
    if (message.status !== 'Approved') return rejectAction('Message not approved');
    if (message.qaStatus === 'failed') return rejectAction('Message QA failed');

    const providerHealth = await this.linkedinProvider.checkHealth();
    if (providerHealth !== 'ready') {
        return rejectAction('Preflight failed: LinkedIn browser provider is ' + providerHealth);
    }

    const governorRejection = await this.governor.evaluateAction(action);
    if (governorRejection) {
        return rejectAction('Governor veto: ' + governorRejection);
    }

    action.status = 'Executing';
    action.updatedAt = new Date().toISOString();
    await this.actionRepo.saveActions([action]);

    await this.eventService.logEvent({
        type: 'message_execution_started',
        prospectId: action.prospectId,
        actionId: action.id,
        messageId: action.messageId,
        actor: 'system',
        outcome: 'Payload handed to LinkedIn Provider'
    });

    try {
        let result;
        if (action.type === 'LinkedIn_Invite') {
            result = await this.linkedinProvider.sendConnectionInvite(prospect.selectedContact.value, message.content);
        } else if (action.type === 'LinkedIn_Message') {
            result = await this.linkedinProvider.sendMessage(prospect.selectedContact.value, { id: message.id, content: message.content });
        } else {
            return rejectAction('Preflight failed: Unsupported action type ' + action.type);
        }

        if (result.success) {
            action.status = 'Completed';
            action.updatedAt = new Date().toISOString();
            await this.actionRepo.saveActions([action]);

            message.status = 'Sent';
            message.providerMessageId = result.providerEventId;
            await this.messageRepo.saveMessages([message]);

            await this.eventService.logEvent({
                type: 'message_sent',
                prospectId: action.prospectId,
                actionId: action.id,
                messageId: action.messageId,
                actor: 'system',
                outcome: 'Message sent successfully',
                metadata: {
                    providerEventId: result.providerEventId,
                    provider: 'LinkedIn',
                    sentAt: result.executedAt
                }
            });
        } else {
            action.status = 'Failed';
            action.blockReason = result.failureReason || 'Provider rejected request';
            action.updatedAt = new Date().toISOString();
            await this.actionRepo.saveActions([action]);

            await this.eventService.logEvent({
                type: 'message_execution_failed',
                prospectId: action.prospectId,
                actionId: action.id,
                messageId: action.messageId,
                actor: 'system',
                outcome: 'Provider failure: ' + (result.failureReason || 'Unknown')
            });
        }
    } catch (e: any) {
        action.status = 'Unknown';
        action.blockReason = 'Network timeout / outcome unknown';
        action.updatedAt = new Date().toISOString();
        await this.actionRepo.saveActions([action]);

        await this.eventService.logEvent({
            type: 'message_execution_unknown',
            prospectId: action.prospectId,
            actionId: action.id,
            messageId: action.messageId,
            actor: 'system',
            outcome: 'Execution outcome unknown (e.g. timeout) - requires manual reconciliation.'
        });
    }
  }
}
