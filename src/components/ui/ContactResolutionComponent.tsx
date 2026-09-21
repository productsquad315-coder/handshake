import { useState, useEffect } from 'react';
import { Prospect, ContactCandidate } from '@/data/mock';
import { Button } from '@/components/ui/Button';
import { PublicWebsiteContactProvider } from '@/services/providers/PublicWebsiteContactProvider';
import { ManualContactProvider } from '@/services/providers/ManualContactProvider';
import { prospectRepository, messageInvalidator } from '@/services';

interface Props {
  prospect: Prospect;
  onUpdate: (updated: Prospect) => void;
}

export function ContactResolutionComponent({ prospect, onUpdate }: Props) {
  const [contacts, setContacts] = useState<ContactCandidate[]>(prospect.contacts || []);
  const [isManual, setIsManual] = useState(false);
  const [manualType, setManualType] = useState<'email' | 'phone'>('email');
  const [manualValue, setManualValue] = useState('');
  const [manualAssignTo, setManualAssignTo] = useState<'person' | 'organization'>('person');
  const [isDiscovering, setIsDiscovering] = useState(false);

  useEffect(() => {
    setContacts(prospect.contacts || []);
  }, [prospect]);

  const handleDiscover = async () => {
    setIsDiscovering(true);
    const provider = new PublicWebsiteContactProvider();
    const newContacts = await provider.resolveContacts(prospect, prospect.selectedDecisionMaker);
    
    const existingValues = new Set(contacts.map(c => c.normalizedValue));
    const uniqueNew = newContacts.filter(c => !existingValues.has(c.normalizedValue));
    
    const updatedContacts = [...contacts, ...uniqueNew];
    setContacts(updatedContacts);
    
    const updated = { ...prospect, contacts: updatedContacts };
    await prospectRepository.saveProspects([updated]);
    onUpdate(updated);

    setIsDiscovering(false);
  };

  const handleManualAdd = async () => {
    if (!manualValue) return;
    
    const provider = new ManualContactProvider();
    const candidate = provider.createManualContact(
      prospect.id,
      manualAssignTo === 'person' && prospect.selectedDecisionMaker ? prospect.selectedDecisionMaker.id : undefined,
      manualType,
      manualValue,
      undefined
    );

    const updatedContacts = [...contacts, candidate];
    setContacts(updatedContacts);
    
    const updated = { ...prospect, contacts: updatedContacts };
    await prospectRepository.saveProspects([updated]);
    onUpdate(updated);
    
    setIsManual(false);
    setManualValue('');
  };

  const handleSelect = async (candidate: ContactCandidate) => {
    candidate.status = 'selected';
    const updated = { ...prospect, selectedContact: candidate, contacts: [...contacts] };
    await prospectRepository.saveProspects([updated]);
    await messageInvalidator.invalidateIfStale(updated.id, updated.selectedDecisionMaker?.id, updated.selectedContact?.id);
    onUpdate(updated);
  };

  const handleConfirm = async (candidate: ContactCandidate) => {
    candidate.verificationStatus = 'user_confirmed';
    const updated = { ...prospect, contacts: [...contacts] };
    await prospectRepository.saveProspects([updated]);
    onUpdate(updated);
  };

  const personContacts = contacts.filter(c => c.personId);
  const orgContacts = contacts.filter(c => !c.personId);

  return (
    <div className="mb-8 p-6 bg-surface rounded-md border border-border shadow-sm">
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-h4 font-medium text-content">Contact & Delivery</h3>
        <div className="flex gap-2">
          {!prospect.selectedContact && (
            <>
              <Button size="sm" variant="secondary" onClick={() => setIsManual(!isManual)}>Manual Add</Button>
              <Button size="sm" onClick={handleDiscover} disabled={isDiscovering || !prospect.provenance?.sourceUrl}>
                {isDiscovering ? 'Scanning...' : 'Auto Discover'}
              </Button>
            </>
          )}
        </div>
      </div>

      {!prospect.selectedDecisionMaker && (
        <div className="mb-4 p-3 bg-semantic-warning/10 border border-semantic-warning/30 rounded text-sm text-semantic-warning">
          Please select a Decision Maker first to assign personal contacts.
        </div>
      )}

      {isManual && (
        <div className="mb-4 p-4 border border-border rounded bg-surface-secondary/50">
          <h4 className="text-sm font-medium mb-2">Manual Contact Import</h4>
          <div className="flex flex-col gap-3">
            <select 
              className="px-3 py-2 text-sm border border-border rounded bg-surface"
              value={manualAssignTo} 
              onChange={e => setManualAssignTo(e.target.value as 'person' | 'organization')}
            >
              <option value="person" disabled={!prospect.selectedDecisionMaker}>
                Assign to Person ({prospect.selectedDecisionMaker?.fullName || 'None selected'})
              </option>
              <option value="organization">Assign to Organization ({prospect.company})</option>
            </select>

            <select 
              className="px-3 py-2 text-sm border border-border rounded bg-surface"
              value={manualType} 
              onChange={e => setManualType(e.target.value as 'email' | 'phone')}
            >
              <option value="email">Email</option>
              <option value="phone">Phone</option>
            </select>
            
            <input 
              type="text" 
              placeholder="Value (e.g. jane@example.com)" 
              className="px-3 py-2 text-sm border border-border rounded"
              value={manualValue} onChange={e => setManualValue(e.target.value)} 
            />
            
            <div className="flex gap-2 justify-end">
              <Button size="sm" variant="secondary" onClick={() => setIsManual(false)}>Cancel</Button>
              <Button size="sm" onClick={handleManualAdd} disabled={!manualValue}>Save Contact</Button>
            </div>
          </div>
        </div>
      )}

      {prospect.selectedContact ? (
        <div className="p-4 border border-semantic-success/30 rounded-md bg-semantic-success/5 flex flex-col gap-2">
          <div className="flex justify-between items-start">
             <div>
               <div className="text-xs font-semibold text-semantic-success uppercase mb-1">Selected Delivery Route</div>
               <div className="font-medium text-content">{prospect.selectedContact.value} <span className="text-sm text-content-tertiary ml-2 uppercase">({prospect.selectedContact.type})</span></div>
               <div className="text-sm text-content-muted mt-1">
                 Belongs to: {prospect.selectedContact.personId ? prospect.selectedDecisionMaker?.fullName : prospect.company}
               </div>
             </div>
             <Button size="sm" variant="secondary" onClick={() => {
                const updated = { ...prospect, selectedContact: undefined };
                prospectRepository.saveProspects([updated]).then(() => messageInvalidator.invalidateIfStale(updated.id, updated.selectedDecisionMaker?.id, undefined)).then(() => onUpdate(updated));
             }}>Change</Button>
          </div>
          <div className="mt-2 text-sm bg-surface p-3 rounded border border-border/50 shadow-sm flex flex-col gap-1">
             <div className="text-xs text-content-tertiary">Verification: <span className="font-medium text-content">{prospect.selectedContact.verificationStatus}</span></div>
             <div className="text-xs text-content-tertiary">Source: {prospect.selectedContact.sourceType} {prospect.selectedContact.sourceUrl ? '(' + prospect.selectedContact.sourceUrl + ')' : ''}</div>
             {prospect.selectedContact.verificationStatus !== 'user_confirmed' && (
               <div className="mt-2">
                 <Button size="sm" onClick={() => handleConfirm(prospect.selectedContact!)}>Confirm Contact</Button>
               </div>
             )}
          </div>
        </div>
      ) : (
        <div className="flex flex-col gap-6">
          {contacts.length === 0 && !isManual && (
            <p className="text-sm text-content-tertiary italic">No contact channels discovered</p>
          )}

          {personContacts.length > 0 && (
            <div>
              <h4 className="text-sm font-semibold text-content mb-2 border-b border-border pb-1">Person Contacts ({prospect.selectedDecisionMaker?.fullName})</h4>
              <div className="flex flex-col gap-2">
                {personContacts.map(c => (
                  <div key={c.id} className="p-3 border border-border rounded-md bg-surface flex justify-between items-center">
                    <div>
                      <div className="font-medium text-content text-sm">{c.value} <span className="text-xs text-content-tertiary ml-2 uppercase">({c.type})</span></div>
                      <div className="text-xs text-content-tertiary mt-1">Status: {c.verificationStatus} | Confidence: {c.confidence}</div>
                    </div>
                    <Button size="sm" onClick={() => handleSelect(c)}>Select Route</Button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {orgContacts.length > 0 && (
            <div>
              <h4 className="text-sm font-semibold text-content mb-2 border-b border-border pb-1">Organization Contacts ({prospect.company})</h4>
              <div className="flex flex-col gap-2">
                {orgContacts.map(c => (
                  <div key={c.id} className="p-3 border border-border rounded-md bg-surface flex justify-between items-center">
                    <div>
                      <div className="font-medium text-content text-sm">{c.value} <span className="text-xs text-content-tertiary ml-2 uppercase">({c.type})</span></div>
                      <div className="text-xs text-content-tertiary mt-1">Status: {c.verificationStatus} | Confidence: {c.confidence}</div>
                    </div>
                    <Button size="sm" onClick={() => handleSelect(c)}>Select Route</Button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}