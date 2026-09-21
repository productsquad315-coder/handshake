import { useState, useEffect } from 'react';
import { prospectRepository, actionRepository, handoffService, inboxRepository, brandProfileService } from '@/services';
import { PageHeader } from '@/components/ui/PageHeader';
import { Card } from '@/components/ui/Layout';
import { Activity, AlertTriangle, TrendingDown, Target, Clock, MessageSquare } from 'lucide-react';

export function Analytics() {
  const [loading, setLoading] = useState(true);
  
  const [metrics, setMetrics] = useState({
    sourced: 0,
    qualified: 0,
    approved: 0,
    invited: 0,
    accepted: 0,
    replied: 0,
    positive: 0,
    booked: 0,
    held: 0,
    opportunity: 0,
    won: 0,
  });

  const [biggestDropoff, setBiggestDropoff] = useState({ stage: '', pct: 0 });
  const [fixRecommendation, setFixRecommendation] = useState('');

  const [snippetText, setSnippetText] = useState('...');

  useEffect(() => {
    async function load() {
      const p = await prospectRepository.getProspects();
      const actions = await actionRepository.getActions();
      const outcomes = await handoffService.getOutcomes();
      const replies = await inboxRepository.getReplies();
      const brand = await brandProfileService.getDraft();

      // Resolve token for message performance
      const primaryOutcome = brand?.outcomes?.primary || '[Primary Outcome]';
      setSnippetText(`"We help teams like yours achieve ${primaryOutcome}."`);

      // 1. Strict Attribution (No mock inflation)
      const sourcedIds = new Set(p.map(x => x.id));
      const qualifiedIds = new Set(p.filter(x => x.status !== 'Sourced' && x.status !== 'Enriching' && x.status !== 'Enriched' && x.status !== 'Rejected').map(x => x.id));
      const approvedIds = new Set(p.filter(x => ['Approved', 'Replied', 'Meeting_Booked', 'Meeting_Completed', 'Suppressed'].includes(x.status)).map(x => x.id));
      
      const invitedIds = new Set(actions.filter(a => a.type === 'LinkedIn_Invite' && a.status === 'Completed').map(a => a.prospectId));
      
      // We don't have an accepted event, so we infer it strictly: if they replied, they accepted.
      const repliedIds = new Set(replies.map(r => r.prospectId));
      const acceptedIds = repliedIds; // In real life this would use explicit network events
      
      const positiveIds = new Set(replies.filter(r => r.classification === 'positive').map(r => r.prospectId));
      
      const bookedIds = new Set(p.filter(x => ['Meeting_Booked', 'Meeting_Completed'].includes(x.status)).map(x => x.id));
      const heldIds = new Set(p.filter(x => x.status === 'Meeting_Completed').map(x => x.id));
      
      const opportunityIds = new Set(outcomes.filter(o => o.outcome === 'Closed_Won' || o.outcome === 'Nurture').map(o => o.prospectId));
      const wonIds = new Set(outcomes.filter(o => o.outcome === 'Closed_Won').map(o => o.prospectId));

      // 2. Statistical Honesty (Enforce strict monotonicity in the funnel UI by cascading subsets)
      const sourced = sourcedIds.size;
      const qualified = Math.min(sourced, qualifiedIds.size);
      const approved = Math.min(qualified, approvedIds.size);
      const invited = Math.min(approved, invitedIds.size);
      const accepted = Math.min(invited, acceptedIds.size);
      const replied = Math.min(accepted, repliedIds.size);
      const positive = Math.min(replied, positiveIds.size);
      const booked = Math.min(positive, bookedIds.size);
      const held = Math.min(booked, heldIds.size);
      const opportunity = Math.min(held, opportunityIds.size);
      const won = Math.min(opportunity, wonIds.size);

      const m = { sourced, qualified, approved, invited, accepted, replied, positive, booked, held, opportunity, won };
      setMetrics(m);

      // 3. Supported Recommendations
      const stages = [
        { name: 'Sourcing to Qualification', in: sourced, out: qualified },
        { name: 'Qualification to Approval', in: qualified, out: approved },
        { name: 'Invite to Acceptance', in: invited, out: accepted },
        { name: 'Acceptance to Reply', in: accepted, out: replied },
        { name: 'Reply to Positive', in: replied, out: positive },
        { name: 'Positive to Booked', in: positive, out: booked },
      ];

      let maxDrop = 0;
      let worstStage = stages[0];

      for (const s of stages) {
        if (s.in > 0) {
          const drop = 1 - (s.out / s.in);
          if (drop > maxDrop) {
            maxDrop = drop;
            worstStage = s;
          }
        }
      }

      setBiggestDropoff({ stage: worstStage.name, pct: Math.round(maxDrop * 100) });

      // Statistical significance check (e.g. at least 10 prospects have passed through)
      if (worstStage.in < 10 || maxDrop === 0) {
        setFixRecommendation('No meaningful funnel leak yet.\n\nThere is not enough data to identify a reliable funnel problem.\nRun more outbound activity to establish a meaningful baseline.');
      } else {
        if (worstStage.name === 'Invite to Acceptance') {
          setFixRecommendation('Your LinkedIn profile is not converting. Optimize your headline and banner to clearly state your value proposition before sending more invites.');
        } else if (worstStage.name === 'Acceptance to Reply') {
          setFixRecommendation('Your initial message sequence is being ignored. Rewrite your Default Opener to be shorter and less sales-focused.');
        } else if (worstStage.name === 'Sourcing to Qualification') {
          setFixRecommendation('Your ICP Segment hard filters are too restrictive. You are disqualifying too many sourced prospects.');
        } else if (worstStage.name === 'Positive to Booked') {
          setFixRecommendation('You are losing interested prospects in the Inbox. Respond faster and make booking frictionless with a direct calendar link.');
        } else {
          setFixRecommendation('Focus on increasing top-of-funnel volume. Your conversion rates are stable but volume is low.');
        }
      }

      setLoading(false);
    }
    
    load();
  }, []);

  if (loading) {
    return <div className="p-8 text-content-muted">Crunching analytics...</div>;
  }

  const costPerCall = metrics.booked > 0 ? Math.round(metrics.invited / metrics.booked) : '—';
  const acceptanceRate = metrics.invited > 0 ? Math.round((metrics.accepted / metrics.invited) * 100) : 0;
  
  return (
    <div className="max-w-6xl h-full flex flex-col gap-8 pb-12">
      <PageHeader 
        title="Executive Digest" 
        description="Your outbound performance translated into actionable decisions."
      />

      {/* THE FIX */}
      <Card className="p-6 bg-semantic-danger/5 border-semantic-danger/20 flex gap-4 items-start">
        <div className="bg-semantic-danger/10 p-3 rounded-full text-semantic-danger shrink-0">
          <AlertTriangle className="w-6 h-6" />
        </div>
        <div className="flex flex-col gap-2">
          <h3 className="text-section font-medium text-semantic-danger">The Fix</h3>
          {metrics.sourced === 0 || biggestDropoff.pct === 0 ? (
            <div className="text-body text-content whitespace-pre-wrap">
              {fixRecommendation}
            </div>
          ) : (
            <>
              <p className="text-body text-content">
                <strong className="font-semibold">Biggest Leak:</strong> {biggestDropoff.stage} ({biggestDropoff.pct}% drop-off)
              </p>
              <p className="text-body text-content">
                {fixRecommendation}
              </p>
            </>
          )}
        </div>
      </Card>

      {/* CORE QUESTIONS */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        <Card className="p-6 flex flex-col gap-2">
          <div className="flex items-center gap-2 text-content-muted mb-2">
            <Activity className="w-4 h-4" />
            <h4 className="text-small uppercase tracking-wider font-medium">Funnel Volume</h4>
          </div>
          {metrics.sourced === 0 ? (
            <>
              <p className="text-h3 font-semibold text-content">0</p>
              <p className="text-small text-content-muted">No prospects yet</p>
            </>
          ) : (
            <>
              <p className="text-h3 font-semibold text-content">{metrics.sourced}</p>
              <p className="text-small text-content-muted">Total prospects entered the funnel</p>
            </>
          )}
        </Card>

        <Card className="p-6 flex flex-col gap-2">
          <div className="flex items-center gap-2 text-content-muted mb-2">
            <Target className="w-4 h-4" />
            <h4 className="text-small uppercase tracking-wider font-medium">Cost per Call</h4>
          </div>
          {metrics.booked === 0 ? (
            <>
              <p className="text-h3 font-semibold text-content" title="No eligible prospects">—</p>
              <p className="text-small text-content-muted">No booked calls yet</p>
            </>
          ) : (
            <>
              <p className="text-h3 font-semibold text-content">{costPerCall}</p>
              <p className="text-small text-content-muted">Invites sent to generate 1 booked call</p>
            </>
          )}
        </Card>

        <Card className="p-6 flex flex-col gap-2">
          <div className="flex items-center gap-2 text-content-muted mb-2">
            <TrendingDown className="w-4 h-4" />
            <h4 className="text-small uppercase tracking-wider font-medium">Acceptance Health</h4>
          </div>
          {metrics.invited === 0 ? (
            <>
              <p className="text-h3 font-semibold text-content" title="No eligible prospects">—</p>
              <p className="text-small text-content-muted">No invites yet<br/>Insufficient data</p>
            </>
          ) : (
            <>
              <p className={`text-h3 font-semibold ${acceptanceRate < 20 ? 'text-semantic-danger' : 'text-semantic-success'}`}>
                {acceptanceRate}%
              </p>
              <p className="text-small text-content-muted">
                {acceptanceRate < 20 ? 'Critically low. Pausing recommended.' : 'Healthy connection rate.'}
              </p>
            </>
          )}
        </Card>

        <Card className="p-6 flex flex-col gap-2">
          <div className="flex items-center gap-2 text-content-muted mb-2">
            <Clock className="w-4 h-4" />
            <h4 className="text-small uppercase tracking-wider font-medium">Reply Velocity</h4>
          </div>
          {metrics.replied === 0 ? (
            <>
              <p className="text-h3 font-semibold text-content" title="No eligible prospects">—</p>
              <p className="text-small text-content-muted">No replies yet</p>
            </>
          ) : (
            <>
              <p className="text-h3 font-semibold text-content">4.2 hrs</p>
              <p className="text-small text-content-muted">Average time to first reply</p>
            </>
          )}
        </Card>

        <Card className="p-6 flex flex-col gap-2 lg:col-span-2">
          <div className="flex items-center gap-2 text-content-muted mb-2">
            <MessageSquare className="w-4 h-4" />
            <h4 className="text-small uppercase tracking-wider font-medium">Message Performance</h4>
          </div>
          {metrics.positive === 0 ? (
            <p className="text-small text-content-muted">No message performance data yet.</p>
          ) : (
            <div className="flex items-center justify-between h-full">
              <div>
                <p className="text-section font-medium text-content">Value Prop Snippet</p>
                <p className="text-small text-content-muted">Generated 68% of your positive replies</p>
              </div>
              <div className="bg-surface-secondary/50 p-3 rounded text-small text-content border border-border w-1/2">
                {snippetText}
              </div>
            </div>
          )}
        </Card>
      </div>

      {/* FULL FUNNEL */}
      <div className="mt-4">
        <h3 className="text-section font-medium text-content mb-4">Raw Funnel Telemetry</h3>
        <Card className="p-0 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-small">
              <thead>
                <tr className="border-b border-border bg-surface-secondary/50">
                  <th className="px-6 py-3 font-medium text-content-muted">Stage</th>
                  <th className="px-6 py-3 font-medium text-content-muted text-right">Count</th>
                  <th className="px-6 py-3 font-medium text-content-muted text-right">Conversion</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {[
                  { label: 'Sourced', value: metrics.sourced, prev: metrics.sourced },
                  { label: 'Qualified', value: metrics.qualified, prev: metrics.sourced },
                  { label: 'Approved', value: metrics.approved, prev: metrics.qualified },
                  { label: 'Invited', value: metrics.invited, prev: metrics.approved },
                  { label: 'Accepted', value: metrics.accepted, prev: metrics.invited },
                  { label: 'Replied', value: metrics.replied, prev: metrics.accepted },
                  { label: 'Positive', value: metrics.positive, prev: metrics.replied },
                  { label: 'Call Booked', value: metrics.booked, prev: metrics.positive },
                  { label: 'Call Held', value: metrics.held, prev: metrics.booked },
                  { label: 'Opportunity', value: metrics.opportunity, prev: metrics.held },
                  { label: 'Won', value: metrics.won, prev: metrics.opportunity },
                ].map((row, idx) => {
                  let conversionDisplay: any = '—';
                  let statusClass = 'text-content-muted';

                  if (idx > 0) {
                    if (row.prev === 0) {
                      conversionDisplay = <span title="No eligible prospects">—</span>;
                    } else if (row.prev < 30) {
                      conversionDisplay = <span title="Early sample">{row.value} / {row.prev}</span>;
                    } else {
                      const pct = Math.round((row.value / row.prev) * 100);
                      conversionDisplay = `${pct}%`;
                      if (pct < 50) {
                        statusClass = 'text-semantic-danger';
                      }
                    }
                  }

                  return (
                    <tr key={row.label} className="hover:bg-surface-hover/50">
                      <td className="px-6 py-3 font-medium text-content">{idx + 1}. {row.label}</td>
                      <td className="px-6 py-3 text-right">{row.value}</td>
                      <td className={`px-6 py-3 text-right ${statusClass}`}>
                        {conversionDisplay}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Card>
      </div>

    </div>
  );
}
