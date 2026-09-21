import { useState, useEffect } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { icpSegmentService, sourcingService } from '@/services';
import { ICPSegment, Prospect } from '@/data/mock';
import { PageHeader } from '@/components/ui/PageHeader';
import { Card } from '@/components/ui/Layout';
import { Button } from '@/components/ui/Button';
import { Select } from '@/components/ui/Select';
import { Checkbox } from '@/components/ui/Checkbox';

export function Sourcing() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const initialSegmentId = searchParams.get('segmentId');

  const [segments, setSegments] = useState<ICPSegment[]>([]);
  const [selectedSegmentId, setSelectedSegmentId] = useState<string>(initialSegmentId || '');
  
  const providers = sourcingService.getProviders();
  const [selectedProviderId, setSelectedProviderId] = useState<string>(providers[0]?.id || 'mock');
  const selectedProvider = providers.find(p => p.id === selectedProviderId);

  const [step, setStep] = useState<'select' | 'sourcing' | 'review' | 'done'>('select');
  const [foundProspects, setFoundProspects] = useState<Prospect[]>([]);
  const [selectedToImport, setSelectedToImport] = useState<Set<string>>(new Set());
  const [duplicateIds, setDuplicateIds] = useState<Set<string>>(new Set());
  const [error, setError] = useState<string | null>(null);
  const [linkedinHealth, setLinkedinHealth] = useState<string | null>(null);
  
  const [apiKey, setApiKey] = useState('');
  const [isConfiguring, setIsConfiguring] = useState(false);

  useEffect(() => {
    icpSegmentService.getAllSegments().then(segs => {
      setSegments(segs);
      if (segs.length > 0 && !selectedSegmentId) {
        setSelectedSegmentId(segs[0].id);
      }
    });
    
    // Load existing API key if present
    if (typeof window !== 'undefined' && (window as any).electronAPI) {
       (window as any).electronAPI.storeGetSecure( 'GOOGLE_PLACES_API_KEY').then((key: string) => {
         if (key) setApiKey(key);
       });
    } else {
       const key = localStorage.getItem('GOOGLE_PLACES_API_KEY'); // DEV ONLY FALLBACK
       if (key) setApiKey(key);
    }
  }, []);

  const handleSaveConfig = async () => {
    if (typeof window !== 'undefined' && (window as any).electronAPI) {
       await (window as any).electronAPI.storeSetSecure( 'GOOGLE_PLACES_API_KEY', apiKey);
    } else {
       localStorage.setItem('GOOGLE_PLACES_API_KEY', apiKey);
    }
    setIsConfiguring(false);
  };

  const handleStartSourcing = async () => {
    if (!selectedSegmentId || !selectedProviderId) return;
    setStep('sourcing');
    setError(null);
    
    try {
      if (selectedProviderId === 'linkedin') {
        const res = await sourcingService.runLinkedInSearch(selectedSegmentId);
        setLinkedinHealth(res.health);
        
        if (res.health !== 'ready') {
           if (res.errorReason) {
             setError(`LinkedIn browser could not be started: ${res.errorReason}`);
           } else if (res.health === 'login_required') {
             setError(`LinkedIn is open in the Handshake browser. Sign in there, then continue.`);
           } else if (res.health === 'challenge') {
             setError(`LinkedIn requires a security check (CAPTCHA). Please resolve it in the visible browser window, then click Check LinkedIn Connection again.`);
           } else if (res.health === 'restricted') {
             setError(`LinkedIn account restricted. Please resolve it in the visible browser window.`);
           } else {
             setError(`LinkedIn Sourcing Stopped: Browser returned health state '${res.health}'.`);
           }
           setStep('select');
           return;
        }

        const all = [...res.newProspects, ...res.duplicateProspects];
        setFoundProspects(all);
        setDuplicateIds(new Set(res.duplicateProspects.map(d => d.id)));
        setSelectedToImport(new Set(res.newProspects.map(u => u.id)));
        setStep('review');
        return;
      }
      
      const raw = await sourcingService.runSourcing(selectedSegmentId, selectedProviderId);
      const { unique, duplicates } = await sourcingService.deduplicate(raw);
      
      const all = [...unique, ...duplicates];
      setFoundProspects(all);
      setDuplicateIds(new Set(duplicates.map(d => d.id)));
      
      // Auto-select unique ones
      setSelectedToImport(new Set(unique.map(u => u.id)));
      setStep('review');
    } catch (err: any) {
      console.error(err);
      setError(err.message);
      setStep('select');
    }
  };

  const handleToggleSelect = (id: string) => {
    setSelectedToImport(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleImport = async () => {
    const toImport = foundProspects.filter(p => selectedToImport.has(p.id));
    await sourcingService.importProspects(toImport);
    setStep('done');
  };

  if (step === 'sourcing') {
    return (
      <div className="h-full flex flex-col items-center justify-center animate-in fade-in">
        <div className="w-16 h-16 border-4 border-surface-secondary border-t-content rounded-full animate-spin mb-6" />
        <h2 className="text-page-title mb-2 text-content">Searching {selectedProvider?.name}...</h2>
        <p className="text-body text-content-muted max-w-md text-center">
          Applying your hard filters and executing queries. This usually takes a moment.
        </p>
      </div>
    );
  }

  if (step === 'review') {
    return (
      <div className="h-full flex flex-col max-w-5xl animate-in fade-in slide-in-from-bottom-2">
        <PageHeader 
          title="Review Discovered Organizations" 
          description={`Found ${foundProspects.length} results. ${duplicateIds.size} were flagged as duplicates.`}
        />

        <Card className="flex-1 overflow-hidden mt-6 flex flex-col">
          <div className="w-full overflow-y-auto">
            <table className="w-full text-left text-small">
              <thead>
                <tr className="border-b border-border bg-surface-secondary/50">
                  <th className="px-6 py-3 w-12"></th>
                  <th className="px-6 py-3 font-medium text-content-muted">Organization</th>
                  <th className="px-6 py-3 font-medium text-content-muted">Location</th>
                  <th className="px-6 py-3 font-medium text-content-muted">Source</th>
                  <th className="px-6 py-3 font-medium text-content-muted">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {foundProspects.map((p) => {
                  const isDupe = duplicateIds.has(p.id);
                  const isSelected = selectedToImport.has(p.id);
                  
                  return (
                    <tr key={p.id} className={`hover:bg-surface-hover/50 transition-colors ${isDupe ? 'opacity-60' : ''}`}>
                      <td className="px-6 py-4">
                        <Checkbox 
                          label=""
                          checked={isSelected}
                          onChange={() => handleToggleSelect(p.id)}
                        />
                      </td>
                      <td className="px-6 py-4 font-medium text-content">
                        {p.company}
                        {p.domain && <span className="block text-content-tertiary text-xs mt-0.5">{p.domain}</span>}
                        {!p.name && <span className="block text-content-tertiary text-xs mt-0.5 italic">Decision maker not discovered</span>}
                      </td>
                      <td className="px-6 py-4 text-content-muted">{p.location || 'Unknown'}</td>
                      <td className="px-6 py-4 text-content-muted">
                         {p.provenance?.provider === 'mock' ? 'Mock Data' : (
                           p.provenance?.sourceUrl ? (
                             <a href={p.provenance.sourceUrl} target="_blank" rel="noreferrer" className="text-semantic-info hover:underline">
                               {p.provenance.provider}
                             </a>
                           ) : p.provenance?.provider
                         )}
                      </td>
                      <td className="px-6 py-4">
                        {isDupe ? (
                          <span className="text-semantic-danger font-medium">Duplicate</span>
                        ) : (
                          <span className="text-semantic-success font-medium">New match</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <div className="border-t border-border p-4 bg-surface-secondary/30 flex justify-between items-center">
            <span className="text-small text-content-muted">
              {selectedToImport.size} selected for import
            </span>
            <Button onClick={handleImport} disabled={selectedToImport.size === 0}>
              Import {selectedToImport.size} organizations
            </Button>
          </div>
        </Card>
      </div>
    );
  }

  if (step === 'done') {
    return (
      <div className="h-full flex flex-col items-center justify-center animate-in zoom-in-95">
        <div className="w-16 h-16 bg-semantic-success/20 text-semantic-success rounded-full flex items-center justify-center mb-6 text-2xl font-bold">âœ“</div>
        <h2 className="text-page-title mb-2 text-content">Import Complete</h2>
        <p className="text-body text-content-muted max-w-md text-center mb-8">
          {selectedToImport.size} organizations have been imported into your workspace for qualification.
        </p>
        <Button onClick={() => navigate('/prospects')} size="lg">View Prospects</Button>
      </div>
    );
  }

  // select step
  return (
    <div className="max-w-2xl">
      <PageHeader 
        title="Source Organizations" 
        description="Select an ICP segment and data provider to discover organizations."
      />

      {error && (
        <div className="mt-8 mb-6 p-4 rounded-md border border-semantic-danger/20 bg-semantic-danger/10 text-semantic-danger text-small">
          <h3 className="font-semibold mb-1">Sourcing Error</h3>
          <p>{error}</p>
        </div>
      )}

      {selectedProvider?.isMock && (
        <div className="mt-8 mb-6 p-4 rounded-md border border-semantic-warning/20 bg-semantic-warning/10 text-semantic-warning text-small">
          <h3 className="font-semibold mb-1">Development Simulation</h3>
          <p>Real sourcing is not selected. These results will be simulated dummy data.</p>
        </div>
      )}

      {!selectedProvider?.isMock && selectedProvider?.id === 'google_places' && (
        <div className="mt-8 mb-6 p-4 rounded-md border border-semantic-success/20 bg-semantic-success/10 text-semantic-success text-small">
          <h3 className="font-semibold mb-1">Real Sourcing Active</h3>
          <p>Executing live queries against Google Places API to discover organizations matching your ICP.</p>
        </div>
      )}

      {selectedProviderId === 'linkedin' && (
        <div className="mt-8 mb-6 p-4 rounded-md border border-semantic-info/20 bg-semantic-info/10 text-semantic-info text-small">
          <h3 className="font-semibold mb-1">Real LinkedIn Sourcing Active</h3>
          <p>Executing a live, read-only search using the visible Playwright browser. Results are deduplicated and evidence-backed.</p>
        </div>
      )}

      <Card className="p-8 border border-border">
        <div className="mb-6 grid grid-cols-2 gap-4">
          <div>
            <label className="block text-small font-medium text-content mb-2">ICP Segment</label>
            <Select 
              value={selectedSegmentId} 
              onChange={e => setSelectedSegmentId(e.target.value)}
              options={segments.map(s => ({ label: s.name, value: s.id }))}
            />
          </div>
          <div>
            <label className="block text-small font-medium text-content mb-2">Data Provider</label>
            <Select 
              value={selectedProviderId} 
              onChange={e => {
                setSelectedProviderId(e.target.value);
                if (e.target.value === 'google_places' && !apiKey) {
                   setIsConfiguring(true);
                }
              }}
              options={providers.map(p => ({ label: p.name, value: p.id }))}
            />
          </div>
        </div>

        {selectedProviderId === 'google_places' && isConfiguring && (
          <div className="mb-6 p-4 bg-surface-secondary/50 rounded-md border border-border/50">
            <label className="block text-small font-medium text-content mb-2">Google Places API Key</label><p className="text-xs text-content-muted mb-3">Requires a Google Cloud project with the Places API (v1) enabled. Key is stored securely via OS Keychain.</p>
            <input 
              type="password" 
              value={apiKey} 
              onChange={e => setApiKey(e.target.value)} 
              className="w-full bg-surface border border-border rounded-md px-3 py-2 text-sm focus:outline-none focus:border-content transition-colors mb-3"
              placeholder="AIzaSy..."
            />
            <div className="flex justify-end space-x-2">
              <Button variant="secondary" size="sm" onClick={() => setIsConfiguring(false)}>Cancel</Button>
              <Button size="sm" onClick={handleSaveConfig} disabled={!apiKey}>Save Key</Button>
            </div>
          </div>
        )}

        {selectedProviderId === 'google_places' && !isConfiguring && (
          <div className="mb-6 flex justify-between items-center text-sm">
             <span className="text-content-muted">
                {apiKey ? 'âœ“ API Key configured' : 'âš  API Key missing'}
             </span>
             <button className="text-semantic-info hover:underline" onClick={() => setIsConfiguring(true)}>Configure</button>
          </div>
        )}

        <Button 
            onClick={handleStartSourcing} 
            disabled={!selectedSegmentId || segments.length === 0 || (selectedProviderId === 'google_places' && !apiKey)}
            className="w-full"
          >
            {selectedProviderId === 'linkedin' 
              ? (linkedinHealth === 'login_required' || linkedinHealth === 'challenge' 
                  ? 'Check LinkedIn Connection & Search' 
                  : 'Run Search via LinkedIn') 
              : (selectedProvider?.isMock ? 'Start Sourcing (Simulation)' : `Run Search via ${selectedProvider?.name}`)}
          </Button>
      </Card>
    </div>
  );
}
