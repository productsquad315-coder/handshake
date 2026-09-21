import { PageHeader } from '@/components/ui/PageHeader';
import { Card } from '@/components/ui/Layout';
import { Button } from '@/components/ui/Button';
import { ICPSegment } from '@/data/mock';
import { useNavigate } from 'react-router-dom';

interface IcpOverviewProps {
  segments: ICPSegment[];
  onCreate: () => void;
  onEdit: (id: string) => void;
}

export function IcpOverview({ segments, onCreate, onEdit }: IcpOverviewProps) {
  const navigate = useNavigate();
  return (
    <div className="max-w-4xl h-full flex flex-col">
      <div className="flex justify-between items-start mb-8">
        <PageHeader 
          title="Ideal Customer Profile" 
          description={segments.length === 0 ? "Define who Handshake should target." : "Your target audiences."}
        />
        {segments.length > 0 && (
          <Button onClick={onCreate}>Create segment</Button>
        )}
      </div>
      
      {segments.length === 0 ? (
        <div className="flex-1 flex flex-col items-center justify-center mt-12">
          <Card className="p-12 text-center max-w-lg border border-border bg-surface shadow-sm">
            <h3 className="text-page-title text-content mb-3">Define your ideal customer</h3>
            <p className="text-body text-content-muted mb-8">
              Tell Handshake who you want to reach. We'll turn your answers into a repeatable prospecting filter.
            </p>
            <div className="flex flex-col items-center gap-4">
              <Button size="lg" onClick={onCreate}>Create ICP segment →</Button>
              <span className="text-small text-content-tertiary">One focused segment is better than trying to target everyone.</span>
            </div>
          </Card>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4">
          {segments.map(s => (
            <Card key={s.id} className="p-6 flex flex-col md:flex-row justify-between md:items-center hover:bg-surface-hover/30 transition-colors group cursor-pointer border border-border shadow-sm">
              <div>
                <h3 className="text-section font-medium text-content mb-1">{s.name}</h3>
                <p className="text-small text-content-muted mb-2">{s.description || 'No description'}</p>
                <div className="flex items-center gap-3 text-metadata text-content-tertiary">
                  <span>{s.hardFilters.length} hard filters</span>
                  <span>·</span>
                  <span>Score: 0–100</span>
                </div>
              </div>
              <div className="mt-4 md:mt-0 flex items-center gap-3 opacity-0 group-hover:opacity-100 transition-opacity">
                <Button variant="secondary" size="sm" onClick={(e) => { e.stopPropagation(); navigate(`/sourcing?segmentId=${s.id}`); }}>Source prospects</Button>
                <Button variant="tertiary" size="sm" onClick={(e) => { e.stopPropagation(); onEdit(s.id); }}>Edit</Button>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
