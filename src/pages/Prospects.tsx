import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { PageHeader } from '@/components/ui/PageHeader';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { ScoreIndicator } from '@/components/ui/ScoreIndicator';
import { Search, Filter, Plus } from 'lucide-react';
import { Card } from '@/components/ui/Layout';
import { Prospect } from '@/data/mock';
import { prospectRepository } from '@/services';
import { ProspectTimeline } from '@/components/ui/ProspectTimeline';
import { PeopleDiscoveryComponent } from '@/components/ui/PeopleDiscoveryComponent';
import { ContactResolutionComponent } from '@/components/ui/ContactResolutionComponent';
import { OutboundReadinessComponent } from '@/components/ui/OutboundReadinessComponent';

export function Prospects() {
  const navigate = useNavigate();
  const [prospects, setProspects] = useState<Prospect[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedProspect, setSelectedProspect] = useState<Prospect | null>(null);

  useEffect(() => {
    prospectRepository.getProspects().then(data => {
      setProspects(data);
      setLoading(false);
    });
  }, []);

  if (loading) return <div className="p-8 text-content-muted">Loading prospects...</div>;

  const sourcedCount = prospects.filter(p => p.status === 'Sourced').length;
  const enrichedCount = prospects.filter(p => p.status === 'Enriched').length;
  const reviewCount = prospects.filter(p => p.status === 'Review').length;
  const approvedCount = prospects.filter(p => p.status === 'Approved').length;

  const handleClearAll = async () => {
    if (confirm('Are you sure you want to delete ALL prospects?')) {
      await prospectRepository.clearProspects();
      setProspects([]);
      setSelectedProspect(null);
    }
  };

  return (
    <div className="flex flex-col h-full">
      <PageHeader 
        title="Prospects" 
        description={`${prospects.length} prospects in your database`}
      />
      
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center gap-3">
          <div className="relative w-64">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-content-tertiary" />
            <Input className="pl-9" placeholder="Search prospects" />
          </div>
          <Button variant="secondary" size="md" className="gap-2">
            <Filter className="w-4 h-4" />
            Filter
          </Button>
        </div>
        <div className="flex items-center gap-3">
          <Button variant="secondary" size="md" onClick={handleClearAll} className="text-semantic-danger border-semantic-danger/30 hover:bg-semantic-danger/10">
            Clear All Test Prospects
          </Button>
          {reviewCount > 0 && (
            <Button variant="secondary" className="gap-2 border-semantic-warning/30 text-semantic-warning" onClick={() => navigate('/qualification')}>
              Review {reviewCount} prospects
            </Button>
          )}
          {approvedCount > 0 && (
            <Button variant="secondary" className="gap-2 border-content/30 text-content" onClick={() => navigate('/composer')}>
              Compose messages
            </Button>
          )}
          {enrichedCount > 0 && (
            <Button variant="secondary" className="gap-2 border-semantic-success/30 text-semantic-success" onClick={() => navigate('/qualification')}>
              Qualify {enrichedCount} prospects
            </Button>
          )}
          {sourcedCount > 0 && (
            <Button variant="secondary" className="gap-2 border-semantic-info/30 text-semantic-info" onClick={() => navigate('/enrichment')}>
              Enrich {sourcedCount} prospects
            </Button>
          )}
          <Button className="gap-2" onClick={() => navigate('/sourcing')}>
            <Plus className="w-4 h-4" />
            Source prospects
          </Button>
        </div>
      </div>

      <Card className="flex-1 overflow-hidden">
        {prospects.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-full text-center p-8">
            <p className="text-body text-content-muted mb-4">No prospects found.</p>
            <Button onClick={() => navigate('/sourcing')}>Source prospects from an ICP Segment</Button>
          </div>
        ) : (
          <div className="w-full overflow-y-auto h-full">
            <table className="w-full text-left text-small">
              <thead>
                <tr className="border-b border-border bg-surface-secondary/50">
                  <th className="px-6 py-3 font-medium text-content-muted">Name</th>
                  <th className="px-6 py-3 font-medium text-content-muted">Company</th>
                  <th className="px-6 py-3 font-medium text-content-muted">Title</th>
                  <th className="px-6 py-3 font-medium text-content-muted">Enrichment</th>
                  <th className="px-6 py-3 font-medium text-content-muted">Score</th>
                  <th className="px-6 py-3 font-medium text-content-muted">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {prospects.map((p) => {
                  let statusType: 'success' | 'warning' | 'info' | 'neutral' | 'danger' = 'neutral';
                  if (p.status === 'Sourced') statusType = 'neutral';
                  if (p.status === 'Enriching') statusType = 'warning';
                  if (p.status === 'Enriched') statusType = 'info';
                  if (p.status === 'Qualified' || p.status === 'Approved') statusType = 'success';
                  if (p.status === 'Review') statusType = 'warning';
                  if (p.status === 'Rejected') statusType = 'danger';

                  const e = p.enrichmentData;
                  const eCount = e ? Object.keys(e).length : 0;

                  return (
                    <tr 
                      key={p.id} 
                      className="hover:bg-surface-hover/50 transition-colors cursor-pointer"
                      onClick={() => setSelectedProspect(p)}
                    >
                      <td className="px-6 py-4 font-medium text-content">
                        {p.name} {p.name === p.company && <span className="ml-2 px-1.5 py-0.5 rounded-sm bg-surface-secondary text-metadata text-content-tertiary uppercase">Organization</span>}
                        {e?.linkedInUrl && <a href={e.linkedInUrl.value as string} target="_blank" rel="noreferrer" className="ml-2 text-content-tertiary hover:text-content">in</a>}
                      </td>
                      <td className="px-6 py-4 text-content-muted">
                        <div>{p.company} <span className="text-content-tertiary">({p.domain})</span></div>
                        {e?.industry && <div className="text-metadata text-content-tertiary mt-1">{e.industry.value}</div>}
                      </td>
                      <td className="px-6 py-4 text-content-muted">{p.title}</td>
                      <td className="px-6 py-4">
                        {eCount > 0 ? (
                          <div className="flex flex-col gap-1 text-metadata">
                            <span className="text-content-muted">{eCount} fields</span>
                          </div>
                        ) : (
                          <span className="text-content-tertiary text-metadata italic">Pending</span>
                        )}
                      </td>
                      <td className="px-6 py-4">
                        {p.qualificationData ? <ScoreIndicator score={p.fitScore} /> : <span className="text-content-tertiary">-</span>}
                      </td>
                      <td className="px-6 py-4"><StatusBadge status={statusType} label={p.status} /></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {/* Prospect Details Drawer */}
      {selectedProspect && (
        <div className="fixed inset-0 z-50 flex justify-end">
          {/* Backdrop */}
          <div 
            className="absolute inset-0 bg-black/20 backdrop-blur-sm transition-opacity" 
            onClick={() => setSelectedProspect(null)}
          />
          
          {/* Drawer Panel */}
          <div className="relative w-full max-w-xl bg-surface border-l border-border shadow-2xl h-full flex flex-col animate-in slide-in-from-right duration-300">
            <div className="flex items-center justify-between p-6 border-b border-border">
              <div>
                <div className="flex items-center gap-2 mb-1">
                  <span className="px-2 py-0.5 rounded-full bg-surface-secondary text-metadata text-content-muted uppercase tracking-wider">
                    {selectedProspect.name === selectedProspect.company ? 'Organization' : 'Person'}
                  </span>
                  {selectedProspect.provenance?.provider === 'linkedin' && (
                    <span className="px-2 py-0.5 rounded-full bg-[#0077b5]/10 text-[#0077b5] text-metadata uppercase tracking-wider">
                      LinkedIn Sourced
                    </span>
                  )}
                </div>
                <h2 className="text-h3 font-semibold text-content">{selectedProspect.company}</h2>
                {selectedProspect.location && (
                  <p className="text-small text-content-muted mb-1">{selectedProspect.location}</p>
                )}
                {selectedProspect.name !== selectedProspect.company && (
                  <p className="text-small text-content-muted">{selectedProspect.name}, {selectedProspect.title}</p>
                )}
                {selectedProspect.enrichmentData?.linkedInUrl && (
                  <a href={selectedProspect.enrichmentData.linkedInUrl.value as string} target="_blank" rel="noreferrer" className="text-small text-[#0077b5] hover:underline">
                    View LinkedIn Profile
                  </a>
                )}
              </div>
              <Button variant="secondary" size="sm" onClick={() => setSelectedProspect(null)}>
                Close
              </Button>
            </div>
            
            <div className="flex-1 overflow-y-auto p-6 bg-surface-secondary/30">
              <PeopleDiscoveryComponent prospect={selectedProspect} onUpdate={setSelectedProspect} />
              <ContactResolutionComponent prospect={selectedProspect} onUpdate={setSelectedProspect} />
              <OutboundReadinessComponent prospect={selectedProspect} />
              <h3 className="text-h4 font-medium text-content mb-6">Activity Timeline</h3>
              <ProspectTimeline prospectId={selectedProspect.id} />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
