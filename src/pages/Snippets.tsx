import { useState, useEffect } from 'react';
import { PageHeader } from '@/components/ui/PageHeader';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Layout';
import { Snippet } from '@/data/mock';
import { snippetService } from '@/services';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { Plus, Edit2 } from 'lucide-react';

export function Snippets() {
  const [snippets, setSnippets] = useState<Snippet[]>([]);
  const [loading, setLoading] = useState(true);

  const loadSnippets = () => {
    setLoading(true);
    snippetService.getAllSnippets().then(data => {
      setSnippets(data);
      setLoading(false);
    });
  };

  useEffect(() => {
    loadSnippets();
  }, []);

  return (
    <div className="flex flex-col h-full space-y-6">
      <div className="flex justify-between items-start">
        <PageHeader 
          title="Snippet Library" 
          description="Manage and optimize your reusable message components"
        />
        <Button className="gap-2">
          <Plus className="w-4 h-4" />
          New Snippet
        </Button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {loading ? (
          <div className="col-span-full p-8 text-center text-content-muted">Loading snippets...</div>
        ) : snippets.length === 0 ? (
          <div className="col-span-full p-8 text-center text-content-muted">No snippets found.</div>
        ) : (
          snippets.map((snippet) => (
            <Card key={snippet.id} className="flex flex-col">
              <div className="flex justify-between items-start p-4 border-b border-border">
                <div>
                  <h3 className="font-medium text-content">{snippet.name}</h3>
                  <div className="flex gap-2 mt-1">
                    <StatusBadge status="neutral" label={snippet.purpose} />
                    <StatusBadge 
                      status={snippet.status === 'approved' ? 'success' : snippet.status === 'draft' ? 'warning' : 'danger'} 
                      label={snippet.status} 
                    />
                  </div>
                </div>
                <Button variant="tertiary" size="sm" className="h-8 w-8 p-0">
                  <Edit2 className="w-4 h-4 text-content-muted" />
                </Button>
              </div>
              
              <div className="p-4 flex-1">
                <div className="mb-2">
                  <StatusBadge 
                    status={snippet.performance?.significance === 'Statistically significant' ? 'success' : 'neutral'} 
                    label={snippet.performance?.significance || 'Insufficient data'} 
                  />
                </div>
                <p className="text-small text-content-muted whitespace-pre-wrap font-mono bg-surface-secondary p-3 rounded-md border border-border/50">
                  {snippet.text}
                </p>
                
                {snippet.contexts && Object.keys(snippet.contexts).length > 0 && (
                  <div className="mt-4">
                    <span className="text-metadata text-content-tertiary block mb-1">Contexts</span>
                    <div className="flex flex-wrap gap-1">
                      {snippet.contexts.industries?.map(ind => (
                        <span key={ind} className="px-2 py-0.5 bg-semantic-info/10 text-semantic-info text-metadata rounded-md">
                          {ind}
                        </span>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              <div className="p-4 border-t border-border bg-surface-secondary/30 grid grid-cols-4 gap-2 text-center divide-x divide-border">
                <div className="flex flex-col">
                  <span className="text-h4 font-medium text-content">{snippet.performance?.uses || 0}</span>
                  <span className="text-metadata text-content-tertiary">Uses</span>
                </div>
                <div className="flex flex-col">
                  <span className="text-h4 font-medium text-content">{snippet.performance?.replies || 0}</span>
                  <span className="text-metadata text-content-tertiary">Replies</span>
                </div>
                <div className="flex flex-col">
                  <span className="text-h4 font-medium text-semantic-success">{snippet.performance?.positiveReplies || 0}</span>
                  <span className="text-metadata text-content-tertiary">Positives</span>
                </div>
                <div className="flex flex-col">
                  <span className="text-h4 font-medium text-semantic-info">{snippet.performance?.callsBooked || 0}</span>
                  <span className="text-metadata text-content-tertiary">Booked</span>
                </div>
              </div>
            </Card>
          ))
        )}
      </div>
    </div>
  );
}
