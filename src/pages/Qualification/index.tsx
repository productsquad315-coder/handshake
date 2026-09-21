import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { prospectRepository, qualificationService } from '@/services';
import { Prospect } from '@/data/mock';
import { PageHeader } from '@/components/ui/PageHeader';
import { Card } from '@/components/ui/Layout';
import { Button } from '@/components/ui/Button';
import { ScoreIndicator } from '@/components/ui/ScoreIndicator';

export function Qualification() {
  const navigate = useNavigate();
  const [prospects, setProspects] = useState<Prospect[]>([]);
  const [loading, setLoading] = useState(true);
  
  const [qualifying, setQualifying] = useState(false);
  const [progress, setProgress] = useState({ completed: 0, total: 0 });

  const loadProspects = async () => {
    setLoading(true);
    const data = await prospectRepository.getProspects();
    setProspects(data);
    setLoading(false);
  };

  useEffect(() => {
    loadProspects();
  }, []);

  const enrichedProspects = prospects.filter(p => p.status === 'Enriched');
  const reviewProspects = prospects.filter(p => p.status === 'Review');

  const handleStartQualification = async () => {
    setQualifying(true);
    setProgress({ completed: 0, total: enrichedProspects.length });
    
    await qualificationService.runBatchQualification(enrichedProspects.map(p => p.id), (completed, total) => {
      setProgress({ completed, total });
    });
    
    setQualifying(false);
    loadProspects();
  };

  const handleAction = async (id: string, action: 'Approved' | 'Rejected') => {
    await qualificationService.setManualStatus(id, action);
    loadProspects();
  };

  if (loading) {
    return <div className="p-8 text-content-muted">Loading prospects...</div>;
  }

  if (qualifying) {
    const percent = Math.round((progress.completed / progress.total) * 100) || 0;
    return (
      <div className="h-full flex flex-col items-center justify-center animate-in fade-in">
        <div className="w-16 h-16 border-4 border-surface-secondary border-t-content rounded-full animate-spin mb-6" />
        <h2 className="text-page-title mb-2 text-content">Running Qualification Engine...</h2>
        <p className="text-body text-content-muted max-w-md text-center mb-8">
          Evaluating hard filters, soft signals, and brand disqualifiers.
        </p>
        <div className="w-64 bg-surface-secondary rounded-full h-2 overflow-hidden">
          <div className="bg-content h-full transition-all duration-300" style={{ width: `${percent}%` }} />
        </div>
        <p className="text-small text-content-tertiary mt-3">{progress.completed} of {progress.total} completed</p>
      </div>
    );
  }

  return (
    <div className="max-w-5xl h-full flex flex-col">
      <div className="flex justify-between items-start mb-8">
        <PageHeader 
          title="Qualification Review" 
          description={enrichedProspects.length > 0 
            ? `${enrichedProspects.length} enriched prospects ready for engine evaluation.`
            : `${reviewProspects.length} prospects awaiting your manual review.`}
        />
        <div className="flex gap-3">
          {enrichedProspects.length > 0 && (
            <Button onClick={handleStartQualification}>Run Engine on {enrichedProspects.length} prospects</Button>
          )}
        </div>
      </div>

      {reviewProspects.length === 0 ? (
        <Card className="p-12 text-center border-dashed border-border flex flex-col items-center justify-center">
          <h3 className="text-section text-content mb-2">Queue Empty</h3>
          <p className="text-body text-content-muted mb-6">
            There are no prospects awaiting manual review right now.
          </p>
          <Button variant="secondary" onClick={() => navigate('/prospects')}>Back to Prospects</Button>
        </Card>
      ) : (
        <div className="flex flex-col gap-6 overflow-y-auto pb-12">
          {reviewProspects.map(prospect => (
            <Card key={prospect.id} className="overflow-hidden flex flex-col">
              <div className="p-6 border-b border-border bg-surface flex justify-between items-start">
                <div>
                  <h3 className="text-section font-semibold text-content">{prospect.name}</h3>
                  <p className="text-body text-content-muted mt-1">{prospect.title} at {prospect.company}</p>
                </div>
                <div className="flex items-center gap-6">
                  <div className="flex flex-col items-end">
                    <span className="text-metadata text-content-muted mb-1">Score</span>
                    <ScoreIndicator score={prospect.fitScore} />
                  </div>
                  <div className="flex gap-2">
                    <Button variant="destructive" size="sm" onClick={() => handleAction(prospect.id, 'Rejected')}>Reject</Button>
                    <Button variant="primary" size="sm" onClick={() => handleAction(prospect.id, 'Approved')}>Approve</Button>
                  </div>
                </div>
              </div>
              <div className="p-6 bg-surface-secondary/20">
                <h4 className="text-small font-medium text-content mb-4 uppercase tracking-wider">Decision Math</h4>
                <div className="flex flex-col gap-3">
                  {prospect.qualificationData?.reasons.map(r => (
                    <div key={r.id} className="flex items-start gap-3">
                      <div className="mt-0.5 flex-shrink-0">
                        {r.passed ? (
                          <div className="w-4 h-4 rounded-full bg-semantic-success/20 flex items-center justify-center text-semantic-success text-[10px]">✓</div>
                        ) : (
                          <div className="w-4 h-4 rounded-full bg-semantic-danger/20 flex items-center justify-center text-semantic-danger text-[10px]">✕</div>
                        )}
                      </div>
                      <div>
                        <p className={`text-small ${r.passed ? 'text-content' : 'text-semantic-danger font-medium'}`}>
                          {r.description}
                        </p>
                        {r.pointsAdded ? (
                          <p className="text-metadata text-semantic-success font-medium mt-0.5">+{r.pointsAdded} pts</p>
                        ) : null}
                      </div>
                    </div>
                  ))}
                  {(!prospect.qualificationData?.reasons || prospect.qualificationData.reasons.length === 0) && (
                    <p className="text-small text-content-muted">No reasons recorded.</p>
                  )}
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
