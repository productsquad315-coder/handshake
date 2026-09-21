import { useEffect, useState } from 'react';
import { experimentService } from '@/services';
import { Experiment } from '@/data/mock';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { Beaker } from 'lucide-react';

export function Experiments() {
  const [experiments, setExperiments] = useState<Experiment[]>([]);

  useEffect(() => {
    load();
  }, []);

  const load = async () => {
    const exps = await experimentService.getExperiments();
    const hydrated = await Promise.all(exps.map(e => experimentService.hydrateExperimentPerformance(e)));
    setExperiments(hydrated);
  };

  if (experiments.length === 0) {
    return (
      <div className="p-8">
        <h1 className="text-xl font-medium mb-2">Experiments</h1>
        <div className="text-center p-12 bg-surface border border-border/50 rounded-lg mt-8">
          <Beaker className="w-12 h-12 text-content-muted mx-auto mb-4" />
          <h2 className="text-lg font-medium text-content mb-2">Nothing is being tested yet.</h2>
          <p className="text-content-muted">Create an experiment when you have two approaches worth comparing.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="p-8">
      <div className="flex justify-between items-center mb-8">
        <h1 className="text-xl font-medium text-content">Experiments</h1>
      </div>
      <div className="grid gap-6">
        {experiments.map(exp => (
          <div key={exp.id} className="bg-surface border border-border/50 rounded-lg p-6">
            <div className="flex justify-between items-start mb-6">
              <div>
                <h2 className="text-lg font-medium text-content">{exp.name}</h2>
                <p className="text-small text-content-muted">{exp.description}</p>
              </div>
              <StatusBadge status={exp.status === 'running' ? 'success' : 'neutral'} label={exp.status} />
            </div>
            
            <div className="grid gap-4">
              {exp.variants.map((v: any) => (
                <div key={v.id} className="bg-surface-secondary p-4 rounded-md border border-border/50">
                  <div className="flex justify-between items-center mb-2">
                    <span className="font-medium">{v.name}</span>
                    <span className="text-small text-content-muted">{v.performance.assigned} / {exp.minimumSampleSize}</span>
                  </div>
                  {v.performance.assigned > 0 ? (
                    <div className="text-small text-content-muted">
                      {v.performance.executed} executed • {v.performance.accepted} accepted • {v.performance.replies} replies
                    </div>
                  ) : (
                    <div className="text-small text-content-muted">Waiting for outcomes.</div>
                  )}
                </div>
              ))}
            </div>

            <div className="mt-4 pt-4 border-t border-border/50 text-small text-content-muted text-center">
              {exp.variants.some((v: any) => v.performance.assigned >= 40) 
                ? 'Comparison eligible.' 
                : 'Still collecting evidence.'}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
