import { GeneratedMessage, Snippet, Prospect, PersonalizationToken, QAStatus } from '@/data/mock';
import { MessageRepository } from '@/repositories/MessageRepository';
import { BrandProfileService } from './BrandProfileService';
import { ProspectRepository } from '@/repositories/ProspectRepository';
import { EventService } from './EventService';
import { SnippetService } from './SnippetService';
import { ExperimentService } from './ExperimentService';
import { SnippetPurpose } from '@/data/mock';

export class ComposerService {
  constructor(
    private messageRepo: MessageRepository,
    private prospectRepo: ProspectRepository,
    private brandService: BrandProfileService,
    private eventService?: EventService,
    private snippetService?: SnippetService,
    private experimentService?: ExperimentService
  ) {}

  private parseTemplateWithTracking(template: string, data: Record<string, any>, evidenceMap: Record<string, string>): { content: string, tokens: PersonalizationToken[] } {
    const tokens: PersonalizationToken[] = [];
    
    const content = template.replace(/\{\{([^}]+)\}\}/g, (_, path) => {
      const keys = path.trim().split('.');
      let current = data;
      for (const key of keys) {
        if (current === undefined || current === null) return '{{' + path + '}}';
        current = current[key];
      }
      
      const resolved = current !== undefined ? String(current) : '{{' + path + '}}';
      if (resolved !== '{{' + path + '}}') {
         if (!tokens.find(t => t.token === path)) {
            tokens.push({
                token: path,
                resolvedValue: resolved,
                source: 'Handshake Graph',
                confidence: 'high',
                evidence: evidenceMap[path] || 'Structured profile data'
            });
         }
      }
      return resolved;
    });

    return { content, tokens };
  }

  private performQA(content: string): { status: QAStatus, reason?: string } {
    const bannedFabrications = [
       "saw your recent post",
       "noticed you're hiring",
       "clinic is growing rapidly",
       "struggling with admin work",
       "recently opened a new location"
    ];
    
    const lowerContent = content.toLowerCase();
    for (const phrase of bannedFabrications) {
       if (lowerContent.includes(phrase)) {
           return { status: 'failed', reason: 'Fabricated unsupported claim detected: "' + phrase + '"' };
       }
    }
    
    return { status: 'passed' };
  }

  private checkDeliveryReadiness(prospect: Prospect): void {
    if (prospect.status !== 'Approved') throw new Error('Not ready: Organization not approved.');
    if (!prospect.selectedDecisionMaker) throw new Error('Not ready: Decision maker not selected.');
    if (!prospect.selectedContact) throw new Error('Not ready: Contact not selected.');
    if (prospect.selectedContact.verificationStatus === 'invalid' || prospect.selectedContact.verificationStatus === 'unavailable') {
        throw new Error('Not ready: Contact verification is invalid.');
    }
  }

  async generateMessage(prospectId: string): Promise<GeneratedMessage> {
    const messages = await this.messageRepo.getMessages();
    const existing = messages.find(m => m.prospectId === prospectId && (m.status === 'Pending_QA' || m.status === 'Approved'));
    if (existing) {
      return existing; 
    }

    const prospects = await this.prospectRepo.getProspects();
    const prospect = prospects.find(p => p.id === prospectId);
    
    if (!prospect) throw new Error('Prospect not found');
    
    this.checkDeliveryReadiness(prospect);

    const brand = await this.brandService.getDraft();
    if (!brand || !brand.outcomes) throw new Error('BrandProfile is required to generate messages');

    await new Promise(resolve => setTimeout(resolve, 800));

    let snippets: Snippet[] = [];
    if (this.snippetService) {
      const allSnippets = await this.snippetService.getAllSnippets();
      snippets = allSnippets.filter(s => s.status === 'approved');
    }

    const scoreSnippet = (snippet: Snippet) => {
      let score = 0;
      const ctx = snippet.contexts || {};
      const { industry } = prospect.enrichmentData || {};
      const role = prospect.selectedDecisionMaker?.title || prospect.title;

      const hasIndustryCtx = ctx.industries && ctx.industries.length > 0;
      const hasRoleCtx = ctx.roleFamilies && ctx.roleFamilies.length > 0;
      
      let matchesIndustry = false;
      let matchesRole = false;

      if (hasIndustryCtx && industry?.value && ctx.industries?.includes(industry.value as string)) {
        matchesIndustry = true;
      }
      if (hasRoleCtx && role && ctx.roleFamilies?.some(r => role.toLowerCase().includes(r.toLowerCase()))) {
        matchesRole = true;
      }

      if (matchesIndustry && matchesRole) score += 30;
      else if (matchesIndustry && !hasRoleCtx) score += 20;
      else if (matchesRole && !hasIndustryCtx) score += 10;
      else if (!hasIndustryCtx && !hasRoleCtx) score += 1;
      else return -1;

      return score;
    };

    const selectBest = async (purpose: SnippetPurpose) => {
      if (this.experimentService) {
        const expSnippetIds = await this.experimentService.getExperimentSnippetForPurpose(prospect.id, purpose);
        if (expSnippetIds && expSnippetIds.length > 0) {
          const expSnippet = snippets.find(s => expSnippetIds.includes(s.id) && s.status === 'approved');
          if (expSnippet) return expSnippet;
        }
      }

      const candidates = snippets.filter(s => s.purpose === purpose);
      if (candidates.length === 0) return null;
      
      const scored = candidates.map(s => ({ snippet: s, score: scoreSnippet(s) })).filter(s => s.score > 0);
      if (scored.length === 0) return null;

      const maxScore = Math.max(...scored.map(s => s.score));
      const topCandidates = scored.filter(s => s.score === maxScore).map(s => s.snippet);

      if (topCandidates.length === 1) return topCandidates[0];
      topCandidates.sort((a, b) => a.id.localeCompare(b.id));

      let hash = 0;
      for (let i = 0; i < prospect.id.length; i++) {
        hash = ((hash << 5) - hash) + prospect.id.charCodeAt(i);
        hash |= 0;
      }
      
      const index = Math.abs(hash) % topCandidates.length;
      return topCandidates[index];
    };
    
    const openerSnippet = await selectBest('opener');
    const valuePropSnippet = await selectBest('relevance');
    const ctaSnippet = await selectBest('soft_ask');

    if (!openerSnippet || !valuePropSnippet || !ctaSnippet) {
      throw new Error("Needs Review - No approved snippet matches this prospect's context.");
    }

    const usedSnippetIds = [openerSnippet.id, valuePropSnippet.id, ctaSnippet.id];
    const rawTemplate = openerSnippet.text + '\n\n' + valuePropSnippet.text + '\n\n' + ctaSnippet.text;

    const person = prospect.selectedDecisionMaker;
    const templateData = {
      prospect: {
        firstName: person ? person.firstName : prospect.name.split(' ')[0],
        lastName: person ? person.lastName : prospect.name.split(' ').slice(1).join(' '),
        company: prospect.company,
        title: person ? person.title : prospect.title
      },
      brand: brand
    };
    
    const evidenceMap: Record<string, string> = {
        'prospect.firstName': person?.evidence?.excerpt || 'Decision maker extracted profile',
        'prospect.lastName': person?.evidence?.excerpt || 'Decision maker extracted profile',
        'prospect.company': prospect.provenance?.provider ? 'Sourced via ' + prospect.provenance.provider : 'Company profile',
        'prospect.title': person?.evidence?.excerpt || 'Decision maker extracted profile'
    };

    const { content, tokens } = this.parseTemplateWithTracking(rawTemplate, templateData, evidenceMap);

    if (content.includes('{{') && content.includes('}}')) {
      throw new Error("Needs Review - Required context values missing for generated message.");
    }
    
    const qa = this.performQA(content);
    if (qa.status === 'failed') {
        throw new Error('Not ready: Message QA failed. ' + qa.reason);
    }

    const message: GeneratedMessage = {
      id: crypto.randomUUID(),
      prospectId: prospect.id,
      personId: person?.id,
      contactId: prospect.selectedContact?.id,
      deliveryRoute: prospect.selectedContact?.type as any || 'unavailable',
      snippetIds: usedSnippetIds,
      content,
      status: 'Pending_QA',
      qaStatus: 'passed',
      personalizationTokens: tokens,
      generatedAt: new Date().toISOString()
    };

    await this.messageRepo.saveMessages([message]);

    if (this.eventService) {
      await this.eventService.logEvent({
        type: 'message_generated',
        prospectId: prospect.id,
        messageId: message.id,
        actor: 'system',
        outcome: 'Generated message passing QA'
      });
      await this.eventService.logEvent({
        type: 'message_qa_passed',
        prospectId: prospect.id,
        messageId: message.id,
        actor: 'system',
        outcome: 'Message passed automated compliance checks'
      });
    }

    return message;
  }

  async batchGenerate(prospectIds: string[], onProgress: (completed: number, total: number) => void): Promise<void> {
    const total = prospectIds.length;
    let completed = 0;
    
    for (const id of prospectIds) {
      try {
        await this.generateMessage(id);
      } catch (e) {
        console.error('Failed to generate for ' + id + ':', e);
      }
      completed++;
      onProgress(completed, total);
    }
  }

  async draftReply(prospectId: string, intent: string): Promise<string> {
    const prospects = await this.prospectRepo.getProspects();
    const prospect = prospects.find(p => p.id === prospectId);
    if (!prospect) return '';

    const brand = await this.brandService.getDraft();
    const person = prospect.selectedDecisionMaker;

    const templateData = {
      prospect: {
        firstName: person ? person.firstName : prospect.name.split(' ')[0],
        lastName: person ? person.lastName : prospect.name.split(' ').slice(1).join(' '),
        company: prospect.company,
        title: person ? person.title : prospect.title
      },
      brand: brand
    };

    let template = '';
    if (intent === 'positive') {
      template = "Awesome, let's chat. Does {{time}} work for you?";
    } else if (intent === 'defer') {
      template = "No problem, I'll check back in later.";
    } else {
      return '';
    }

    const { content } = this.parseTemplateWithTracking(template, templateData, {});
    return content;
  }

  async setQaStatus(messageId: string, status: 'Approved' | 'Rejected'): Promise<void> {
    const messages = await this.messageRepo.getMessages();
    const msg = messages.find(m => m.id === messageId);
    if (!msg) return;
    
    msg.status = status;
    msg.reviewedAt = new Date().toISOString();
    
    await this.messageRepo.saveMessages([msg]);

    if (this.eventService) {
      await this.eventService.logEvent({
        type: status === 'Approved' ? 'message_approved' : 'message_rejected',
        prospectId: msg.prospectId,
        messageId: msg.id,
        actor: 'operator',
        outcome: 'Message ' + status
      });
    }
  }
}
