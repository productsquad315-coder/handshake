import { useState, useEffect } from 'react';
import { inboxService, prospectRepository } from '@/services';
import { Reply, Prospect } from '@/data/mock';
import { PageHeader } from '@/components/ui/PageHeader';
import { Card } from '@/components/ui/Layout';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { Button } from '@/components/ui/Button';
import { Search } from 'lucide-react';

export function Inbox() {
  const [replies, setReplies] = useState<Reply[]>([]);
  const [prospects, setProspects] = useState<Prospect[]>([]);
  const [loading, setLoading] = useState(true);
  const [editingDrafts, setEditingDrafts] = useState<Record<string, string>>({});

  // Mocking fields
  const [mockContent, setMockContent] = useState('');
  const [mockProspectId, setMockProspectId] = useState('');

  const loadData = async () => {
    setLoading(true);
    let fetchedProspects = await prospectRepository.getProspects();
    
    const fetchedReplies = await inboxService.getInbox();
    
    // Reverse to show newest first
    setReplies(fetchedReplies.reverse());
    setProspects(fetchedProspects);
    setLoading(false);
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleSimulateReply = async () => {
    if (!mockProspectId || !mockContent) return;
    await inboxService.processInboundReply(mockProspectId, mockContent);
    setMockContent('');
    await loadData();
  };

  const handleMarkHandled = async (replyId: string) => {
    await inboxService.markAsHandled(replyId);
    await loadData();
  };

  const getProspectName = (id: string) => {
    const p = prospects.find(p => p.id === id);
    return p ? p.name : 'Unknown Prospect';
  };

  const getProspectCompany = (id: string) => {
    const p = prospects.find(p => p.id === id);
    return p ? p.company : 'Unknown Company';
  };

  const getStatusColor = (intent: string) => {
    switch (intent) {
      case 'hard_no':
      case 'angry':
        return 'danger';
      case 'positive':
      case 'referral':
        return 'success';
      case 'defer':
      case 'question':
        return 'warning';
      default:
        return 'info';
    }
  };

  return (
    <div className="max-w-5xl h-full flex flex-col gap-6">
      <PageHeader 
        title="Inbox" 
        description="Review inbound replies. Handshake automatically halts sequences and classifies intent, leaving final responses to you."
      />

      <Card className="p-6 bg-surface-secondary/30 border-dashed mb-4">
        <h3 className="text-small font-medium text-content mb-3 uppercase tracking-wider">Simulate Inbound Reply</h3>
        <div className="flex gap-4">
          <select 
            className="bg-surface border border-border rounded-md px-3 py-2 text-small text-content w-64"
            value={mockProspectId}
            onChange={(e) => setMockProspectId(e.target.value)}
          >
            <option value="">Select a prospect...</option>
            {prospects.map(p => (
              <option key={p.id} value={p.id}>{p.name} — {p.company}</option>
            ))}
          </select>
          <input 
            className="bg-surface border border-border rounded-md px-3 py-2 text-small text-content flex-1"
            placeholder="Type a mock reply (e.g. 'Take me off your list', 'Sounds interesting')..."
            value={mockContent}
            onChange={(e) => setMockContent(e.target.value)}
          />
          <Button variant="primary" onClick={handleSimulateReply} disabled={!mockContent || !mockProspectId}>
            Receive Reply
          </Button>
        </div>
      </Card>

      <div className="flex-1 flex flex-col gap-4">
        {loading && replies.length === 0 ? (
          <div className="p-8 text-center text-content-muted">Loading inbox...</div>
        ) : replies.length === 0 ? (
          <Card className="p-12 flex flex-col items-center justify-center text-center">
            <Search className="w-8 h-8 text-content-muted mb-4" />
            <h3 className="text-section text-content mb-2">Inbox Zero</h3>
            <p className="text-body text-content-muted">You have no unhandled replies.</p>
          </Card>
        ) : (
          replies.map(reply => (
            <Card key={reply.id} className={`p-0 overflow-hidden border ${reply.status === 'Handled' ? 'opacity-60 border-border' : 'border-semantic-info/30'}`}>
              <div className="p-6 flex flex-col gap-4">
                <div className="flex justify-between items-start">
                  <div>
                    <h3 className="text-section font-medium text-content">{getProspectName(reply.prospectId)}</h3>
                    <p className="text-small text-content-muted">{getProspectCompany(reply.prospectId)}</p>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="text-metadata text-content-muted">
                      {new Date(reply.receivedAt).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}
                    </span>
                    <StatusBadge status={getStatusColor(reply.classification)} label={reply.classification} />
                  </div>
                </div>

                <div className="bg-surface-secondary/50 rounded-md p-4 text-body text-content">
                  "{reply.content}"
                </div>

                <div className="flex flex-col gap-2 bg-surface-secondary/30 p-4 rounded-md text-small">
                  <div className="flex justify-between text-content-muted">
                    <span>Classification Rule:</span>
                    <span className="font-mono text-content">{reply.matchedRule || 'N/A'}</span>
                  </div>
                  <div className="flex justify-between text-content-muted">
                    <span>Matched Span:</span>
                    <span className="font-mono text-content">{reply.matchedSpan || 'N/A'}</span>
                  </div>
                  <div className="flex justify-between text-content-muted mt-2 pt-2 border-t border-border/50">
                    <span className="text-semantic-info">Sequence Halted:</span>
                    <span>All pending actions cancelled.</span>
                  </div>
                </div>

                {reply.suggestedResponse && reply.status !== 'Handled' && (
                  <div className="mt-2 border border-semantic-info/20 bg-semantic-info/5 rounded-md p-4 flex flex-col gap-3">
                    <span className="text-small font-medium text-semantic-info flex items-center gap-2">
                      Suggested Response Draft
                      {reply.suggestedResponse.includes('{{') && (
                        <span className="bg-semantic-warning/20 text-semantic-warning px-2 py-0.5 rounded text-xs">Requires your input</span>
                      )}
                    </span>
                    
                    <textarea 
                      className="bg-surface border border-border rounded-md px-3 py-2 text-body text-content w-full min-h-[80px] focus:outline-none focus:border-semantic-info/50"
                      value={editingDrafts[reply.id] !== undefined ? editingDrafts[reply.id] : reply.suggestedResponse}
                      onChange={(e) => setEditingDrafts({ ...editingDrafts, [reply.id]: e.target.value })}
                    />
                    
                    <div className="flex justify-end gap-2 mt-2">
                      <Button variant="secondary" onClick={() => handleMarkHandled(reply.id)}>Discard</Button>
                      <Button 
                        variant="primary" 
                        onClick={() => handleMarkHandled(reply.id)}
                        disabled={(editingDrafts[reply.id] !== undefined ? editingDrafts[reply.id] : reply.suggestedResponse).includes('{{')}
                      >
                        Approve & Send
                      </Button>
                    </div>
                  </div>
                )}
                
                {!reply.suggestedResponse && reply.status !== 'Handled' && (
                  <div className="flex justify-end gap-2 mt-2">
                    <Button variant="secondary" onClick={() => handleMarkHandled(reply.id)}>Mark as Handled</Button>
                  </div>
                )}

                {reply.status === 'Handled' && (
                  <div className="text-small text-content-muted mt-2 italic flex justify-end">
                    This reply has been handled.
                  </div>
                )}
              </div>
            </Card>
          ))
        )}
      </div>
    </div>
  );
}
