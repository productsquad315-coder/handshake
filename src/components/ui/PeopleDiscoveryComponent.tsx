import { useState, useEffect } from 'react';
import { Prospect, PersonCandidate } from '@/data/mock';
import { Button } from '@/components/ui/Button';
import { PublicWebsitePeopleDiscoveryProvider } from '@/services/providers/PublicWebsitePeopleDiscoveryProvider';
import { LinkedInPeopleDiscoveryProvider } from '@/services/providers/LinkedInPeopleDiscoveryProvider';
import { prospectRepository, messageInvalidator } from '@/services';

interface Props {
  prospect: Prospect;
  onUpdate: (updated: Prospect) => void;
}

export function PeopleDiscoveryComponent({ prospect, onUpdate }: Props) {
  const [candidates, setCandidates] = useState<PersonCandidate[]>(prospect.candidates || []);
  const [status, setStatus] = useState<'Not discovered' | 'Discovering' | 'Candidates found' | 'Selected'>(
    prospect.selectedDecisionMaker ? 'Selected' : (candidates.length > 0 ? 'Candidates found' : 'Not discovered')
  );
  
  const [isManual, setIsManual] = useState(false);
  const [manualName, setManualName] = useState('');
  const [manualTitle, setManualTitle] = useState('');
  const [manualUrl, setManualUrl] = useState('');

  useEffect(() => {
    setCandidates(prospect.candidates || []);
    setStatus(prospect.selectedDecisionMaker ? 'Selected' : ((prospect.candidates && prospect.candidates.length > 0) ? 'Candidates found' : 'Not discovered'));
  }, [prospect]);

  const handleDiscover = async () => {
    setStatus('Discovering');
    let newCandidates: any[] = [];
    
    // First try LinkedIn if it's a LinkedIn-sourced organization
    if (prospect.provenance?.provider === 'linkedin' || prospect.enrichmentData?.linkedInUrl) {
      const liProvider = new LinkedInPeopleDiscoveryProvider();
      newCandidates = await liProvider.discoverPeople(prospect);
    }
    
    // Fallback to website discovery if no candidates found and website exists
    if (newCandidates.length === 0 && prospect.provenance?.sourceUrl && prospect.provenance.provider !== 'linkedin') {
      const provider = new PublicWebsitePeopleDiscoveryProvider();
      newCandidates = await provider.discoverPeople(prospect);
    }
    
    setCandidates(newCandidates);
    
    const updated = { ...prospect, candidates: newCandidates };
    await prospectRepository.saveProspects([updated]);
    onUpdate(updated);

    setStatus(newCandidates.length > 0 ? 'Candidates found' : 'Not discovered');
  };

  const handleSelect = async (candidate: PersonCandidate) => {
    candidate.status = 'selected';
    const updated = { ...prospect, selectedDecisionMaker: candidate };
    await prospectRepository.saveProspects([updated]);
    await messageInvalidator.invalidateIfStale(updated.id, updated.selectedDecisionMaker?.id, updated.selectedContact?.id);
    onUpdate(updated);
    setStatus('Selected');
  };

  const handleManualAdd = async () => {
    if (!manualName || !manualTitle) return;
    
    const candidate: PersonCandidate = {
      id: crypto.randomUUID(),
      prospectId: prospect.id,
      fullName: manualName,
      title: manualTitle,
      roleCategory: 'unknown',
      organizationName: prospect.company,
      evidence: {
        sourceUrl: manualUrl || undefined,
        sourceType: 'Manual Entry',
        excerpt: 'User explicitly entered this candidate',
        retrievedAt: new Date().toISOString()
      },
      provider: 'manual',
      confidence: 'unknown',
      discoveredAt: new Date().toISOString(),
      status: 'discovered'
    };

    const newCandidates = [...candidates, candidate];
    setCandidates(newCandidates);
    
    const updated = { ...prospect, candidates: newCandidates };
    await prospectRepository.saveProspects([updated]);
    onUpdate(updated);
    
    setIsManual(false);
    setManualName('');
    setManualTitle('');
    setManualUrl('');
    setStatus('Candidates found');
  };

  return (
    <div className="mb-8 p-6 bg-surface rounded-md border border-border shadow-sm">
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-h4 font-medium text-content">Decision Makers</h3>
        <div className="flex gap-2">
          {status !== 'Selected' && (
            <>
              <Button size="sm" variant="secondary" onClick={() => setIsManual(!isManual)}>Manual Add</Button>
              <Button size="sm" onClick={handleDiscover} disabled={status === 'Discovering' || (!prospect.provenance?.sourceUrl && !prospect.enrichmentData?.linkedInUrl)}>
                {status === 'Discovering' ? 'Finding public evidence...' : 'Auto Discover'}
              </Button>
            </>
          )}
        </div>
      </div>

      {(!prospect.provenance?.sourceUrl && !prospect.enrichmentData?.linkedInUrl) && status !== 'Selected' && (
        <p className="text-sm text-content-muted mb-4">
          No website or LinkedIn available for auto-discovery. Manual entry required.
        </p>
      )}

      {isManual && (
        <div className="mb-4 p-4 border border-border rounded bg-surface-secondary/50">
          <h4 className="text-sm font-medium mb-2">Manual Person Import</h4>
          <div className="flex flex-col gap-3">
            <input 
              type="text" 
              placeholder="Full Name" 
              className="px-3 py-2 text-sm border border-border rounded"
              value={manualName} onChange={e => setManualName(e.target.value)} 
            />
            <input 
              type="text" 
              placeholder="Title" 
              className="px-3 py-2 text-sm border border-border rounded"
              value={manualTitle} onChange={e => setManualTitle(e.target.value)} 
            />
            <input 
              type="text" 
              placeholder="Source URL (Optional)" 
              className="px-3 py-2 text-sm border border-border rounded"
              value={manualUrl} onChange={e => setManualUrl(e.target.value)} 
            />
            <div className="flex gap-2 justify-end">
              <Button size="sm" variant="secondary" onClick={() => setIsManual(false)}>Cancel</Button>
              <Button size="sm" onClick={handleManualAdd} disabled={!manualName || !manualTitle}>Save Candidate</Button>
            </div>
          </div>
        </div>
      )}

      {status === 'Not discovered' && !isManual && (
        <p className="text-sm text-content-tertiary italic">Decision maker not discovered</p>
      )}

      {status === 'Discovering' && (
        <p className="text-sm text-content-muted">Scanning website for evidence...</p>
      )}

      {status === 'Candidates found' && (
        <div className="flex flex-col gap-4">
          {candidates.map(c => (
            <div key={c.id} className="p-4 border border-border rounded-md bg-surface flex flex-col gap-2">
              <div className="flex justify-between items-start">
                <div>
                  <div className="font-medium text-content">{c.fullName}</div>
                  <div className="text-sm text-content-muted">{c.title} <span className="text-metadata text-content-tertiary mx-1">•</span> {c.roleCategory}</div>
                </div>
                <Button size="sm" onClick={() => handleSelect(c)}>Select</Button>
              </div>
              <div className="mt-2 text-sm bg-surface-secondary p-3 rounded border border-border/50">
                <div className="text-metadata text-content-tertiary mb-1 uppercase tracking-wider">Evidence ({c.confidence} confidence)</div>
                <div className="text-content italic font-serif">"{c.evidence.excerpt}"</div>
                <div className="mt-1 flex justify-between items-center text-xs text-content-tertiary">
                   <span>Source: {c.evidence.sourceType} {c.evidence.sourceUrl ? '(' + c.evidence.sourceUrl + ')' : ''}</span>
                   <span>Provider: {c.provider}</span>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {status === 'Selected' && prospect.selectedDecisionMaker && (
        <div className="p-4 border border-semantic-success/30 rounded-md bg-semantic-success/5 flex flex-col gap-2">
          <div className="flex justify-between items-start">
             <div>
               <div className="text-xs font-semibold text-semantic-success uppercase mb-1">Selected Decision Maker</div>
               <div className="font-medium text-content">{prospect.selectedDecisionMaker.fullName}</div>
               <div className="text-sm text-content-muted">{prospect.selectedDecisionMaker.title} <span className="text-metadata text-content-tertiary mx-1">•</span> {prospect.selectedDecisionMaker.roleCategory}</div>
             </div>
             <Button size="sm" variant="secondary" onClick={() => {
                const updated = { ...prospect, selectedDecisionMaker: undefined };
                prospectRepository.saveProspects([updated]).then(() => messageInvalidator.invalidateIfStale(updated.id, undefined, updated.selectedContact?.id)).then(() => onUpdate(updated));
             }}>Change</Button>
          </div>
          <div className="mt-2 text-sm bg-surface p-3 rounded border border-border/50 shadow-sm">
             <div className="text-metadata text-content-tertiary mb-1 uppercase tracking-wider">Evidence</div>
             <div className="text-content italic font-serif">"{prospect.selectedDecisionMaker.evidence.excerpt}"</div>
             <div className="mt-1 text-xs text-content-tertiary">Source: {prospect.selectedDecisionMaker.evidence.sourceUrl || prospect.selectedDecisionMaker.evidence.sourceType}</div>
          </div>
        </div>
      )}
    </div>
  );
}
