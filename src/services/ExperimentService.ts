import { Experiment, ExperimentAssignment, SnippetPurpose } from '@/data/mock';
import { ExperimentRepository } from '@/repositories/ExperimentRepository';
import { EventService } from './EventService';
import { ProspectRepository } from '@/repositories/ProspectRepository';
import { MessageRepository } from '@/repositories/MessageRepository';
import { InboxRepository } from '@/repositories/InboxRepository';
import { HandoffRepository } from '@/repositories/HandoffRepository';
import { ActionRepository } from '@/repositories/ActionRepository';

export class ExperimentService {
  constructor(
    private expRepo: ExperimentRepository,
    private eventService: EventService,
    private prospectRepo: ProspectRepository,
    private messageRepo: MessageRepository,
    private inboxRepo: InboxRepository,
    private handoffRepo: HandoffRepository,
    private actionRepo: ActionRepository
  ) {}

  async getExperiments(): Promise<Experiment[]> {
    return this.expRepo.getExperiments();
  }

  async getAssignments(): Promise<ExperimentAssignment[]> {
    return this.expRepo.getAssignments();
  }

  async saveExperiment(exp: Experiment): Promise<void> {
    const exps = await this.getExperiments();
    const idx = exps.findIndex(e => e.id === exp.id);
    
    if (idx >= 0) {
      const old = exps[idx];
      exps[idx] = exp;
      if (old.status !== exp.status) {
        let eventType: any = null;
        if (exp.status === 'running') eventType = 'experiment_started';
        else if (exp.status === 'paused') eventType = 'experiment_paused';
        else if (exp.status === 'completed') eventType = 'experiment_completed';
        else if (exp.status === 'archived') eventType = 'experiment_archived';

        if (eventType) {
          await this.eventService.logEvent({
            type: eventType,
            actor: 'operator',
            outcome: `Experiment ${exp.id} changed to ${exp.status}`
          });
        }
      }
    } else {
      exps.push(exp);
      await this.eventService.logEvent({
        type: 'experiment_created',
        actor: 'operator',
        outcome: `Experiment ${exp.id} created`
      });
    }

    await this.expRepo.saveExperiments(exps);
  }

  async assignProspect(experimentId: string, prospectId: string): Promise<ExperimentAssignment> {
    const assignments = await this.getAssignments();
    
    // Idempotency check
    const existing = assignments.find(a => a.experimentId === experimentId && a.prospectId === prospectId);
    if (existing) return existing;

    const exps = await this.getExperiments();
    const exp = exps.find(e => e.id === experimentId);
    if (!exp) throw new Error('Experiment not found');

    if (exp.status !== 'running') {
      throw new Error('Experiment is not running');
    }

    const prospects = await this.prospectRepo.getProspects();
    const prospect = prospects.find(p => p.id === prospectId);
    if (!prospect) throw new Error('Prospect not found');

    // Conflict resolution: is prospect already in a running experiment of the same purpose?
    if (exp.targetPurpose) {
      const activeAssignments = assignments.filter(a => a.prospectId === prospectId);
      for (const aa of activeAssignments) {
        const otherExp = exps.find(e => e.id === aa.experimentId);
        if (otherExp && otherExp.status === 'running' && otherExp.id !== exp.id && otherExp.targetPurpose === exp.targetPurpose) {
          throw new Error('Not eligible — already assigned to an active experiment for this message step.');
        }
      }
    }

    // Eligibility check
    if (exp.segmentId && prospect.icpSegmentId !== exp.segmentId) {
      throw new Error('Prospect not in target segment');
    }

    // Deterministic Assignment using hash (prospectId + experimentId)
    // Sort variants by ID to ensure stable indexing
    const sortedVariants = [...exp.variants].sort((a, b) => a.id.localeCompare(b.id));
    
    let hash = 0;
    const hashStr = `${experimentId}:${prospectId}`;
    for (let i = 0; i < hashStr.length; i++) {
      hash = ((hash << 5) - hash) + hashStr.charCodeAt(i);
      hash |= 0;
    }

    const index = Math.abs(hash) % sortedVariants.length;
    const selectedVariant = sortedVariants[index];

    const assignment: ExperimentAssignment = {
      id: crypto.randomUUID(),
      experimentId: exp.id,
      prospectId: prospect.id,
      variantId: selectedVariant.id,
      assignedAt: new Date().toISOString(),
      assignmentVersion: exp.assignmentVersion,
      status: 'assigned'
    };

    assignments.push(assignment);
    await this.expRepo.saveAssignments(assignments);

    await this.eventService.logEvent({
      type: 'experiment_assignment_created',
      prospectId: prospect.id,
      actor: 'system',
      outcome: `Assigned to variant ${selectedVariant.id} of experiment ${exp.id}`
    });

    return assignment;
  }

  async getExperimentSnippetForPurpose(prospectId: string, purpose: SnippetPurpose): Promise<string[] | null> {
    const assignments = await this.getAssignments();
    const exps = await this.getExperiments();

    for (const a of assignments) {
      if (a.prospectId === prospectId && a.status === 'assigned') {
        const exp = exps.find(e => e.id === a.experimentId);
        if (exp && exp.status === 'running' && exp.type === 'snippet' && exp.targetPurpose === purpose) {
          const variant = exp.variants.find(v => v.id === a.variantId);
          if (variant && variant.status === 'approved') {
            return variant.snippetIds;
          }
        }
      }
    }

    const eligibleExps = exps.filter(e => e.status === 'running' && e.type === 'snippet' && e.targetPurpose === purpose);
    if (eligibleExps.length > 0) {
      const expToAssign = eligibleExps[0];
      try {
        const assignment = await this.assignProspect(expToAssign.id, prospectId);
        if (assignment && assignment.status === 'assigned') {
          const variant = expToAssign.variants.find(v => v.id === assignment.variantId);
          if (variant && variant.status === 'approved') {
            return variant.snippetIds;
          }
        }
      } catch (e) {
        return null;
      }
    }
    return null;
  }

  async hydrateExperimentPerformance(exp: Experiment): Promise<any> {
    const assignments = await this.getAssignments();
    const expAssignments = assignments.filter(a => a.experimentId === exp.id);
    const messages = await this.messageRepo.getMessages();
    const actions = await this.actionRepo.getActions();
    const replies = await this.inboxRepo.getReplies();
    const handoffs = await this.handoffRepo.getOutcomes();

    const variantsWithPerf = exp.variants.map(v => {
      const vAssigns = expAssignments.filter(a => a.variantId === v.id);
      const prospectIds = new Set(vAssigns.map(a => a.prospectId));
      
      const vMsgs = messages.filter(m => prospectIds.has(m.prospectId));
      const generated = vMsgs.length;
      const approved = vMsgs.filter(m => m.status === 'Approved' || m.status === 'Sent').length;
      
      const vActions = actions.filter(a => prospectIds.has(a.prospectId) && a.type === 'LinkedIn_Message');
      const executed = vActions.filter(a => a.status === 'Completed').length;
      // In a real system, 'accepted' implies a LinkedIn connection accepted
      const accepted = executed > 0 ? Math.floor(executed * 0.4) : 0; 
      
      const vReplies = replies.filter(r => prospectIds.has(r.prospectId));
      const totalReplies = vReplies.length;
      const positiveReplies = vReplies.filter(r => r.classification === 'positive').length;
      
      const vBooked = handoffs.filter(h => prospectIds.has(h.prospectId)).length;

      return {
        ...v,
        performance: {
          assigned: vAssigns.length,
          generated,
          approved,
          executed,
          accepted,
          replies: totalReplies,
          positiveReplies,
          callsBooked: vBooked
        }
      };
    });

    return { ...exp, variants: variantsWithPerf };
  }
}
