import { useState } from 'react';
import { BrandProfile } from '@/data/mock';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { Textarea } from '@/components/ui/Textarea';
import { Radio } from '@/components/ui/Radio';
import { Checkbox } from '@/components/ui/Checkbox';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Layout';

export interface StepProps {
  data: Partial<BrandProfile>;
  updateData: (updates: Partial<BrandProfile>) => void;
  onNext: () => void;
  onPrev?: () => void;
  onSaveAndExit?: () => void;
  error?: string | null;
}

export function BusinessStep({ data, updateData, onNext, onSaveAndExit, error }: StepProps) {
  const company = data.company!;
  return (
    <div className="flex flex-col h-full animate-in fade-in slide-in-from-bottom-2 duration-300">
      <div className="mb-8">
        <h2 className="text-page-title mb-2">Let's start with the basics.</h2>
        <p className="text-body text-content-muted">Tell us what your company does. We'll use this context throughout your outbound workflow.</p>
      </div>
      <div className="space-y-6 flex-1">
        <div>
          <label className="block text-small font-medium text-content mb-1.5">Company name <span className="text-content-tertiary font-normal">(Required)</span></label>
          <Input value={company.name} onChange={e => updateData({ company: { ...company, name: e.target.value } })} placeholder="Acme Corp" />
        </div>
        <div>
          <label className="block text-small font-medium text-content mb-3">Business type <span className="text-content-tertiary font-normal">(Required)</span></label>
          <div className="flex flex-wrap gap-4">
            {['Service', 'Product', 'Agency', 'Consultancy', 'Other'].map(type => (
              <Radio key={type} name="businessType" label={type} checked={company.type === type || (!['Service', 'Product', 'Agency', 'Consultancy'].includes(company.type) && type === 'Other')} onChange={() => updateData({ company: { ...company, type } })} />
            ))}
          </div>
          {!['Service', 'Product', 'Agency', 'Consultancy'].includes(company.type) && company.type !== '' && (
            <div className="mt-3"><Input value={company.type} onChange={e => updateData({ company: { ...company, type: e.target.value } })} placeholder="Custom business type" /></div>
          )}
        </div>
        <div>
          <label className="block text-small font-medium text-content mb-1.5">What do you do? <span className="text-content-tertiary font-normal">(Required)</span></label>
          <Textarea value={company.description} onChange={e => updateData({ company: { ...company, description: e.target.value } })} placeholder="We help early-stage SaaS companies design and ship better products." />
        </div>
        <div>
          <label className="block text-small font-medium text-content mb-1.5">Website <span className="text-content-tertiary font-normal">(Optional)</span></label>
          <Input type="url" value={company.website} onChange={e => updateData({ company: { ...company, website: e.target.value } })} placeholder="https://example.com" />
        </div>
      </div>
      {error && <div className="text-semantic-danger text-small mt-4">{error}</div>}
      <div className="mt-8 pt-6 border-t border-border flex items-center justify-between">
        <Button variant="secondary" onClick={onSaveAndExit}>Save and exit</Button>
        <Button onClick={onNext}>Continue</Button>
      </div>
    </div>
  );
}

export function OfferStep({ data, updateData, onNext, onPrev, error }: StepProps) {
  const offer = data.offer!;
  return (
    <div className="flex flex-col h-full animate-in fade-in slide-in-from-bottom-2 duration-300">
      <div className="mb-8">
        <h2 className="text-page-title mb-2">What are you selling?</h2>
        <p className="text-body text-content-muted">This helps Handshake understand what your outbound conversations are ultimately about.</p>
      </div>
      <div className="space-y-6 flex-1">
        <div>
          <label className="block text-small font-medium text-content mb-1.5">Offer / service name <span className="text-content-tertiary font-normal">(Required)</span></label>
          <Input value={offer.name} onChange={e => updateData({ offer: { ...offer, name: e.target.value } })} placeholder="AI Product Design Sprint" />
        </div>
        <div>
          <label className="block text-small font-medium text-content mb-1.5">Delivery model</label>
          <Select value={offer.deliveryModel} onChange={e => updateData({ offer: { ...offer, deliveryModel: e.target.value } })} options={[{label:'Project',value:'Project'},{label:'Retainer',value:'Retainer'},{label:'Subscription',value:'Subscription'},{label:'Product',value:'Product'},{label:'Consulting',value:'Consulting'},{label:'Other',value:'Other'}]} />
        </div>
        <div>
          <label className="block text-small font-medium text-content mb-1.5">Typical engagement size <span className="text-content-tertiary font-normal">(Optional)</span></label>
          <div className="flex gap-3">
            <Select className="w-24" value={offer.currency || 'USD'} onChange={e => updateData({ offer: { ...offer, currency: e.target.value } })} options={[{label:'USD',value:'USD'}, {label:'EUR',value:'EUR'}, {label:'GBP',value:'GBP'}]} />
            <Input type="number" placeholder="Min" value={offer.engagementMin || ''} onChange={e => updateData({ offer: { ...offer, engagementMin: parseInt(e.target.value) || 0 } })} />
            <Input type="number" placeholder="Max" value={offer.engagementMax || ''} onChange={e => updateData({ offer: { ...offer, engagementMax: parseInt(e.target.value) || 0 } })} />
          </div>
        </div>
        <div>
          <label className="block text-small font-medium text-content mb-1.5">Typical timeline</label>
          <Select value={offer.timeline} onChange={e => updateData({ offer: { ...offer, timeline: e.target.value } })} options={[{label:'< 1 week',value:'< 1 week'},{label:'1–2 weeks',value:'1–2 weeks'},{label:'2–4 weeks',value:'2–4 weeks'},{label:'1–3 months',value:'1–3 months'},{label:'3–6 months',value:'3–6 months'},{label:'6+ months',value:'6+ months'},{label:'Ongoing',value:'Ongoing'}]} />
        </div>
        <div>
          <label className="block text-small font-medium text-content mb-1.5">What does the customer actually receive? <span className="text-content-tertiary font-normal">(Required)</span></label>
          <Textarea value={offer.description} onChange={e => updateData({ offer: { ...offer, description: e.target.value } })} placeholder="A complete product design system and production-ready interface for the core product." />
        </div>
      </div>
      {error && <div className="text-semantic-danger text-small mt-4">{error}</div>}
      <div className="mt-8 pt-6 border-t border-border flex items-center justify-between">
        <Button variant="secondary" onClick={onPrev}>Back</Button>
        <Button onClick={onNext}>Continue</Button>
      </div>
    </div>
  );
}

export function OutcomesStep({ data, updateData, onNext, onPrev, error }: StepProps) {
  const outcomes = data.outcomes!;
  const OUTCOME_OPTIONS = ['Increase revenue', 'Reduce costs', 'Save time', 'Launch faster', 'Improve conversion', 'Improve retention', 'Improve product quality', 'Reduce risk', 'Hire / build capability', 'Other'];
  return (
    <div className="flex flex-col h-full animate-in fade-in slide-in-from-bottom-2 duration-300">
      <div className="mb-8">
        <h2 className="text-page-title mb-2">What changes for your customer?</h2>
        <p className="text-body text-content-muted">People buy outcomes, not deliverables. We'll use this information when deciding whether a prospect is relevant.</p>
      </div>
      <div className="space-y-8 flex-1">
        <div>
          <label className="block text-small font-medium text-content mb-1.5">Primary outcome <span className="text-content-tertiary font-normal">(Required)</span></label>
          <Select value={outcomes.primary} onChange={e => updateData({ outcomes: { ...outcomes, primary: e.target.value } })} options={OUTCOME_OPTIONS.map(o => ({label:o,value:o}))} />
        </div>
        <div>
          <label className="block text-small font-medium text-content mb-1.5">Do you have a measurable result? <span className="text-content-tertiary font-normal">(Optional)</span></label>
          <Input value={outcomes.quantifiedProof || ''} onChange={e => updateData({ outcomes: { ...outcomes, quantifiedProof: e.target.value } })} placeholder="Increased trial-to-paid conversion by 31%" />
        </div>
        <div>
          <label className="block text-small font-medium text-content mb-3">Secondary outcomes <span className="text-content-tertiary font-normal">(Up to 3)</span></label>
          <div className="grid grid-cols-2 gap-3">
            {OUTCOME_OPTIONS.filter(o => o !== outcomes.primary && o !== 'Other').map(opt => (
              <Checkbox key={opt} label={opt} checked={outcomes.secondary.includes(opt)} onChange={() => {
                const sec = outcomes.secondary;
                if(sec.includes(opt)) updateData({ outcomes: { ...outcomes, secondary: sec.filter(s => s !== opt) } });
                else if(sec.length < 3) updateData({ outcomes: { ...outcomes, secondary: [...sec, opt] } });
              }} disabled={!outcomes.secondary.includes(opt) && outcomes.secondary.length >= 3} />
            ))}
          </div>
        </div>
      </div>
      {error && <div className="text-semantic-danger text-small mt-4">{error}</div>}
      <div className="mt-8 pt-6 border-t border-border flex items-center justify-between">
        <Button variant="secondary" onClick={onPrev}>Back</Button>
        <Button onClick={onNext}>Continue</Button>
      </div>
    </div>
  );
}

export function ProofStep({ data, updateData, onNext, onPrev, error }: StepProps) {
  const proof = data.proof || [];
  const [editingId, setEditingId] = useState<string | null>(null);
  const handleAdd = () => {
    const newId = Date.now().toString();
    updateData({ proof: [...proof, { id: newId, clientName: '', industry: 'SaaS', headcountBand: '11–50', outcome: '', permissionToName: true }] });
    setEditingId(newId);
  };
  return (
    <div className="flex flex-col h-full animate-in fade-in slide-in-from-bottom-2 duration-300">
      <div className="mb-8">
        <h2 className="text-page-title mb-2">What proof do you have?</h2>
        <p className="text-body text-content-muted">Handshake will match relevant proof to relevant prospects. Structured proof makes those matches more useful.</p>
      </div>
      <div className="space-y-4 flex-1">
        {proof.length === 0 ? (
          <div className="text-center py-12 border border-dashed border-border rounded-xl bg-surface-secondary/30">
            <h3 className="text-small font-medium text-content mb-1">No case studies yet</h3>
            <p className="text-metadata text-content-muted mb-4">Add your strongest customer examples. You can add more later.</p>
            <Button variant="secondary" size="sm" onClick={handleAdd}>+ Add case study</Button>
          </div>
        ) : proof.map(p => (
          <Card key={p.id} className="overflow-hidden border-border transition-colors">
            {editingId === p.id ? (
              <div className="p-5 space-y-4 bg-app/30">
                <div className="grid grid-cols-2 gap-4">
                  <div><label className="block text-metadata font-medium text-content mb-1">Client name</label><Input value={p.clientName} onChange={e => updateData({ proof: proof.map(x => x.id === p.id ? { ...x, clientName: e.target.value } : x) })} /></div>
                  <div><label className="block text-metadata font-medium text-content mb-1">Industry</label><Select value={p.industry} onChange={e => updateData({ proof: proof.map(x => x.id === p.id ? { ...x, industry: e.target.value } : x) })} options={['', 'SaaS', 'Software', 'IT Services', 'Internet', 'Fintech', 'Healthcare', 'Education', 'E-commerce', 'Professional Services', 'Marketing', 'Other'].map(v => ({label:v || 'Select...', value:v}))} /></div>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div><label className="block text-metadata font-medium text-content mb-1">Company size</label><Select value={p.headcountBand} onChange={e => updateData({ proof: proof.map(x => x.id === p.id ? { ...x, headcountBand: e.target.value } : x) })} options={['', '1', '2–10', '11–50', '51–200', '201–500', '500+'].map(v => ({label:v || 'Select...', value:v}))} /></div>
                  <div><label className="block text-metadata font-medium text-content mb-1">Logo URL (Optional)</label><Input value={p.logoUrl || ''} onChange={e => updateData({ proof: proof.map(x => x.id === p.id ? { ...x, logoUrl: e.target.value } : x) })} placeholder="https://..." /></div>
                </div>
                <div><label className="block text-metadata font-medium text-content mb-1">Outcome</label><Textarea className="min-h-[60px]" value={p.outcome} onChange={e => updateData({ proof: proof.map(x => x.id === p.id ? { ...x, outcome: e.target.value } : x) })} placeholder="Reduced onboarding drop-off by 24%." /></div>
                <div><label className="block text-metadata font-medium text-content mb-1">Testimonial (Optional)</label><Textarea className="min-h-[60px]" value={p.testimonial || ''} onChange={e => updateData({ proof: proof.map(x => x.id === p.id ? { ...x, testimonial: e.target.value } : x) })} placeholder="What did the client say?" /></div>
                <div className="flex items-center gap-6"><label className="block text-metadata font-medium text-content">Permission to name client publicly?</label><div className="flex gap-4"><Radio name={`perm-${p.id}`} label="Yes" checked={p.permissionToName === true} onChange={() => updateData({ proof: proof.map(x => x.id === p.id ? { ...x, permissionToName: true } : x) })} /><Radio name={`perm-${p.id}`} label="No" checked={p.permissionToName === false} onChange={() => updateData({ proof: proof.map(x => x.id === p.id ? { ...x, permissionToName: false } : x) })} /></div></div>
                <div className="pt-2 flex items-center justify-between border-t border-border/50">
                  <Button variant="tertiary" size="sm" onClick={() => { updateData({ proof: proof.filter(x => x.id !== p.id) }); setEditingId(null); }}>Remove</Button>
                  <Button size="sm" onClick={() => setEditingId(null)}>Save case study</Button>
                </div>
              </div>
            ) : (() => {
              const isReady = p.clientName && p.industry && p.headcountBand && p.outcome && typeof p.permissionToName === 'boolean';
              return (
              <div className="p-5 flex justify-between items-start hover:bg-surface-hover/30">
                <div>
                  <div className="font-medium text-content">{p.clientName || 'Unnamed Client'}</div>
                  <div className="text-metadata text-content-muted mb-2">{p.industry || 'Unknown Industry'} · {p.headcountBand || 'Unknown Size'}</div>
                  <div className="text-small text-content">{p.outcome || 'No outcome provided'}</div>
                  <div className="text-metadata text-content-tertiary mt-2 flex items-center gap-1">{p.permissionToName ? 'Named publicly ✓' : 'Internal only'}</div>
                  {!isReady && (
                    <div className="mt-3 text-metadata font-medium text-semantic-warning flex items-center gap-1">
                      <span className="w-1.5 h-1.5 rounded-full bg-semantic-warning" />
                      This case study isn't ready for matching yet.
                    </div>
                  )}
                </div>
                <Button variant="secondary" size="sm" onClick={() => setEditingId(p.id)}>Edit</Button>
              </div>
              );
            })()}
          </Card>
        ))}
        {proof.length > 0 && !editingId && <Button variant="tertiary" className="w-full mt-2 border border-dashed border-border" onClick={handleAdd}>+ Add another case study</Button>}
      </div>
      {error && <div className="text-semantic-danger text-small mt-4">{error}</div>}
      <div className="mt-8 pt-6 border-t border-border flex items-center justify-between">
        <Button variant="secondary" onClick={onPrev}>Back</Button>
        <Button onClick={onNext} disabled={editingId !== null}>Continue</Button>
      </div>
    </div>
  );
}
