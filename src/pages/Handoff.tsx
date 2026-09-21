import { useState, useEffect } from 'react';
import { prospectRepository, handoffService } from '@/services';
import { Prospect, CallOutcome, CallOutcomeStatus } from '@/data/mock';
import { PageHeader } from '@/components/ui/PageHeader';
import { Card } from '@/components/ui/Layout';
import { Button } from '@/components/ui/Button';

export function Handoff() {
  const [prospects, setProspects] = useState<Prospect[]>([]);
  const [outcomes, setOutcomes] = useState<CallOutcome[]>([]);
  const [loading, setLoading] = useState(true);

  const [selectedOutcome, setSelectedOutcome] = useState<CallOutcomeStatus>('Closed_Won');
  const [outcomeNotes, setOutcomeNotes] = useState('');

  const loadData = async () => {
    setLoading(true);
    const [p, o] = await Promise.all([
      prospectRepository.getProspects(),
      handoffService.getOutcomes()
    ]);
    setProspects(p);
    setOutcomes(o.reverse());
    setLoading(false);
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleMarkBooked = async (prospectId: string) => {
    await handoffService.markCallBooked(prospectId);
    await loadData();
  };

  const handleRecordOutcome = async (prospectId: string) => {
    await handoffService.recordCallOutcome(prospectId, selectedOutcome, outcomeNotes);
    setOutcomeNotes('');
    await loadData();
  };

  const repliedProspects = prospects.filter(p => p.status === 'Replied');
  const bookedProspects = prospects.filter(p => p.status === 'Meeting_Booked');
  
  if (loading) {
    return <div className="p-8 text-content-muted">Loading pipeline...</div>;
  }

  return (
    <div className="max-w-5xl h-full flex flex-col gap-6">
      <PageHeader 
        title="Booking & Handoff Pipeline" 
        description="Transition positive replies to booked calls, and record final outcomes."
      />

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* REPLIED */}
        <div className="flex flex-col gap-4">
          <h3 className="text-section font-medium text-content uppercase tracking-wider">Awaiting Booking ({repliedProspects.length})</h3>
          {repliedProspects.length === 0 ? (
            <Card className="p-8 text-center text-content-muted border-dashed">
              No pending replies.
            </Card>
          ) : (
            repliedProspects.map(p => (
              <Card key={p.id} className="p-4 flex flex-col gap-3">
                <div>
                  <h4 className="font-medium text-content">{p.name}</h4>
                  <p className="text-metadata text-content-muted">{p.company} • {p.title}</p>
                </div>
                <Button variant="primary" onClick={() => handleMarkBooked(p.id)}>
                  Mark Call Booked
                </Button>
              </Card>
            ))
          )}
        </div>

        {/* BOOKED */}
        <div className="flex flex-col gap-4">
          <h3 className="text-section font-medium text-content uppercase tracking-wider">Calls Booked ({bookedProspects.length})</h3>
          {bookedProspects.length === 0 ? (
            <Card className="p-8 text-center text-content-muted border-dashed">
              No calls booked currently.
            </Card>
          ) : (
            bookedProspects.map(p => (
              <Card key={p.id} className="p-4 flex flex-col gap-3 border-semantic-info/30">
                <div>
                  <h4 className="font-medium text-content">{p.name}</h4>
                  <p className="text-metadata text-content-muted">{p.company}</p>
                </div>
                
                <div className="mt-2 flex flex-col gap-2 bg-surface-secondary/50 p-3 rounded-md">
                  <span className="text-metadata font-medium">Record Outcome</span>
                  <select 
                    className="bg-surface border border-border rounded text-small p-2 w-full"
                    value={selectedOutcome}
                    onChange={(e) => setSelectedOutcome(e.target.value as CallOutcomeStatus)}
                  >
                    <option value="Closed_Won">Closed Won</option>
                    <option value="Closed_Lost">Closed Lost</option>
                    <option value="Nurture">Nurture</option>
                    <option value="No_Show">No Show</option>
                  </select>
                  <textarea 
                    className="bg-surface border border-border rounded text-small p-2 w-full min-h-[60px]"
                    placeholder="Call notes..."
                    value={outcomeNotes}
                    onChange={(e) => setOutcomeNotes(e.target.value)}
                  />
                  <Button variant="primary" onClick={() => handleRecordOutcome(p.id)}>
                    Log Outcome
                  </Button>
                </div>
              </Card>
            ))
          )}
        </div>
      </div>

      <div className="mt-8 border-t border-border pt-8 flex flex-col gap-4">
        <h3 className="text-section font-medium text-content uppercase tracking-wider">Recent Outcomes</h3>
        {outcomes.length === 0 ? (
          <div className="text-content-muted">No outcomes recorded yet.</div>
        ) : (
          <div className="overflow-x-auto border border-border rounded-lg bg-surface">
            <table className="w-full text-left text-small">
              <thead>
                <tr className="border-b border-border bg-surface-secondary/50">
                  <th className="px-4 py-3 font-medium text-content-muted">Date</th>
                  <th className="px-4 py-3 font-medium text-content-muted">Prospect</th>
                  <th className="px-4 py-3 font-medium text-content-muted">Outcome</th>
                  <th className="px-4 py-3 font-medium text-content-muted">Notes</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {outcomes.map(outcome => {
                  const p = prospects.find(x => x.id === outcome.prospectId);
                  return (
                    <tr key={outcome.id}>
                      <td className="px-4 py-3">{new Date(outcome.occurredAt).toLocaleDateString()}</td>
                      <td className="px-4 py-3 font-medium">{p ? p.name : 'Unknown'}</td>
                      <td className="px-4 py-3">
                        <span className={`px-2 py-1 rounded text-xs ${
                          outcome.outcome === 'Closed_Won' ? 'bg-semantic-success/20 text-semantic-success' :
                          outcome.outcome === 'Closed_Lost' ? 'bg-semantic-danger/20 text-semantic-danger' :
                          'bg-surface-secondary text-content-muted'
                        }`}>
                          {outcome.outcome.replace('_', ' ')}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-content-muted">{outcome.notes || '-'}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
