import { StepProps } from './Steps1';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { Textarea } from '@/components/ui/Textarea';
import { Slider } from '@/components/ui/Slider';
import { TagInput } from '@/components/ui/TagInput';
import { Radio } from '@/components/ui/Radio';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Layout';
import { calculateCompleteness } from '@/lib/completeness';

export function PositioningStep({ data, updateData, onNext, onPrev, error }: StepProps) {
  const positioning = data.positioning!;
  return (
    <div className="flex flex-col h-full animate-in fade-in slide-in-from-bottom-2 duration-300">
      <div className="mb-8">
        <h2 className="text-page-title mb-2">Why should someone choose you?</h2>
        <p className="text-body text-content-muted">Help Handshake understand the difference between you and the alternatives your prospects already have.</p>
      </div>
      <div className="space-y-6 flex-1">
        <div>
          <label className="block text-small font-medium text-content mb-1.5">Category <span className="text-content-tertiary font-normal">(Required)</span></label>
          <Input value={positioning.category} onChange={e => updateData({ positioning: { ...positioning, category: e.target.value } })} placeholder="Product design studio" />
        </div>
        <div>
          <label className="block text-small font-medium text-content mb-3">Differentiators <span className="text-content-tertiary font-normal">(Required)</span></label>
          <div className="space-y-3">
            {[0,1,2].map(i => (
              <div key={i} className="flex items-center gap-3">
                <span className="text-metadata text-content-tertiary font-mono w-6">0{i+1}</span>
                <Input value={positioning.differentiators[i] || ''} onChange={e => {
                  const newDiff = [...positioning.differentiators];
                  newDiff[i] = e.target.value;
                  updateData({ positioning: { ...positioning, differentiators: newDiff } });
                }} placeholder={['Senior designers only', 'Designed with engineering', 'Fixed-scope delivery'][i]} />
              </div>
            ))}
          </div>
        </div>
        <div>
          <label className="block text-small font-medium text-content mb-1.5">Named alternatives <span className="text-content-tertiary font-normal">(Optional)</span></label>
          <TagInput tags={positioning.alternatives} onChange={tags => updateData({ positioning: { ...positioning, alternatives: tags } })} placeholder="Type and press Enter (e.g., Traditional agency)" />
        </div>
        <div>
          <label className="block text-small font-medium text-content mb-1.5">"We are not..." <span className="text-content-tertiary font-normal">(Optional)</span></label>
          <textarea 
            className="w-full h-24 bg-surface border border-border rounded-md px-3 py-2 text-small text-content focus:outline-none focus:border-content"
            placeholder="e.g., We are not a low-cost design agency."
            value={positioning.notStatement || ''}
            onChange={e => updateData({ positioning: { ...positioning, notStatement: e.target.value } })}
          />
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

export function VoiceStep({ data, updateData, onNext, onPrev, error }: StepProps) {
  const voice = data.voice!;
  const formalityLabels: Record<number, string> = { 1: 'Very casual', 2: 'Casual', 3: 'Balanced', 4: 'Professional', 5: 'Formal' };
  
  return (
    <div className="flex flex-col h-full animate-in fade-in slide-in-from-bottom-2 duration-300">
      <div className="mb-8">
        <h2 className="text-page-title mb-2">How should Handshake sound?</h2>
        <p className="text-body text-content-muted">Handshake will use this to validate future messages. It will not invent your voice.</p>
      </div>
      <div className="space-y-8 flex-1">
        <div>
          <div className="flex justify-between items-end mb-3">
            <label className="block text-small font-medium text-content">Formality <span className="text-content-tertiary font-normal">(Required)</span></label>
            <span className="text-small text-content-muted">
              {voice.formality === undefined ? 'Not configured' : formalityLabels[voice.formality as number]}
            </span>
          </div>
          <div className={voice.formality === undefined ? 'opacity-50' : ''}>
            <Slider 
              min={1} max={5} step={1} 
              value={voice.formality || 3} 
              onChange={e => updateData({ voice: { ...voice, formality: parseInt(e.target.value) as any } })} 
            />
            <div className="flex justify-between mt-2 text-metadata text-content-tertiary">
              <span>Very casual</span><span>Formal</span>
            </div>
          </div>
          {voice.formality === undefined && (
            <p className="text-metadata text-semantic-warning mt-2 flex items-center gap-1">
              <span className="w-1.5 h-1.5 rounded-full bg-semantic-warning" />
              Please interact with the slider to select a formality level.
            </p>
          )}
        </div>
        <div>
          <label className="block text-small font-medium text-content mb-3">Emoji policy <span className="text-content-tertiary font-normal">(Required)</span></label>
          <div className="flex gap-6">
            {['Never', 'Rarely', 'Allowed'].map(opt => (
              <Radio key={opt} name="emojiPolicy" label={opt} checked={voice.emojiPolicy === opt} onChange={() => updateData({ voice: { ...voice, emojiPolicy: opt } })} />
            ))}
          </div>
          {voice.emojiPolicy === undefined && (
            <p className="text-metadata text-semantic-warning mt-3 flex items-center gap-1">
              <span className="w-1.5 h-1.5 rounded-full bg-semantic-warning" />
              Please select an emoji policy.
            </p>
          )}
        </div>
        <div>
          <label className="block text-small font-medium text-content mb-1.5">Sign-off <span className="text-content-tertiary font-normal">(Optional)</span></label>
          <Input value={voice.signOff || ''} onChange={e => updateData({ voice: { ...voice, signOff: e.target.value } })} placeholder="— Govi" />
        </div>
        <div>
          <label className="block text-small font-medium text-content mb-1.5">Banned words / phrases</label>
          <p className="text-metadata text-content-muted mb-2">Messages containing these phrases will be blocked during message QA.</p>
          <TagInput tags={voice.bannedPhrases} onChange={tags => updateData({ voice: { ...voice, bannedPhrases: tags } })} placeholder="Type phrase and press Enter..." />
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

export function QualifiersStep({ data, updateData, onNext, onPrev, error }: StepProps) {
  const qualifiers = data.qualifiers!;
  const PRESET_MUST = ['Company is in target industry', 'Company is within target size', 'Founder / decision-maker', 'Has active product', 'Has internal team', 'Recently launched', 'Recently funded'];
  const PRESET_DIS = ['Student', 'Recruiter', 'Competitor', 'Company > 500 employees'];
  const PRESET_RED = ['No clear product', 'No relevant business activity', 'Role is unrelated', 'Company appears inactive'];
  return (
    <div className="flex flex-col h-full animate-in fade-in slide-in-from-bottom-2 duration-300">
      <div className="mb-8">
        <h2 className="text-page-title mb-2">Who should we prioritize?</h2>
        <p className="text-body text-content-muted mb-2">These are business-level signals that help determine whether someone is worth contacting.</p>
        <p className="text-metadata text-content-tertiary">You'll define detailed ICP targeting rules separately.</p>
      </div>
      <div className="space-y-8 flex-1">
        <div>
          <label className="block text-small font-medium text-content mb-3">Must-have conditions</label>
          <TagInput tags={qualifiers.mustHave} onChange={tags => updateData({ qualifiers: { ...qualifiers, mustHave: tags } })} placeholder="Type custom condition and press Enter..." />
          <div className="mt-3 flex flex-wrap gap-2">
            {PRESET_MUST.map(p => (
              <button key={p} onClick={() => !qualifiers.mustHave.includes(p) && updateData({ qualifiers: { ...qualifiers, mustHave: [...qualifiers.mustHave, p] } })} className="text-metadata px-2 py-1 rounded border border-border bg-surface hover:bg-surface-hover text-content-muted hover:text-content transition-colors whitespace-nowrap">
                + {p}
              </button>
            ))}
          </div>
        </div>
        <div>
          <label className="block text-small font-medium text-content mb-3">Disqualifiers</label>
          <TagInput tags={qualifiers.disqualifiers} onChange={tags => updateData({ qualifiers: { ...qualifiers, disqualifiers: tags } })} placeholder="Type custom disqualifier and press Enter..." />
          <div className="mt-3 flex flex-wrap gap-2">
            {PRESET_DIS.map(p => (
              <button key={p} onClick={() => !qualifiers.disqualifiers.includes(p) && updateData({ qualifiers: { ...qualifiers, disqualifiers: [...qualifiers.disqualifiers, p] } })} className="text-metadata px-2 py-1 rounded border border-border bg-surface hover:bg-surface-hover text-content-muted hover:text-content transition-colors whitespace-nowrap">
                × {p}
              </button>
            ))}
          </div>
        </div>
        <div>
          <label className="block text-small font-medium text-content mb-3">Red flags</label>
          <p className="text-metadata text-content-muted mb-2">Signals requiring caution/review (unlike disqualifiers which mean immediate exclusion).</p>
          <TagInput tags={qualifiers.redFlags || []} onChange={tags => updateData({ qualifiers: { ...qualifiers, redFlags: tags } })} placeholder="Type custom red flag and press Enter..." />
          <div className="mt-3 flex flex-wrap gap-2">
            {PRESET_RED.map(p => (
              <button key={p} onClick={() => !(qualifiers.redFlags || []).includes(p) && updateData({ qualifiers: { ...qualifiers, redFlags: [...(qualifiers.redFlags || []), p] } })} className="text-metadata px-2 py-1 rounded border border-border bg-surface hover:bg-surface-hover text-content-muted hover:text-content transition-colors whitespace-nowrap">
                ! {p}
              </button>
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

export function CallStep({ data, updateData, onNext, onPrev, error }: StepProps) {
  const call = data.call!;
  return (
    <div className="flex flex-col h-full animate-in fade-in slide-in-from-bottom-2 duration-300">
      <div className="mb-8">
        <h2 className="text-page-title mb-2">What happens when someone is interested?</h2>
        <p className="text-body text-content-muted">This gives Handshake the information it needs to move a positive conversation toward a meeting.</p>
      </div>
      <div className="space-y-6 flex-1">
        <div>
          <label className="block text-small font-medium text-content mb-1.5">Discovery call name <span className="text-content-tertiary font-normal">(Required)</span></label>
          <Input value={call.name} onChange={e => updateData({ call: { ...call, name: e.target.value } })} placeholder="15-minute product strategy call" />
        </div>
        <div>
          <label className="block text-small font-medium text-content mb-1.5">Duration</label>
          <Select value={call.durationMinutes?.toString()} onChange={e => updateData({ call: { ...call, durationMinutes: parseInt(e.target.value) || 30 } })} options={[{label:'15 minutes',value:'15'},{label:'30 minutes',value:'30'},{label:'45 minutes',value:'45'},{label:'60 minutes',value:'60'},{label:'Other',value:'0'}]} />
        </div>
        <div>
          <label className="block text-small font-medium text-content mb-1.5">Booking link <span className="text-content-tertiary font-normal">(Optional)</span></label>
          <Input type="url" value={call.bookingUrl || ''} onChange={e => updateData({ call: { ...call, bookingUrl: e.target.value } })} placeholder="https://cal.com/..." />
        </div>
        <div>
          <label className="block text-small font-medium text-content mb-1.5">What does the prospect get? <span className="text-content-tertiary font-normal">(Optional)</span></label>
          <p className="text-metadata text-content-muted mb-2">Why should I take this call?</p>
          <Textarea value={call.prospectGets || ''} onChange={e => updateData({ call: { ...call, prospectGets: e.target.value } })} placeholder="A quick assessment of their current product experience and three areas where we see the biggest opportunity." />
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

export function ReviewStep({ data, onNext, onPrev }: StepProps) {
  const { percentage, missingRequired, missingRecommended } = calculateCompleteness(data);

  return (
    <div className="flex flex-col h-full animate-in fade-in slide-in-from-bottom-2 duration-300 pb-20">
      <div className="mb-8 flex justify-between items-end">
        <div>
          <h2 className="text-page-title mb-2">Your BrandProfile</h2>
          <p className="text-body text-content-muted">Here's what Handshake learned about your business.</p>
        </div>
        <div className="text-right">
          <div className="text-small text-content-muted mb-1">Profile completeness</div>
          <div className="text-section font-mono">{percentage}%</div>
        </div>
      </div>
      
      {missingRequired.length > 0 && (
        <Card className="mb-6 p-6 bg-semantic-warning-bg/50 border-semantic-warning/20">
          <h3 className="text-small font-medium text-content mb-2 flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-semantic-warning" />
            {missingRequired.length} {missingRequired.length === 1 ? 'thing needs' : 'things need'} your attention
          </h3>
          <ul className="list-disc pl-6 space-y-1 text-small text-content-muted">
            {missingRequired.map((m, i) => <li key={i}>Add your {m.toLowerCase()}</li>)}
          </ul>
        </Card>
      )}

      {missingRequired.length === 0 && percentage === 100 && (
        <Card className="mb-6 p-6 bg-semantic-success-bg/50 border-semantic-success/20">
          <h3 className="text-small font-medium text-content flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-semantic-success" />
            Ready for ICP Builder
          </h3>
        </Card>
      )}

      {missingRecommended.length > 0 && (
        <Card className="mb-8 p-6 bg-surface-secondary/50 border-border">
          <h3 className="text-small font-medium text-content mb-2">Recommended</h3>
          <ul className="list-disc pl-6 space-y-1 text-small text-content-muted">
            {missingRecommended.map((m, i) => <li key={i}>Add {m.toLowerCase()}</li>)}
          </ul>
        </Card>
      )}

      <div className="space-y-8">
        <section>
          <div className="flex justify-between items-end mb-4 border-b border-border pb-2">
            <h3 className="text-metadata text-content-tertiary uppercase tracking-wider font-medium">Business</h3>
          </div>
          <div className="grid grid-cols-2 gap-y-4 gap-x-8 text-small">
            <div><div className="text-content-muted mb-1">Company name</div><div className="font-medium text-content">{data.company?.name || '—'}</div></div>
            <div><div className="text-content-muted mb-1">Business type</div><div className="font-medium text-content">{data.company?.type || '—'}</div></div>
            <div className="col-span-2"><div className="text-content-muted mb-1">Description</div><div className="font-medium text-content">{data.company?.description || '—'}</div></div>
            <div className="col-span-2"><div className="text-content-muted mb-1">Website</div><div className="font-medium text-content">{data.company?.website || '—'}</div></div>
          </div>
        </section>

        <section>
          <div className="flex justify-between items-end mb-4 border-b border-border pb-2">
            <h3 className="text-metadata text-content-tertiary uppercase tracking-wider font-medium">Offer</h3>
          </div>
          <div className="grid grid-cols-2 gap-y-4 gap-x-8 text-small">
            <div><div className="text-content-muted mb-1">Offer name</div><div className="font-medium text-content">{data.offer?.name || '—'}</div></div>
            <div><div className="text-content-muted mb-1">Delivery model</div><div className="font-medium text-content">{data.offer?.deliveryModel || '—'}</div></div>
            <div><div className="text-content-muted mb-1">Engagement range</div><div className="font-medium text-content">{data.offer?.engagementMin ? `${data.offer.currency} ${data.offer.engagementMin.toLocaleString()} - ${data.offer.engagementMax?.toLocaleString()}` : '—'}</div></div>
            <div><div className="text-content-muted mb-1">Timeline</div><div className="font-medium text-content">{data.offer?.timeline || '—'}</div></div>
            <div className="col-span-2"><div className="text-content-muted mb-1">Description</div><div className="font-medium text-content">{data.offer?.description || '—'}</div></div>
          </div>
        </section>
      </div>

      <div className="fixed bottom-8 left-8 right-[380px] pt-4 px-8 flex justify-between bg-surface z-10 border-t border-border" style={{ maxWidth: 'calc(1440px - 380px)'}}>
        <Button variant="secondary" onClick={onPrev}>Back</Button>
        <Button onClick={onNext} disabled={missingRequired.length > 0}>Save BrandProfile</Button>
      </div>
    </div>
  );
}
