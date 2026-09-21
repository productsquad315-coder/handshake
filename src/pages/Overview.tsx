import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Card, Section } from '@/components/ui/Layout';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { Button } from '@/components/ui/Button';
import { useProfileStatus } from '@/hooks/useProfileStatus';
import { prospectRepository, actionRepository, inboxRepository, governorService } from '@/services';
import { AccountHealth } from '@/data/mock';

export function Overview() {
  const navigate = useNavigate();
  const profileStatus = useProfileStatus();
  
  const [metrics, setMetrics] = useState({
    repliesNeedsAction: 0,
    approvalsReady: 0,
    scheduledPending: 0,
    invitesSent: 0,
    accepted: 0,
    totalReplies: 0,
    callsBooked: 0
  });
  const [health, setHealth] = useState<AccountHealth | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function loadData() {
      const [prospects, actions, replies, currentHealth] = await Promise.all([
        prospectRepository.getProspects(),
        actionRepository.getActions(),
        inboxRepository.getReplies(),
        governorService.getHealth()
      ]);

      const approvals = prospects.filter(p => p.status === 'Approved').length;
      const unhandledReplies = replies.filter(r => r.status === 'Requires_Action').length;
      const pendingActions = actions.filter(a => a.status === 'Pending').length;
      
      const invitesSent = actions.filter(a => a.type === 'LinkedIn_Invite' && a.status === 'Completed').length;
      const totalReplies = new Set(replies.map(r => r.prospectId)).size;
      const accepted = totalReplies; // Inferred strictly as per M12 analytics logic
      const booked = prospects.filter(x => ['Meeting_Booked', 'Meeting_Completed'].includes(x.status)).length;

      setMetrics({
        repliesNeedsAction: unhandledReplies,
        approvalsReady: approvals,
        scheduledPending: pendingActions,
        invitesSent,
        accepted,
        totalReplies,
        callsBooked: booked
      });
      setHealth(currentHealth);
      setLoading(false);
    }
    loadData();
  }, []);

  if (!profileStatus || loading) {
    return <div className="p-8 text-content-muted">Loading overview...</div>;
  }

  const { isComplete, percentage } = profileStatus;

  return (
    <div className="max-w-4xl">
      <div className="mb-12 flex justify-between items-start">
        <div>
          <h1 className="text-display mb-2">Good morning, Govi.</h1>
          <p className="text-section text-content-muted font-normal">Here's what needs your attention today.</p>
        </div>
      </div>

      {!isComplete && (
        <Card className="mb-12 p-6 bg-surface-secondary/50 border-border shadow-sm flex flex-col md:flex-row items-center justify-between gap-6">
          <div>
            <h3 className="text-section text-content mb-1">Set up your BrandProfile</h3>
            <p className="text-body text-content-muted max-w-lg">
              Teach Handshake what your business actually sells. We'll use this to qualify prospects and generate relevant outbound messages.
            </p>
          </div>
          <Button size="lg" onClick={() => navigate('/brand-intake')} className="whitespace-nowrap">
            Set up BrandProfile
          </Button>
        </Card>
      )}

      {isComplete && percentage < 100 && (
        <div className="mb-12 p-4 rounded-xl border border-semantic-warning/20 bg-semantic-warning-bg/50 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-2 h-2 rounded-full bg-semantic-warning" />
            <span className="text-small font-medium text-content">Profile is missing recommended fields ({percentage}% complete)</span>
          </div>
          <Button variant="secondary" size="sm" onClick={() => navigate('/brand-intake')}>Review</Button>
        </div>
      )}

      {isComplete && percentage === 100 && (
        <div className="mb-12 p-4 rounded-xl border border-semantic-success/20 bg-semantic-success-bg/50 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-2 h-2 rounded-full bg-semantic-success" />
            <span className="text-small font-medium text-content">BrandProfile is fully complete</span>
          </div>
          <Button variant="secondary" size="sm" onClick={() => navigate('/brand-intake')}>View</Button>
        </div>
      )}

      <Section>
        <h3 className="text-section mb-6">Today</h3>
        <div className="grid grid-cols-3 gap-6">
          <Card className="p-6 cursor-pointer hover:border-border-strong transition-colors" onClick={() => navigate('/inbox')}>
            <div className="text-metadata text-content-muted mb-2">Replies</div>
            <div className="text-display">{metrics.repliesNeedsAction}</div>
          </Card>
          <Card className="p-6 cursor-pointer hover:border-border-strong transition-colors" onClick={() => navigate('/prospects')}>
            <div className="text-metadata text-content-muted mb-2">Approvals</div>
            <div className="text-display">{metrics.approvalsReady}</div>
          </Card>
          <Card className="p-6 cursor-pointer hover:border-border-strong transition-colors" onClick={() => navigate('/queue')}>
            <div className="text-metadata text-content-muted mb-2">Scheduled</div>
            <div className="text-display">{metrics.scheduledPending}</div>
          </Card>
        </div>
      </Section>

      <Section>
        <h3 className="text-section mb-6">Account health</h3>
        <Card className="p-6 flex flex-col gap-2 cursor-pointer hover:border-border-strong transition-colors" onClick={() => navigate('/account-health')}>
          {health?.circuitBreaker?.isTripped ? (
            <>
              <StatusBadge status="danger" label="Circuit Tripped" />
              <p className="text-small text-semantic-danger font-medium">{health.circuitBreaker.reason}</p>
            </>
          ) : (
            <>
              <StatusBadge status={health?.status === 'Healthy' ? 'success' : 'warning'} label={health?.status || 'Unknown'} />
              <p className="text-small text-content-muted">
                {health?.metrics.invitesSentToday || 0} / {health?.metrics.invitesDailyLimit || 0} invites used today.
              </p>
            </>
          )}
        </Card>
      </Section>

      <Section>
        <h3 className="text-section mb-6">Outbound snapshot</h3>
        <Card className="p-0 overflow-hidden cursor-pointer hover:border-border-strong transition-colors" onClick={() => navigate('/analytics')}>
          <div className="divide-y divide-border">
            <div className="flex justify-between p-4 px-6 hover:bg-surface-hover transition-colors">
              <span className="text-small font-medium">Invites</span>
              <span className="font-mono text-small">{metrics.invitesSent}</span>
            </div>
            <div className="flex justify-between p-4 px-6 hover:bg-surface-hover transition-colors">
              <span className="text-small font-medium">Accepted</span>
              <span className="font-mono text-small">{metrics.accepted}</span>
            </div>
            <div className="flex justify-between p-4 px-6 hover:bg-surface-hover transition-colors">
              <span className="text-small font-medium">Replies</span>
              <span className="font-mono text-small">{metrics.totalReplies}</span>
            </div>
            <div className="flex justify-between p-4 px-6 hover:bg-surface-hover transition-colors">
              <span className="text-small font-medium">Calls booked</span>
              <span className="font-mono text-small">{metrics.callsBooked}</span>
            </div>
          </div>
        </Card>
      </Section>
    </div>
  );
}
