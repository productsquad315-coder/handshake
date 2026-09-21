import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { prospectRepository, messageRepository, composerService } from '@/services';
import { Prospect, GeneratedMessage } from '@/data/mock';
import { PageHeader } from '@/components/ui/PageHeader';
import { Card } from '@/components/ui/Layout';
import { Button } from '@/components/ui/Button';

export function Composer() {
  const navigate = useNavigate();
  const [prospects, setProspects] = useState<Prospect[]>([]);
  const [messages, setMessages] = useState<GeneratedMessage[]>([]);
  const [loading, setLoading] = useState(true);
  
  const [generating, setGenerating] = useState(false);
  const [progress, setProgress] = useState({ completed: 0, total: 0 });

  const loadData = async () => {
    setLoading(true);
    const pData = await prospectRepository.getProspects();
    const mData = await messageRepository.getMessages();
    setProspects(pData);
    setMessages(mData);
    setLoading(false);
  };

  useEffect(() => {
    loadData();
  }, []);

  const approvedProspectsWithoutMessages = prospects.filter(p => 
    p.status === 'Approved' && !messages.find(m => m.prospectId === p.id)
  );

  const pendingQaMessages = messages.filter(m => m.status === 'Pending_QA');

  const handleGenerate = async () => {
    setGenerating(true);
    setProgress({ completed: 0, total: approvedProspectsWithoutMessages.length });
    
    await composerService.batchGenerate(
      approvedProspectsWithoutMessages.map(p => p.id), 
      (completed, total) => setProgress({ completed, total })
    );
    
    setGenerating(false);
    loadData();
  };

  const handleQaAction = async (id: string, action: 'Approved' | 'Rejected') => {
    await composerService.setQaStatus(id, action);
    loadData();
  };

  if (loading) {
    return <div className="p-8 text-content-muted">Loading composer...</div>;
  }

  if (generating) {
    const percent = Math.round((progress.completed / progress.total) * 100) || 0;
    return (
      <div className="h-full flex flex-col items-center justify-center animate-in fade-in">
        <div className="w-16 h-16 border-4 border-surface-secondary border-t-content rounded-full animate-spin mb-6" />
        <h2 className="text-page-title mb-2 text-content">Drafting Messages...</h2>
        <p className="text-body text-content-muted max-w-md text-center mb-8">
          Injecting tokens and evaluating conditional snippet logic.
        </p>
        <div className="w-64 bg-surface-secondary rounded-full h-2 overflow-hidden">
          <div className="bg-content h-full transition-all duration-300" style={{ width: `${percent}%` }} />
        </div>
        <p className="text-small text-content-tertiary mt-3">{progress.completed} of {progress.total} completed</p>
      </div>
    );
  }

  return (
    <div className="max-w-4xl h-full flex flex-col">
      <div className="flex justify-between items-start mb-8">
        <PageHeader 
          title="Message Composer QA" 
          description={pendingQaMessages.length > 0 
            ? `${pendingQaMessages.length} drafts awaiting your approval.`
            : "Deterministic message generation and quality assurance."}
        />
        <div className="flex gap-3">
          {approvedProspectsWithoutMessages.length > 0 && (
            <Button onClick={handleGenerate}>Draft {approvedProspectsWithoutMessages.length} Messages</Button>
          )}
          <Button variant="secondary" onClick={() => navigate('/queue')}>View Action Queue</Button>
        </div>
      </div>

      {pendingQaMessages.length === 0 ? (
        <Card className="p-12 text-center border-dashed border-border flex flex-col items-center justify-center">
          <h3 className="text-section text-content mb-2">QA Queue Empty</h3>
          <p className="text-body text-content-muted mb-6">
            There are no messages waiting for review.
          </p>
          <Button variant="secondary" onClick={() => navigate('/prospects')}>Back to Prospects</Button>
        </Card>
      ) : (
        <div className="flex flex-col gap-6 overflow-y-auto pb-12">
          {pendingQaMessages.map(msg => {
            const prospect = prospects.find(p => p.id === msg.prospectId);
            if (!prospect) return null;

            return (
              <Card key={msg.id} className="overflow-hidden flex flex-col">
                <div className="p-4 border-b border-border bg-surface-secondary/50 flex justify-between items-center">
                  <div className="text-small text-content-muted">
                    Draft for <span className="font-medium text-content">{prospect.name}</span> at {prospect.company}
                  </div>
                  <div className="flex gap-2">
                    <Button variant="destructive" size="sm" onClick={() => handleQaAction(msg.id, 'Rejected')}>Reject</Button>
                    <Button variant="primary" size="sm" onClick={() => handleQaAction(msg.id, 'Approved')}>Approve & Queue</Button>
                  </div>
                </div>
                <div className="p-6 bg-surface">
                  <div className="whitespace-pre-wrap text-body text-content leading-relaxed">
                    {msg.content}
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
