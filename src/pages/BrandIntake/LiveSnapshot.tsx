import { Card } from '@/components/ui/Layout';
import { BrandProfile } from '@/data/mock';

interface LiveSnapshotProps {
  data: Partial<BrandProfile>;
  completeness: number;
}

export function LiveSnapshot({ data, completeness }: LiveSnapshotProps) {
  const companyName = data.company?.name?.trim() || 'Not added yet';
  const companyType = data.company?.type?.trim() || 'Not added yet';
  
  const offerName = data.offer?.name?.trim() || 'Not added yet';
  const primaryOutcome = data.outcomes?.primary?.trim() || 'Not added yet';
  
  const validProofCount = (data.proof || []).filter(p => p.clientName && p.industry && p.headcountBand && p.outcome && typeof p.permissionToName === 'boolean').length;
  
  const formalityMap: Record<number, string> = {
    1: 'Very casual', 2: 'Casual', 3: 'Balanced', 4: 'Professional', 5: 'Formal'
  };

  const isVoiceConfigured = data.voice?.formality !== undefined && data.voice?.emojiPolicy !== undefined;
  const voiceStr = isVoiceConfigured 
    ? `${formalityMap[data.voice!.formality as number]} · ${data.voice!.emojiPolicy === 'Never' ? 'No emoji' : data.voice!.emojiPolicy + ' emoji'}` 
    : 'Not configured';

  return (
    <Card className="p-6 sticky top-8 border-border shadow-sm">
      <h3 className="text-section mb-6">Business snapshot</h3>
      
      <div className="flex flex-col gap-6">
        <div>
          <div className="font-medium text-content">{companyName}</div>
          <div className="text-small text-content-muted">{companyType}</div>
        </div>

        <div>
          <div className="text-metadata text-content-tertiary uppercase tracking-wider mb-1">Offer</div>
          <div className="text-small text-content">{offerName}</div>
        </div>

        <div>
          <div className="text-metadata text-content-tertiary uppercase tracking-wider mb-1">Primary outcome</div>
          <div className="text-small text-content">{primaryOutcome}</div>
        </div>

        <div>
          <div className="text-metadata text-content-tertiary uppercase tracking-wider mb-1">Proof</div>
          <div className="text-small text-content">
            {validProofCount === 1 ? '1 case study' : `${validProofCount} case studies`}
          </div>
        </div>

        <div>
          <div className="text-metadata text-content-tertiary uppercase tracking-wider mb-1">Voice</div>
          <div className="text-small text-content">{voiceStr}</div>
        </div>
      </div>

      <div className="mt-8 pt-6 border-t border-border">
        <div className="flex justify-between items-center mb-2">
          <span className="text-small font-medium text-content">Profile</span>
          <span className="text-small font-mono text-content-muted">{completeness}% complete</span>
        </div>
        <div className="w-full h-1.5 bg-surface-secondary rounded-full overflow-hidden">
          <div 
            className="h-full bg-content transition-all duration-500 ease-out rounded-full" 
            style={{ width: `${completeness}%` }}
          />
        </div>
      </div>
    </Card>
  );
}
