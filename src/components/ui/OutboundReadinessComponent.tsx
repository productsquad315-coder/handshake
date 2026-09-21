import { Prospect } from '@/data/mock';

interface Props {
  prospect: Prospect;
}

export function OutboundReadinessComponent({ prospect }: Props) {
  const isOrgApproved = prospect.status === 'Approved' || prospect.status === 'Enriched' || prospect.status === 'Qualified'; // If it's waiting for invite approval etc
  
  const hasDecisionMaker = !!prospect.selectedDecisionMaker;
  const hasLinkedInUrl = hasDecisionMaker && !!prospect.selectedDecisionMaker?.evidence?.sourceUrl?.includes('linkedin.com');

  const hasEmailContact = !!prospect.selectedContact && prospect.selectedContact.type === 'email';
  const isEmailValid = hasEmailContact && prospect.selectedContact?.verificationStatus !== 'invalid' && prospect.selectedContact?.verificationStatus !== 'unavailable';

  const isLinkedInReady = isOrgApproved && hasDecisionMaker && hasLinkedInUrl;

  return (
    <div className="mb-8 p-6 bg-surface rounded-md border border-border shadow-sm">
      <h3 className="text-h4 font-medium text-content mb-4">Outbound Readiness</h3>
      
      <div className="mb-6">
        <h4 className="text-sm font-semibold text-content mb-3 border-b border-border pb-1">Phase 1: LinkedIn Outreach</h4>
        <div className="flex flex-col gap-2">
          <div className="flex justify-between items-center text-sm">
            <span className="text-content-muted">Organization</span>
            {isOrgApproved ? <span className="text-semantic-success font-medium">✓ Qualified</span> : <span className="text-semantic-warning">Pending</span>}
          </div>
          
          <div className="flex justify-between items-center text-sm">
            <span className="text-content-muted">Decision Maker</span>
            {hasDecisionMaker ? <span className="text-semantic-success font-medium">✓ {prospect.selectedDecisionMaker!.fullName}</span> : <span className="text-semantic-warning">Missing</span>}
          </div>

          <div className="flex justify-between items-center text-sm">
            <span className="text-content-muted">LinkedIn Profile URL</span>
            {hasLinkedInUrl ? <span className="text-semantic-success font-medium">✓ Verified</span> : <span className="text-semantic-warning">Missing</span>}
          </div>
        </div>
      </div>

      <div className="mb-6">
        <h4 className="text-sm font-semibold text-content mb-3 border-b border-border pb-1">Phase 2: Email (Optional)</h4>
        <div className="flex flex-col gap-2">
          <div className="flex justify-between items-center text-sm">
            <span className="text-content-muted">Email Contact</span>
            {hasEmailContact ? <span className="text-semantic-success font-medium">✓ Present</span> : <span className="text-content-tertiary">Not required for Phase 1</span>}
          </div>
          {hasEmailContact && (
            <div className="flex justify-between items-center text-sm">
              <span className="text-content-muted">Email Verification</span>
              {isEmailValid ? <span className="text-semantic-success font-medium">✓ Passed</span> : <span className="text-semantic-warning">Invalid / Missing</span>}
            </div>
          )}
        </div>
      </div>

      <div className={'mt-6 p-4 rounded-md flex items-center justify-center font-medium ' + (isLinkedInReady ? 'bg-semantic-success/10 text-semantic-success border border-semantic-success/30' : 'bg-surface-secondary text-content-muted border border-border')}>
        {isLinkedInReady ? 'Ready for LinkedIn Outreach' : 'Not Ready'}
      </div>
    </div>
  );
}