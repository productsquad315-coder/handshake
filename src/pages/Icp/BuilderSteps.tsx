import { ICPSegment, ICPHardFilter, ICPScoringSignal } from '@/data/mock';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Textarea } from '@/components/ui/Textarea';
import { Select } from '@/components/ui/Select';
import { Card } from '@/components/ui/Layout';
import { TagInput } from '@/components/ui/TagInput';
import { useProfileStatus } from '@/hooks/useProfileStatus';

interface StepProps {
  data: Partial<ICPSegment>;
  updateData: (updates: Partial<ICPSegment> | ((prev: Partial<ICPSegment>) => Partial<ICPSegment>)) => void;
  onNext: () => void;
  onPrev: () => void;
  error?: string | null;
}

export function DefinitionStep({ data, updateData, onNext, error }: StepProps) {
  return (
    <div className="animate-in fade-in slide-in-from-bottom-2 duration-300">
      <div className="mb-8">
        <h2 className="text-page-title mb-2">Define your segment</h2>
        <p className="text-body text-content-muted">Give this segment a clear name and a brief description of who it targets.</p>
      </div>
      <div className="space-y-6">
        <div>
          <label className="block text-small font-medium text-content mb-1.5">Segment name <span className="text-content-tertiary font-normal">(Required)</span></label>
          <Input 
            value={data.name || ''} 
            onChange={e => updateData({ name: e.target.value })} 
            placeholder="e.g. B2B SaaS Founders (Seed to Series A)" 
          />
        </div>
        <div>
          <label className="block text-small font-medium text-content mb-1.5">Description <span className="text-content-tertiary font-normal">(Optional)</span></label>
          <Textarea 
            value={data.description || ''} 
            onChange={e => updateData({ description: e.target.value })} 
            placeholder="Briefly describe the persona and why they are a fit for your offer..." 
            rows={3}
          />
        </div>
      </div>
      {error && <div className="text-semantic-danger text-small mt-4">{error}</div>}
      <div className="mt-8 pt-6 border-t border-border flex items-center justify-end">
        <Button onClick={onNext}>Continue</Button>
      </div>
    </div>
  );
}

export function HardFiltersStep({ data, updateData, onNext, onPrev, error }: StepProps) {
  const filters = data.hardFilters || [];
  
  const addFilter = () => {
    updateData({
      hardFilters: [...filters, { id: crypto.randomUUID(), field: '', condition: 'includes', value: '' }]
    });
  };

  const removeFilter = (id: string) => {
    updateData({ hardFilters: filters.filter(f => f.id !== id) });
  };

  const updateFilter = (id: string, updates: Partial<ICPHardFilter>) => {
    updateData({
      hardFilters: filters.map(f => f.id === id ? { ...f, ...updates } : f)
    });
  };

  return (
    <div className="animate-in fade-in slide-in-from-bottom-2 duration-300">
      <div className="mb-8">
        <h2 className="text-page-title mb-2">Hard Filters</h2>
        <p className="text-body text-content-muted">These are non-negotiable boolean rules. A prospect MUST pass these to enter this segment. (Minimum 3 required)</p>
      </div>
      
      <div className="space-y-4 mb-6">
        {filters.map((f) => (
          <div key={f.id} className="flex gap-3 items-start">
            <div className="flex-1">
              <Input value={f.field} onChange={e => updateFilter(f.id, { field: e.target.value })} placeholder="Field (e.g. Industry)" />
            </div>
            <div className="w-32">
              <Select 
                value={f.condition} 
                onChange={e => updateFilter(f.id, { condition: e.target.value as any })}
                options={[
                  { label: 'Includes', value: 'includes' },
                  { label: 'Excludes', value: 'excludes' },
                  { label: 'Equals', value: 'equals' },
                  { label: 'Range', value: 'range' },
                  { label: 'Custom', value: 'custom' }
                ]}
              />
            </div>
            <div className="flex-1">
              <Input value={f.value} onChange={e => updateFilter(f.id, { value: e.target.value })} placeholder="Value (e.g. Software)" />
            </div>
            <Button variant="tertiary" onClick={() => removeFilter(f.id)} className="text-content-muted hover:text-semantic-danger px-2">×</Button>
          </div>
        ))}
        {filters.length === 0 && (
          <div className="text-center p-8 border border-dashed border-border rounded-md text-content-muted text-small">
            No hard filters defined yet.
          </div>
        )}
      </div>

      <Button variant="secondary" onClick={addFilter} className="w-full border-dashed">+ Add hard filter</Button>

      {error && <div className="text-semantic-danger text-small mt-4">{error}</div>}
      <div className="mt-8 pt-6 border-t border-border flex items-center justify-between">
        <Button variant="secondary" onClick={onPrev}>Back</Button>
        <Button onClick={onNext}>Continue</Button>
      </div>
    </div>
  );
}

export function ScoringRubricStep({ data, updateData, onNext, onPrev, error }: StepProps) {
  const rubric = data.scoringRubric || [];

  const addSignal = () => {
    updateData({
      scoringRubric: [...rubric, { id: crypto.randomUUID(), description: '', weight: 'medium' }]
    });
  };

  const updateSignal = (id: string, updates: Partial<ICPScoringSignal>) => {
    updateData({
      scoringRubric: rubric.map(s => s.id === id ? { ...s, ...updates } : s)
    });
  };

  const removeSignal = (id: string) => {
    updateData({ scoringRubric: rubric.filter(s => s.id !== id) });
  };

  return (
    <div className="animate-in fade-in slide-in-from-bottom-2 duration-300">
      <div className="mb-8">
        <h2 className="text-page-title mb-2">Scoring Rubric</h2>
        <p className="text-body text-content-muted">Define soft signals that increase a prospect's fit score (0-100). These aren't dealbreakers, but they prioritize the best leads.</p>
      </div>

      <div className="space-y-4 mb-6">
        {rubric.map(s => (
          <div key={s.id} className="flex gap-3 items-start">
            <div className="flex-1">
              <Input value={s.description} onChange={e => updateSignal(s.id, { description: e.target.value })} placeholder="Signal (e.g. Recently raised funding)" />
            </div>
            <div className="w-32">
              <Select 
                value={s.weight} 
                onChange={e => updateSignal(s.id, { weight: e.target.value as any })}
                options={[
                  { label: 'Low Impact', value: 'low' },
                  { label: 'Medium Impact', value: 'medium' },
                  { label: 'High Impact', value: 'high' }
                ]}
              />
            </div>
            <Button variant="tertiary" onClick={() => removeSignal(s.id)} className="text-content-muted hover:text-semantic-danger px-2">×</Button>
          </div>
        ))}
      </div>

      <Button variant="secondary" onClick={addSignal} className="w-full border-dashed">+ Add scoring signal</Button>

      {error && <div className="text-semantic-danger text-small mt-4">{error}</div>}
      <div className="mt-8 pt-6 border-t border-border flex items-center justify-between">
        <Button variant="secondary" onClick={onPrev}>Back</Button>
        <Button onClick={onNext}>Continue</Button>
      </div>
    </div>
  );
}

export function EvidenceStep({ onNext, onPrev, error }: StepProps) {
  // In a real app we'd fetch the BrandProfile here to list its case studies.
  // For the sake of the UX mockup, we'll simulate an empty state or generic toggle.
  const profileStatus = useProfileStatus();
  
  return (
    <div className="animate-in fade-in slide-in-from-bottom-2 duration-300">
      <div className="mb-8">
        <h2 className="text-page-title mb-2">Evidence Mapping</h2>
        <p className="text-body text-content-muted">Which case studies from your BrandProfile are most relevant to this segment?</p>
      </div>

      <Card className="p-6 bg-surface-secondary/30 border-dashed border-border flex flex-col items-center justify-center text-center">
        <p className="text-small text-content-muted mb-4">
          Normally, your BrandProfile case studies would appear here to be mapped to this segment.
          (Assuming BrandProfile is complete: {profileStatus?.isComplete ? 'Yes' : 'No'})
        </p>
        <p className="text-small text-content-tertiary">
          (This will be fully implemented when the Evidence Engine is built.)
        </p>
      </Card>

      {error && <div className="text-semantic-danger text-small mt-4">{error}</div>}
      <div className="mt-8 pt-6 border-t border-border flex items-center justify-between">
        <Button variant="secondary" onClick={onPrev}>Back</Button>
        <Button onClick={onNext}>Continue</Button>
      </div>
    </div>
  );
}

export function SearchSpecStep({ data, updateData, onNext, onPrev, error }: StepProps) {
  const geo = data.geography;
  let geoText = '';
  if (geo && (geo.countries.length > 0 || geo.regions.length > 0 || geo.cities.length > 0)) {
    const locations = [...geo.countries, ...geo.regions, ...geo.cities].join(', ');
    geoText = geo.mode === 'include' 
      ? `(Targeting: ${locations})\n\n`
      : `(Excluding: ${locations})\n\n`;
  }

  return (
    <div className="animate-in fade-in slide-in-from-bottom-2 duration-300">
      <div className="mb-8">
        <h2 className="text-page-title mb-2">Search Specification</h2>
        <p className="text-body text-content-muted">Provide plain English instructions to the sourcing agent on how to find these prospects.</p>
      </div>

      <div className="bg-surface-secondary p-4 rounded-md border border-border mb-4 text-small text-content">
        <strong>Geography Constraints:</strong> {geoText ? geoText.trim() : 'None specified.'}
      </div>

      <div>
        <Textarea 
          value={data.searchSpecification || ''} 
          onChange={e => updateData({ searchSpecification: e.target.value })} 
          placeholder="e.g. Search for VP of Engineering or CTO at B2B SaaS companies. Exclude agencies or consulting firms..." 
          rows={6}
        />
      </div>

      {error && <div className="text-semantic-danger text-small mt-4">{error}</div>}
      <div className="mt-8 pt-6 border-t border-border flex items-center justify-between">
        <Button variant="secondary" onClick={onPrev}>Back</Button>
        <Button onClick={onNext}>Continue</Button>
      </div>
    </div>
  );
}

export function PreviewStep({ data, onNext, onPrev }: StepProps) {
  return (
    <div className="animate-in fade-in slide-in-from-bottom-2 duration-300">
      <div className="mb-8">
        <h2 className="text-page-title mb-2">Addressable Pool Preview</h2>
        <p className="text-body text-content-muted">A simulation of your target universe based on your hard filters.</p>
      </div>

      <Card className="p-8 text-center bg-surface-secondary/30">
        <div className="text-metadata text-content-tertiary uppercase tracking-wider mb-2">Estimated Total Addressable Market</div>
        <div className="text-display font-mono mb-4 text-content">14,250</div>
        <div className="text-small text-content-muted max-w-md mx-auto">
          Prospects match your {data.hardFilters?.length || 0} hard filters. The sourcing engine will prioritize them using your {data.scoringRubric?.length || 0} soft signals.
        </div>
      </Card>

      <div className="mt-8 pt-6 border-t border-border flex items-center justify-between">
        <Button variant="secondary" onClick={onPrev}>Back</Button>
        <Button onClick={onNext}>Continue</Button>
      </div>
    </div>
  );
}

export function ReviewStep({ data, onNext, onPrev, error }: StepProps) {
  return (
    <div className="animate-in fade-in slide-in-from-bottom-2 duration-300 pb-12">
      <div className="mb-8">
        <h2 className="text-page-title mb-2">Review Segment</h2>
        <p className="text-body text-content-muted">Confirm your ICP segment definition before saving.</p>
      </div>

      <div className="space-y-6">
        <Card className="p-6">
          <h3 className="text-section text-content mb-4">{data.name}</h3>
          <p className="text-small text-content-muted mb-4">{data.description || 'No description provided.'}</p>
          
          <div className="border-t border-border pt-4 mt-4">
            <h4 className="text-metadata text-content-tertiary uppercase mb-2">Hard Filters ({data.hardFilters?.length})</h4>
            <ul className="list-disc pl-5 text-small text-content space-y-1">
              {data.hardFilters?.map(f => (
                <li key={f.id}>{f.field} {f.condition} {f.value}</li>
              ))}
            </ul>
          </div>
          
          <div className="border-t border-border pt-4 mt-4">
            <h4 className="text-metadata text-content-tertiary uppercase mb-2">Scoring Rubric ({data.scoringRubric?.length})</h4>
            <ul className="list-disc pl-5 text-small text-content space-y-1">
              {data.scoringRubric?.map(s => (
                <li key={s.id}>{s.description} ({s.weight})</li>
              ))}
            </ul>
          </div>
        </Card>
      </div>

      {error && <div className="text-semantic-danger text-small mt-4">{error}</div>}
      <div className="mt-8 pt-6 border-t border-border flex items-center justify-between">
        <Button variant="secondary" onClick={onPrev}>Back</Button>
        <Button onClick={onNext}>Save Segment</Button>
      </div>
    </div>
  );
}
export function GeographyStep({ data, updateData, onNext, onPrev, error }: StepProps) {
  const geo = data.geography || { mode: 'include' as const, countries: [], regions: [], cities: [] };

  const updateGeo = (updates: Partial<typeof geo>) => {
    updateData(prev => {
      const prevGeo = prev.geography || { mode: 'include' as const, countries: [], regions: [], cities: [] };
      return { geography: { ...prevGeo, ...updates } };
    });
  };

  return (
    <div className="animate-in fade-in slide-in-from-bottom-2 duration-300">
      <div className="mb-8">
        <h2 className="text-page-title mb-2">Geography Requirements</h2>
        <p className="text-body text-content-muted">Specify target locations. Leave blank if geography doesn't matter.</p>
      </div>
      <div className="space-y-6">
        <div>
          <label className="block text-small font-medium text-content mb-1.5">Targeting Mode</label>
          <Select
            value={geo.mode}
            onChange={e => updateGeo({ mode: e.target.value as 'include' | 'exclude' })}
            options={[
              { value: 'include', label: 'Only include prospects in these locations' },
              { value: 'exclude', label: 'Exclude prospects in these locations' }
            ]}
          />
        </div>
        <div>
          <label className="block text-small font-medium text-content mb-1.5">Countries</label>
          <TagInput tags={geo.countries} onChange={tags => updateGeo({ countries: tags })} placeholder="Type country and press Enter..." />
        </div>
        <div>
          <label className="block text-small font-medium text-content mb-1.5">Regions / States / Provinces</label>
          <TagInput tags={geo.regions} onChange={tags => updateGeo({ regions: tags })} placeholder="Type region and press Enter..." />
        </div>
        <div>
          <label className="block text-small font-medium text-content mb-1.5">Cities / Metropolitan Areas</label>
          <TagInput tags={geo.cities} onChange={tags => updateGeo({ cities: tags })} placeholder="Type city and press Enter..." />
        </div>
      </div>
      {error && <div className="text-semantic-danger text-small mt-4">{error}</div>}
      <div className="mt-12 flex items-center justify-between pt-6 border-t border-border">
        <Button variant="secondary" onClick={onPrev}>Back</Button>
        <Button onClick={onNext}>Continue</Button>
      </div>
    </div>
  );
}
