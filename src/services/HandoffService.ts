import { CallOutcome, CallOutcomeStatus } from '@/data/mock';
import { HandoffRepository } from '@/repositories/HandoffRepository';
import { ProspectRepository } from '@/repositories/ProspectRepository';
import { EventService } from './EventService';

export class HandoffService {
  constructor(
    private handoffRepo: HandoffRepository,
    private prospectRepo: ProspectRepository,
    private eventService?: EventService
  ) {}

  async markCallBooked(prospectId: string): Promise<void> {
    const prospects = await this.prospectRepo.getProspects();
    const prospect = prospects.find(p => p.id === prospectId);
    if (!prospect) throw new Error('Prospect not found');

    const previousState = prospect.status;
    prospect.status = 'Meeting_Booked';
    await this.prospectRepo.saveProspects(prospects);

    if (this.eventService) {
      await this.eventService.logEvent({
        type: 'call_booked',
        prospectId,
        actor: 'operator',
        previousState,
        nextState: 'Meeting_Booked',
        outcome: 'Call booked by operator'
      });
    }
  }

  async recordCallOutcome(prospectId: string, outcome: CallOutcomeStatus, notes?: string): Promise<void> {
    const prospects = await this.prospectRepo.getProspects();
    const prospect = prospects.find(p => p.id === prospectId);
    if (!prospect) throw new Error('Prospect not found');

    const previousState = prospect.status;
    prospect.status = 'Meeting_Completed';
    await this.prospectRepo.saveProspects(prospects);

    const outcomes = await this.handoffRepo.getOutcomes();
    outcomes.push({
      id: crypto.randomUUID(),
      prospectId,
      outcome,
      notes,
      occurredAt: new Date().toISOString()
    });
    await this.handoffRepo.saveOutcomes(outcomes);

    if (this.eventService) {
      await this.eventService.logEvent({
        type: 'call_completed',
        prospectId,
        actor: 'operator',
        previousState,
        nextState: 'Meeting_Completed',
        outcome: `Outcome recorded: ${outcome}`,
        metadata: { notes }
      });
    }
  }

  async getOutcomes(): Promise<CallOutcome[]> {
    return await this.handoffRepo.getOutcomes();
  }
}
