import { Snippet, SnippetPurpose } from '@/data/mock';
import { SnippetRepository } from '@/repositories/SnippetRepository';
import { MessageRepository } from '@/repositories/MessageRepository';
import { InboxRepository } from '@/repositories/InboxRepository';
import { HandoffRepository } from '@/repositories/HandoffRepository';
import { EventService } from './EventService';

export class SnippetService {
  constructor(
    private snippetRepo: SnippetRepository,
    private messageRepo: MessageRepository,
    private inboxRepo: InboxRepository,
    private handoffRepo: HandoffRepository,
    private eventService?: EventService
  ) {}

  async seedDefaultSnippets(): Promise<void> {
    const existing = await this.snippetRepo.getSnippets();
    if (existing.length > 0) return;

    const now = new Date().toISOString();
    const defaults: Snippet[] = [
      {
        id: crypto.randomUUID(),
        name: 'Default Opener',
        purpose: 'opener',
        text: 'Hi {{prospect.firstName}},\n\nNoticed your work at {{prospect.company}}.',
        status: 'approved',
        contexts: {},
        version: 1,
        createdAt: now,
        updatedAt: now
      },
      {
        id: crypto.randomUUID(),
        name: 'Software Industry Opener',
        purpose: 'opener',
        text: 'Hi {{prospect.firstName}},\n\nSince {{prospect.company}} is building software, I thought this might be relevant.',
        status: 'approved',
        contexts: { industries: ['Computer Software', 'Information Technology'] },
        version: 1,
        createdAt: now,
        updatedAt: now
      },
      {
        id: crypto.randomUUID(),
        name: 'Value Prop',
        purpose: 'relevance',
        text: 'We help teams like yours achieve {{brand.outcomes.primary}}.',
        status: 'approved',
        contexts: {},
        version: 1,
        createdAt: now,
        updatedAt: now
      },
      {
        id: crypto.randomUUID(),
        name: 'Soft Ask',
        purpose: 'soft_ask',
        text: 'Are you open to a quick chat about {{brand.call.name}}?',
        status: 'approved',
        contexts: {},
        version: 1,
        createdAt: now,
        updatedAt: now
      }
    ];

    await this.snippetRepo.saveSnippets(defaults);
  }

  async getAllSnippets(): Promise<Snippet[]> {
    const snippets = await this.snippetRepo.getSnippets();
    return Promise.all(snippets.map(s => this.hydratePerformance(s)));
  }

  async getSnippetsByPurpose(purpose: SnippetPurpose): Promise<Snippet[]> {
    const snippets = await this.snippetRepo.getSnippets();
    const filtered = snippets.filter(s => s.purpose === purpose && s.status === 'approved');
    return filtered; // We don't hydrate performance here for speed during generation
  }

  async saveSnippet(snippet: Snippet): Promise<void> {
    if (snippet.status === 'approved') {
      const allowedTokens = [
        'prospect.firstName', 'prospect.lastName', 'prospect.company', 'prospect.title',
        'brand.company.name', 'brand.offer.name', 'brand.outcomes.primary', 'brand.call.name'
      ];
      
      const matches = snippet.text.match(/\{\{([^}]+)\}\}/g);
      if (matches) {
        for (const match of matches) {
          const token = match.replace(/[{}]/g, '').trim();
          if (!allowedTokens.includes(token)) {
            throw new Error(`QA FAILED: Invalid token '{{${token}}}' found. Approval blocked.`);
          }
        }
      }
    }

    const snippets = await this.snippetRepo.getSnippets();
    const index = snippets.findIndex(s => s.id === snippet.id);
    
    snippet.updatedAt = new Date().toISOString();
    
    if (index >= 0) {
      const existing = snippets[index];
      
      // If the snippet was already approved/retired, we create a new version
      if (existing.status !== 'draft') {
        // Retire the old version
        existing.status = 'retired';
        
        if (this.eventService && snippet.status === 'retired') {
          await this.eventService.logEvent({ type: 'snippet_retired', actor: 'operator', outcome: `Snippet ${snippet.id} retired` });
        }
        
        // Create a new snippet for the edit (if it's not just a retirement operation)
        if (snippet.status !== 'retired') {
          const newSnippet = {
            ...snippet,
            id: crypto.randomUUID(), // new identity
            version: existing.version + 1,
            parentId: existing.parentId || existing.id,
            createdAt: snippet.updatedAt // new createdAt
          };
          snippets.push(newSnippet);
          if (this.eventService) {
            await this.eventService.logEvent({ type: 'snippet_version_created', actor: 'operator', outcome: `Snippet version ${newSnippet.version} created for ${newSnippet.parentId}` });
          }
        }
      } else {
        // If it was still a draft, we can just update it in place
        const oldStatus = existing.status;
        snippets[index] = snippet;
        
        if (this.eventService && oldStatus === 'draft' && snippet.status === 'approved') {
          await this.eventService.logEvent({ type: 'snippet_approved', actor: 'operator', outcome: `Snippet ${snippet.id} approved` });
        }
      }
    } else {
      snippets.push(snippet);
      if (this.eventService) {
        await this.eventService.logEvent({ type: 'snippet_created', actor: 'operator', outcome: `Snippet ${snippet.id} created` });
      }
    }
    
    await this.snippetRepo.saveSnippets(snippets);
  }

  private async hydratePerformance(snippet: Snippet): Promise<Snippet> {
    const messages = await this.messageRepo.getMessages();
    const replies = await this.inboxRepo.getReplies();
    const handoffs = await this.handoffRepo.getOutcomes();

    // Find all messages that used this snippet
    const uses = messages.filter(m => m.snippetIds?.includes(snippet.id) && (m.status === 'Sent' || m.status === 'Approved'));
    const prospectIds = new Set(uses.map(m => m.prospectId));

    const relevantReplies = replies.filter(r => prospectIds.has(r.prospectId));
    const positiveReplies = relevantReplies.filter(r => r.classification === 'positive');
    
    // For calls booked, we can check if handoff outcomes exist for this prospect, 
    // or just look for matching prospectIds in the handoff array (which implies a call occurred).
    const booked = handoffs.filter(h => prospectIds.has(h.prospectId));

    const usesCount = uses.length;
    let significance: 'Insufficient data' | 'Early sample' | 'Statistically significant' = 'Insufficient data';
    if (usesCount > 0 && usesCount < 40) significance = 'Early sample';
    if (usesCount >= 40) significance = 'Statistically significant';

    snippet.performance = {
      uses: usesCount,
      replies: relevantReplies.length,
      positiveReplies: positiveReplies.length,
      callsBooked: booked.length,
      significance
    };

    return snippet;
  }
}
