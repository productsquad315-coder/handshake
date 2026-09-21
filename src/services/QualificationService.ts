import { Prospect, ProspectQualification, QualificationReason, } from '@/data/mock';
import { ProspectRepository } from '@/repositories/ProspectRepository';
import { ICPSegmentService } from './ICPSegmentService';
import { EventService } from './EventService';

export class QualificationService {
  constructor(
    private repo: ProspectRepository,
    private icpService: ICPSegmentService,
    private eventService?: EventService
  ) {}

  private normalizeLocation(loc: string): string {
    return loc.toLowerCase().replace(/[.,]/g, '').trim();
  }

  async qualifyProspect(prospectId: string): Promise<Prospect> {
    const prospects = await this.repo.getProspects();
    const prospect = prospects.find(p => p.id === prospectId);
    
    if (!prospect) throw new Error('Prospect not found');
    if (!prospect.enrichmentData) throw new Error('Prospect must be enriched before qualification');

    const segments = await this.icpService.getAllSegments();
    const segment = segments.find(s => s.id === prospect.icpSegmentId);

    if (!segment) throw new Error('ICP Segment not found for prospect');

    const reasons: QualificationReason[] = [];
    let isDisqualified = false;
    let score = 0;

    // 1. Evaluate Brand Disqualifiers (Deterministic)
    // We check if company name implies agency/service provider as a proxy for brand disqualifier
    const companyLower = prospect.company.toLowerCase();
    if (companyLower.includes('agency') || companyLower.includes('consulting') || companyLower.includes('services')) {
      reasons.push({
        id: crypto.randomUUID(),
        description: 'Matches brand disqualifier: Agency or Service Provider',
        type: 'disqualifier',
        passed: false
      });
      isDisqualified = true;
    }

    // 2. Evaluate Geography (Deterministic Hard Filter)
    if (segment.geography) {
      const geo = segment.geography;
      if (geo.countries.length > 0 || geo.regions.length > 0 || geo.cities.length > 0) {
        if (prospect.location) {
          const locNorm = this.normalizeLocation(prospect.location);
          
          const matchTarget = (targetList: string[]) => {
            return targetList.some(target => locNorm.includes(this.normalizeLocation(target)));
          };

          const matched = matchTarget(geo.countries) || matchTarget(geo.regions) || matchTarget(geo.cities);

          if (geo.mode === 'include') {
            if (matched) {
              reasons.push({ id: crypto.randomUUID(), description: `Geography match: ${prospect.location} (Included)`, type: 'hard_filter', passed: true });
            } else {
              reasons.push({ id: crypto.randomUUID(), description: `Geography fail: ${prospect.location} not in included locations`, type: 'hard_filter', passed: false });
              isDisqualified = true;
            }
          } else if (geo.mode === 'exclude') {
            if (matched) {
              reasons.push({ id: crypto.randomUUID(), description: `Geography fail: ${prospect.location} is explicitly excluded`, type: 'hard_filter', passed: false });
              isDisqualified = true;
            } else {
              reasons.push({ id: crypto.randomUUID(), description: `Geography match: ${prospect.location} (Not excluded)`, type: 'hard_filter', passed: true });
            }
          }
        } else {
          // Unknown location
          reasons.push({
            id: crypto.randomUUID(),
            description: 'Geography UNKNOWN/NOT VERIFIED: Requires manual review.',
            type: 'hard_filter',
            passed: true // Handshake policy: Don't auto-fail on unknown, let review handle it.
          });
        }
      }
    }

    // 3. Evaluate Hard Filters (Deterministic)
    for (const filter of segment.hardFilters) {
      // In a real app we'd map filter.field to prospect.enrichmentData dynamically.
      // For deterministic mock evaluation, we check if enrichment text contains the value.
      let passed = false;
      let evidence = 'UNKNOWN / NOT VERIFIED';
      
      const enrichText = JSON.stringify(prospect.enrichmentData).toLowerCase();
      const valLower = String(filter.value).toLowerCase();

      if (filter.field && valLower) {
         if (filter.condition === 'includes' && enrichText.includes(valLower)) {
           passed = true;
           evidence = `Verified in enrichment data matching '${valLower}'`;
         } else if (filter.condition === 'excludes' && !enrichText.includes(valLower)) {
           passed = true;
           evidence = `Verified absence of '${valLower}' in enrichment data`;
         } else if (filter.condition === 'equals' && enrichText.includes(`"${valLower}"`)) {
           passed = true;
           evidence = `Verified exact match for '${valLower}' in enrichment data`;
         }
      } else {
         passed = true; // empty filters pass
         evidence = 'Filter empty';
      }
      
      if (!passed) {
        isDisqualified = true;
      }

      reasons.push({
        id: crypto.randomUUID(),
        description: `Hard filter: ${filter.field} ${filter.condition} ${filter.value} — Evidence: ${evidence}`,
        type: 'hard_filter',
        passed
      });
    }

    
    // 4. Evaluate Person (Decision Maker) Fit
    if (prospect.selectedDecisionMaker) {
      const role = prospect.selectedDecisionMaker.roleCategory;
      if (role === 'founder_owner') {
        score += 30;
        reasons.push({ id: crypto.randomUUID(), description: 'Decision Maker Fit: Founder/Owner verified', type: 'soft_signal', passed: true, pointsAdded: 30 });
      } else if (role === 'practice_manager' || role === 'executive') {
        score += 20;
        reasons.push({ id: crypto.randomUUID(), description: 'Decision Maker Fit: Senior Leadership verified', type: 'soft_signal', passed: true, pointsAdded: 20 });
      } else if (role === 'operations' || role === 'clinical_leadership') {
        score += 10;
        reasons.push({ id: crypto.randomUUID(), description: 'Decision Maker Fit: Relevant Management verified', type: 'soft_signal', passed: true, pointsAdded: 10 });
      } else {
        reasons.push({ id: crypto.randomUUID(), description: 'Decision Maker Fit: Other/Unknown role', type: 'soft_signal', passed: true, pointsAdded: 0 });
      }
    } else {
      reasons.push({ id: crypto.randomUUID(), description: 'Decision Maker NOT DISCOVERED: Requires manual entry or review.', type: 'soft_signal', passed: true, pointsAdded: 0 });
    }

    // 5. Evaluate Soft Signals (Deterministic)
    if (!isDisqualified) {
      const enrichText = JSON.stringify(prospect.enrichmentData).toLowerCase();
      
      for (const signal of segment.scoringRubric) {
        let hasSignal = false;
        
        // Extract a key keyword from the signal description to verify deterministically
        const keywords = signal.description.toLowerCase().split(' ').filter(w => w.length > 4);
        const matchWord = keywords.find(w => enrichText.includes(w));
        
        if (matchWord) {
          hasSignal = true;
        }

        if (hasSignal) {
          let points = 0;
          if (signal.weight === 'low') points = 10;
          if (signal.weight === 'medium') points = 20;
          if (signal.weight === 'high') points = 35;

          score += points;

          reasons.push({
            id: crypto.randomUUID(),
            description: `Soft signal: ${signal.description} — Evidence: Found keyword '${matchWord}' in profile`,
            type: 'soft_signal',
            passed: true,
            pointsAdded: points
          });
        } else {
           reasons.push({
            id: crypto.randomUUID(),
            description: `Soft signal: ${signal.description} — Evidence: UNKNOWN / NOT VERIFIED`,
            type: 'soft_signal',
            passed: false,
            pointsAdded: 0
          });
        }
      }
    }

    // Cap score at 100
    score = Math.min(100, score);

    const now = new Date().toISOString();
    const qualificationData: ProspectQualification = {
      score,
      isDisqualified,
      reasons,
      evaluatedAt: now
    };

    prospect.qualificationData = qualificationData;
    prospect.fitScore = score;
    prospect.status = isDisqualified ? 'Rejected' : 'Review';

    await this.repo.saveProspects([prospect]);

    if (this.eventService) {
      await this.eventService.logEvent({
        type: 'prospect_qualified',
        prospectId: prospect.id,
        actor: 'system',
        previousState: 'Enriched',
        nextState: prospect.status,
        outcome: isDisqualified ? 'Disqualified' : 'Qualified',
        metadata: { score }
      });
    }

    return prospect;
  }

  async runBatchQualification(prospectIds: string[], onProgress: (completed: number, total: number) => void): Promise<void> {
    const total = prospectIds.length;
    let completed = 0;
    
    for (const id of prospectIds) {
      await this.qualifyProspect(id);
      completed++;
      onProgress(completed, total);
    }
  }

  async setManualStatus(prospectId: string, status: 'Approved' | 'Rejected'): Promise<void> {
    const prospects = await this.repo.getProspects();
    const prospect = prospects.find(p => p.id === prospectId);
    if (!prospect) return;
    
    const previousState = prospect.status;
    prospect.status = status;
    await this.repo.saveProspects([prospect]);

    if (this.eventService) {
      await this.eventService.logEvent({
        type: status === 'Approved' ? 'prospect_approved' : 'prospect_rejected',
        prospectId: prospect.id,
        actor: 'operator',
        previousState,
        nextState: status
      });
    }
  }
}
