import { useState, useEffect } from 'react';
import { actionRepository, prospectRepository, sequencerService, executionRuntime, withdrawalService } from '@/services';
import { ScheduledAction, Prospect } from '@/data/mock';
import { PageHeader } from '@/components/ui/PageHeader';
import { Card } from '@/components/ui/Layout';
import { Button } from '@/components/ui/Button';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { WithdrawalCandidate } from '@/services/WithdrawalService';

export function Queue() {
  const [actions, setActions] = useState<ScheduledAction[]>([]);
  const [prospects, setProspects] = useState<Prospect[]>([]);
  const [candidates, setCandidates] = useState<WithdrawalCandidate[]>([]);
  const [loading, setLoading] = useState(true);

  const loadData = async () => {
    setLoading(true);
    const [a, p, c] = await Promise.all([
      actionRepository.getActions(),
      prospectRepository.getProspects(),
      withdrawalService.getCandidates()
    ]);
    // Sort actions by scheduledFor
    setActions(a.sort((x, y) => new Date(x.scheduledFor).getTime() - new Date(y.scheduledFor).getTime()));
    setProspects(p);
    setCandidates(c);
    setLoading(false);
  };

  useEffect(() => {
    loadData();
    // Simple polling to update executing state (in a real app, use websockets or proper state management)
    const interval = setInterval(loadData, 5000);
    return () => clearInterval(interval);
  }, []);

  const handleSweep = async () => {
    await sequencerService.scheduleApprovedMessages();
    await loadData();
  };

  const handleWithdrawal = async (prospectId: string) => {
    await withdrawalService.scheduleWithdrawal(prospectId);
    await loadData();
  };

  const handleCancel = async (id: string) => {
    await sequencerService.updateActionStatus(id, 'Cancelled');
    await loadData();
  };

  const handleExecute = async (id: string) => {
    // Explicit handoff to the runtime boundary - fire and forget so UI can update immediately
    executionRuntime.processAction(id);
    
    // Also explicitly tell withdrawal service to execute it if it's a withdraw action (simulating runtime)
    const action = actions.find(a => a.id === id);
    if (action && action.type === 'Withdraw_Invite') {
      setTimeout(() => withdrawalService.executeWithdrawal(id), 20);
    }

    // Give it a tiny tick to register 'Executing' in repo before loading data
    setTimeout(loadData, 50);
  };

  if (loading && actions.length === 0) {
    return <div className="p-8 text-content-muted">Loading queue...</div>;
  }

  const pendingCount = actions.filter(a => a.status === 'Pending').length;
  const blockedCount = actions.filter(a => a.status === 'Blocked').length;
  const executingCount = actions.filter(a => a.status === 'Executing').length;
  
  const displayActions = actions.filter(a => ['Pending', 'Blocked', 'Executing', 'Cancelled'].includes(a.status));

  return (
    <div className="max-w-5xl h-full flex flex-col space-y-8">
      <div>
        <div className="flex justify-between items-start mb-8">
          <PageHeader 
            title="Action Queue" 
            description={displayActions.length > 0 
              ? `${pendingCount} pending, ${blockedCount} blocked, ${executingCount} executing.`
              : "The sequencer determines what happens and when."}
          />
          <Button onClick={handleSweep}>Sweep for Approved Messages</Button>
        </div>

        <Card className="overflow-hidden flex flex-col h-96">
          {displayActions.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-full text-center p-12">
              <h3 className="text-section text-content mb-2">Queue is empty</h3>
              <p className="text-body text-content-muted mb-6">
                No actions are currently scheduled.
              </p>
              <Button variant="secondary" onClick={handleSweep}>Check for new approved messages</Button>
            </div>
          ) : (
            <div className="w-full overflow-y-auto">
              <table className="w-full text-left text-small">
                <thead>
                  <tr className="border-b border-border bg-surface-secondary/50">
                    <th className="px-6 py-3 font-medium text-content-muted">Time</th>
                    <th className="px-6 py-3 font-medium text-content-muted">Action</th>
                    <th className="px-6 py-3 font-medium text-content-muted">Prospect</th>
                    <th className="px-6 py-3 font-medium text-content-muted">State</th>
                    <th className="px-6 py-3 font-medium text-content-muted text-right">Controls</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {displayActions.map(action => {
                    const prospect = prospects.find(p => p.id === action.prospectId);
                    
                    let statusType: 'neutral' | 'success' | 'warning' | 'danger' | 'info' = 'neutral';
                    if (action.status === 'Executing') statusType = 'info';
                    if (action.status === 'Blocked') statusType = 'danger';
                    if (action.status === 'Completed') statusType = 'success';
                    if (action.status === 'Cancelled') statusType = 'warning';
                    
                    const dueTime = new Date(action.scheduledFor);
                    const isPastDue = dueTime < new Date() && action.status === 'Pending';

                    return (
                      <tr key={action.id} className={`hover:bg-surface-hover/50 transition-colors ${action.status === 'Blocked' ? 'bg-semantic-danger/5' : ''} ${action.status === 'Cancelled' ? 'opacity-60 bg-surface-secondary/30' : ''}`}>
                        <td className="px-6 py-4">
                          <div className="flex flex-col">
                            <span className={`font-medium ${isPastDue ? 'text-semantic-warning' : 'text-content'}`}>
                              {dueTime.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                            </span>
                            <span className="text-metadata text-content-tertiary">
                              {dueTime.toLocaleDateString()}
                            </span>
                          </div>
                        </td>
                        <td className="px-6 py-4 font-medium text-content">
                          {action.type.replace('_', ' ')}
                        </td>
                        <td className="px-6 py-4 text-content-muted">
                          {prospect ? (
                            <div className="flex flex-col">
                              <span className="text-content font-medium">{prospect.name}</span>
                              <span className="text-metadata">{prospect.company}</span>
                            </div>
                          ) : 'Unknown Prospect'}
                        </td>
                        <td className="px-6 py-4">
                          <div className="flex flex-col items-start gap-1">
                            <StatusBadge status={statusType} label={action.status} />
                            {action.blockReason && (
                              <span className="text-metadata text-semantic-danger mt-1">{action.blockReason}</span>
                            )}
                          </div>
                        </td>
                        <td className="px-6 py-4 text-right">
                          <div className="flex justify-end gap-2">
                            {(action.status === 'Pending' || action.status === 'Blocked') && (
                              <>
                                <Button variant="tertiary" size="sm" onClick={() => handleCancel(action.id)}>Cancel</Button>
                                <Button variant="secondary" size="sm" onClick={() => handleExecute(action.id)}>
                                  {isPastDue ? 'Execute Now' : 'Force Execute'}
                                </Button>
                              </>
                            )}
                            {action.status === 'Executing' && (
                              <span className="text-metadata text-semantic-info italic mr-2">Handoff to Governor...</span>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      </div>

      <div>
        <PageHeader 
          title="Pending Invites Hygiene" 
          description={candidates.length > 0 
            ? `Found ${candidates.length} stale invitations.`
            : "No invitations currently need attention."}
        />
        <Card className="overflow-hidden flex flex-col">
          {candidates.length === 0 ? (
            <div className="flex flex-col items-center justify-center text-center p-8">
              <p className="text-body text-content-muted">
                All pending invitations are within the normal window.
              </p>
            </div>
          ) : (
            <div className="w-full overflow-y-auto">
              <table className="w-full text-left text-small">
                <thead>
                  <tr className="border-b border-border bg-surface-secondary/50">
                    <th className="px-6 py-3 font-medium text-content-muted">Prospect</th>
                    <th className="px-6 py-3 font-medium text-content-muted">Age (Days)</th>
                    <th className="px-6 py-3 font-medium text-content-muted">Reason</th>
                    <th className="px-6 py-3 font-medium text-content-muted">Status</th>
                    <th className="px-6 py-3 font-medium text-content-muted text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {candidates.map(candidate => (
                    <tr key={candidate.prospect.id} className="hover:bg-surface-hover/50 transition-colors">
                      <td className="px-6 py-4">
                        <div className="flex flex-col">
                          <span className="text-content font-medium">{candidate.prospect.name}</span>
                          <span className="text-metadata">{candidate.prospect.company}</span>
                        </div>
                      </td>
                      <td className="px-6 py-4 font-medium text-content">
                        {Math.floor(candidate.ageDays)}
                      </td>
                      <td className="px-6 py-4 text-content-muted">
                        {candidate.reason}
                      </td>
                      <td className="px-6 py-4">
                        <StatusBadge 
                          status={candidate.status === 'eligible' ? 'warning' : 'neutral'} 
                          label={candidate.status} 
                        />
                      </td>
                      <td className="px-6 py-4 text-right">
                        {candidate.status === 'eligible' && (
                          <Button variant="secondary" size="sm" onClick={() => handleWithdrawal(candidate.prospect.id)}>
                            Schedule Withdrawal
                          </Button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}
