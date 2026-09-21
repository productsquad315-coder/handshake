import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { prospectRepository, enrichmentService } from '@/services';
import { Prospect } from '@/data/mock';
import { PageHeader } from '@/components/ui/PageHeader';
import { Card } from '@/components/ui/Layout';
import { Button } from '@/components/ui/Button';

export function Enrichment() {
  const navigate = useNavigate();
  const [prospects, setProspects] = useState<Prospect[]>([]);
  const [loading, setLoading] = useState(true);
  
  const [enriching, setEnriching] = useState(false);
  const [progress, setProgress] = useState({ completed: 0, total: 0 });

  const loadProspects = async () => {
    setLoading(true);
    const data = await prospectRepository.getProspects();
    // Only show Sourced prospects ready for enrichment
    setProspects(data.filter(p => p.status === 'Sourced'));
    setLoading(false);
  };

  useEffect(() => {
    loadProspects();
  }, []);

  const handleStartEnrichment = async () => {
    setEnriching(true);
    setProgress({ completed: 0, total: prospects.length });
    
    await enrichmentService.runBatchEnrichment(prospects.map(p => p.id), (completed, total) => {
      setProgress({ completed, total });
    });
    
    setEnriching(false);
    navigate('/prospects');
  };

  if (loading) {
    return <div className="p-8 text-content-muted">Loading prospects...</div>;
  }

  if (enriching) {
    const percent = Math.round((progress.completed / progress.total) * 100) || 0;
    return (
      <div className="h-full flex flex-col items-center justify-center animate-in fade-in">
        <div className="w-16 h-16 border-4 border-surface-secondary border-t-content rounded-full animate-spin mb-6" />
        <h2 className="text-page-title mb-2 text-content">Enriching Prospects...</h2>
        <p className="text-body text-content-muted max-w-md text-center mb-8">
          Extracting structured fields and tracking provenance.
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
          title="Enrichment Engine" 
          description={prospects.length === 0 ? "No prospects ready." : `${prospects.length} prospects awaiting enrichment.`}
        />
        {prospects.length > 0 && (
          <Button onClick={handleStartEnrichment}>Enrich {prospects.length} prospects</Button>
        )}
      </div>

      {prospects.length === 0 ? (
        <Card className="p-12 text-center border-dashed border-border flex flex-col items-center justify-center">
          <h3 className="text-section text-content mb-2">You're caught up!</h3>
          <p className="text-body text-content-muted mb-6">
            All your sourced prospects have already been enriched.
          </p>
          <Button variant="secondary" onClick={() => navigate('/sourcing')}>Source more prospects</Button>
        </Card>
      ) : (
        <Card className="flex-1 overflow-hidden flex flex-col">
          <div className="w-full overflow-y-auto">
            <table className="w-full text-left text-small">
              <thead>
                <tr className="border-b border-border bg-surface-secondary/50">
                  <th className="px-6 py-3 font-medium text-content-muted">Name</th>
                  <th className="px-6 py-3 font-medium text-content-muted">Company</th>
                  <th className="px-6 py-3 font-medium text-content-muted">Title</th>
                  <th className="px-6 py-3 font-medium text-content-muted">Current State</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {prospects.map((p) => (
                  <tr key={p.id} className="hover:bg-surface-hover/50 transition-colors cursor-default">
                    <td className="px-6 py-4 font-medium text-content">{p.name}</td>
                    <td className="px-6 py-4 text-content-muted">{p.company}</td>
                    <td className="px-6 py-4 text-content-muted">{p.title}</td>
                    <td className="px-6 py-4">
                      <span className="text-metadata px-2 py-1 bg-surface-secondary text-content-muted rounded border border-border">Missing fields</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}
    </div>
  );
}
