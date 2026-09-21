// Mock Data Models & Interfaces
export type CaseStudy = {
  id: string;
  clientName: string;
  industry: string;
  headcountBand: string;
  outcome?: string;
  permissionToName: boolean;
  logoUrl?: string;
  testimonial?: string;
};
export type BrandProfile = {
  id: string;
  company: {
    name: string;
    type: string;
    description: string;
    website?: string;
  };
  offer: {
    name: string;
    description: string;
    deliveryModel: string;
    engagementMin?: number;
    engagementMax?: number;
    currency?: string;
    timeline?: string;
  };
  outcomes: {
    primary: string;
    quantifiedProof?: string;
    secondary: string[];
  };
  proof: CaseStudy[];
  positioning: {
    category: string;
    differentiators: string[];
    alternatives: string[];
    notStatement: string;
  };
  voice: {
    formality?: 1 | 2 | 3 | 4 | 5;
    emojiPolicy?: string;
    signOff?: string;
    bannedPhrases: string[];
  };
  qualifiers: {
    mustHave: string[];
    disqualifiers: string[];
    redFlags: string[];
  };
  call: {
    name: string;
    durationMinutes?: number;
    bookingUrl?: string;
    prospectGets?: string;
  };
  version: number;
  createdAt: string;
  updatedAt: string;
};
// ... keep existing models for context ...
export interface ICPHardFilter {
  id: string;
  field: string;
  condition: 'includes' | 'excludes' | 'equals' | 'range' | 'custom';
  value: any;
}
export interface ICPScoringSignal {
  id: string;
  description: string;
  weight: 'low' | 'medium' | 'high';
}
export interface ICPSegment {
  id: string;
  brandId: string;
  name: string;
  description: string;
  hardFilters: ICPHardFilter[];
  scoringRubric: ICPScoringSignal[];
  evidenceMapping: string[]; // IDs of CaseStudies
  searchSpecification: string;
  geography?: {
    mode: 'include' | 'exclude';
    countries: string[];
    regions: string[];
    cities: string[];
  };
  version: number;
  createdAt: string;
  updatedAt: string;
}
export interface EnrichedField {
  value: string | string[];
  source: string;
  timestamp: string;
  confidence: 'high' | 'medium' | 'low';
}
export type LinkedInEvidence = {
  field: string;
  value: string | boolean | number | null;
  sourceUrl: string;
  sourceType: 'linkedin_rendered_page';
  exactExcerpt?: string;
  observedAt: string;
  confidence: 'observed' | 'not_observed';
};

export interface ProspectEnrichment {
  linkedInUrl?: EnrichedField;
  location?: EnrichedField;
  companySize?: EnrichedField;
  industry?: EnrichedField;
  recentActivity?: EnrichedField;
  technologies?: EnrichedField;
  evidence?: LinkedInEvidence[];
}
export interface QualificationReason {
  id: string;
  description: string;
  type: 'hard_filter' | 'soft_signal' | 'disqualifier';
  passed: boolean;
  pointsAdded?: number;
}
export interface ProspectQualification {
  score: number;
  isDisqualified: boolean;
  reasons: QualificationReason[];
  evaluatedAt: string;
}

export type RoleCategory = 'founder_owner' | 'executive' | 'operations' | 'practice_manager' | 'technology' | 'clinical_leadership' | 'other' | 'unknown';

export interface PersonCandidate {
  id: string;
  prospectId: string;
  firstName?: string;
  lastName?: string;
  fullName: string;
  title: string;
  roleCategory: RoleCategory;
  organizationName: string;
  evidence: {
    sourceUrl?: string;
    sourceType: string;
    excerpt: string;
    retrievedAt: string;
  };
  provider: string;
  providerSourceId?: string;
  confidence: 'high' | 'medium' | 'low' | 'unknown';
  discoveredAt: string;
  status: 'discovered' | 'reviewed' | 'selected' | 'rejected' | 'verified' | 'outreach_ready';
}


export type ContactVerificationStatus = 'unknown' | 'source_confirmed' | 'user_confirmed' | 'provider_confirmed' | 'invalid' | 'unavailable';

export interface ContactCandidate {
  id: string;
  prospectId: string;
  personId?: string; // Organization contact if null/undefined
  type: 'email' | 'phone' | 'website_contact' | 'manual_other';
  value: string;
  normalizedValue: string;
  sourceType: string;
  provider: string;
  sourceUrl?: string;
  evidence?: string;
  confidence: 'high' | 'medium' | 'low' | 'unknown';
  verificationStatus: ContactVerificationStatus;
  discoveredAt: string;
  verifiedAt?: string;
  status: 'candidate' | 'selected' | 'rejected';
}

export type DeliveryRoute = 'email' | 'phone' | 'manual' | 'unavailable';

export interface Prospect {
  id: string;
  environment?: 'development' | 'live';
  icpSegmentId: string;
  withdrawnAt?: string;
  reInviteEligibleAt?: string;
  name: string;
  company: string;
  domain?: string;
  title: string;
  location?: string;
  fitScore: number;
  status: 'Sourced' | 'Enriching' | 'Enriched' | 'Qualified' | 'Review' | 'Approved' | 'Rejected' | 'Replied' | 'Suppressed' | 'Meeting_Booked' | 'Meeting_Completed';
  enrichmentData?: ProspectEnrichment;
  candidates?: PersonCandidate[];
  selectedDecisionMaker?: PersonCandidate;
  contacts?: ContactCandidate[];
  selectedContact?: ContactCandidate;
  lastEnrichedAt?: string;
  qualificationData?: ProspectQualification;
  provenance?: {
    provider: string;
    sourceId?: string;
  retrievedAt: string;
    sourceUrl?: string;
    confidence?: number;
    evidenceReferences?: string[];
  };
  createdAt: string;
}
export interface Campaign {
  id: string;
  name: string;
  segmentId: string;
  status: 'Draft' | 'Active' | 'Paused' | 'Completed';
  prospectCount: number;
}
export interface Sequence {
  id: string;
  campaignId: string;
  steps: any[];
}
export type SnippetPurpose = 
  | 'invite'
  | 'opener'
  | 'relevance'
  | 'proof'
  | 'soft_ask'
  | 'direct_ask'
  | 'breakup'
  | 'booking'
  | 'reply';
export type Snippet = {
  id: string;
  name: string;
  purpose: SnippetPurpose;
  text: string;
  status: 'draft' | 'approved' | 'retired';
  contexts: {
    roleFamilies?: string[];
    headcountBands?: string[];
    industries?: string[];
    sourceChannels?: string[];
    touchNumbers?: number[];
  };
  variables?: string[];
  version: number;
  createdAt: string;
  updatedAt: string;
  parentId?: string;
  performance?: {
    uses: number;
    replies: number;
    positiveReplies: number;
    callsBooked: number;
    significance: 'Insufficient data' | 'Early sample' | 'Statistically significant';
  };
};

export type QAStatus = 'passed' | 'failed' | 'pending';

export interface PersonalizationToken {
  token: string;
  resolvedValue: string;
  source: string;
  confidence: 'high' | 'medium' | 'low';
  evidence: string;
}

export interface GeneratedMessage {
  id: string;
  subject?: string;
  environment?: 'development' | 'live';
  prospectId: string;
  campaignId?: string;
  snippetIds?: string[];
  content: string;
  status: 'Pending_QA' | 'Approved' | 'Rejected' | 'Sent' | 'Stale';
  personId?: string;
  contactId?: string;
  deliveryRoute?: DeliveryRoute;
  qaStatus?: QAStatus;
  qaReason?: string;
  personalizationTokens?: PersonalizationToken[];
  generatedAt: string;
  providerMessageId?: string;
  providerThreadId?: string;
  reviewedAt?: string;
}
export interface ScheduledAction {
  id: string;
  messageId: string;
  messageVersion?: string;
  prospectId: string;
  personId?: string;
  contactId?: string;
  sequenceId?: string;
  step?: number;
  type: 'LinkedIn_Invite' | 'LinkedIn_Message' | 'Email' | 'Withdraw_Invite';
  status: 'Pending' | 'Blocked' | 'Executing' | 'Completed' | 'Failed' | 'Cancelled' | 'Unknown';
  blockReason?: string;
  scheduledFor: string;
  createdAt: string;
  updatedAt: string;
}
export type EventType = string | 'sourcing_run_started'
    | 'sourcing_run_completed'
    | 'sourcing_run_failed'
    | 'prospect_sourced'
    | 'prospect_enriched'
    | 'prospect_qualified'
    | 'prospect_approved'
    | 'prospect_rejected'
    | 'message_generated'
    | 'message_approved'
    | 'message_rejected'
    | 'action_scheduled'
    | 'action_executed'
    | 'action_cancelled'
    | 'action_blocked'
    | 'sequence_halted'
    | 'reply_received'
    | 'call_booked'
    | 'call_completed'
    | 'snippet_created'
    | 'snippet_approved'
    | 'snippet_retired'
    | 'snippet_version_created'
    | 'snippet_used'
    | 'experiment_created'
    | 'experiment_started'
    | 'experiment_paused'
    | 'experiment_completed'
    | 'experiment_archived'
    | 'experiment_variant_created'
    | 'experiment_assignment_created'
    | 'withdrawal_blocked'
    | 'withdrawal_scheduled'
    | 'withdrawal_executed'
    | 'reinvite_locked'
    | 'message_qa_passed'
    | 'message_qa_failed'
    | 'message_stale'
    | 'message_blocked'
    | 'people_candidate_rejected'
    | 'contact_resolution_started'
    | 'contact_candidate_discovered'
    | 'contact_resolution_completed'
    | 'contact_resolution_failed'
    | 'contact_candidate_selected'
    | 'contact_user_confirmed'
    | 'contact_marked_unavailable'
    | 'people_discovery_started'
    | 'people_candidate_discovered'
    | 'people_discovery_completed'
    | 'people_discovery_failed'
    | 'people_candidate_selected'
    | 'message_execution_requested'
    | 'message_execution_blocked'
    | 'message_execution_started'
    | 'message_sent'
    | 'message_execution_failed'
    | 'message_execution_unknown';

export interface Event {
  id: string;
  type: EventType;
  prospectId?: string;
  actionId?: string;
  messageId?: string;
  actor: 'system' | 'operator' | 'prospect';
  outcome?: string;
  previousState?: string;
  nextState?: string;
  reason?: string;
  metadata?: any;
  governorDecision?: any;
  timestamp: string;
  correlationId?: string;
}
export interface Session {
  id: string;
  userId: string;
  startTime: string;
  active: boolean;
}
export type ReplyIntent = 'auto_reply' | 'hard_no' | 'angry' | 'referral' | 'defer' | 'positive' | 'question' | 'unclear';
export interface Reply {
  id: string;
  prospectId: string;
  messageId?: string;
  content: string;
  classification: ReplyIntent;
  matchedRule?: string;
  matchedSpan?: string;
  suggestedResponse?: string;
  status: 'Requires_Action' | 'Handled';
  receivedAt: string;
  providerEventId?: string;
}
export interface Suppression {
  id: string;
  domain: string;
  reason: string;
  addedAt: string;
}
export interface CircuitBreaker {
  isTripped: boolean;
  reason?: string;
  trippedAt?: string;
}
export interface AccountHealth {
  id: string;
  status: 'Healthy' | 'Warning' | 'Critical';
  issues: string[];
  lastChecked: string;
  metrics: {
    invitesSentToday: number;
    invitesDailyLimit: number;
    messagesSentToday: number;
    messagesDailyLimit: number;
    withdrawalsToday?: number;
    withdrawalsDailyLimit?: number;
  };
  circuitBreaker: CircuitBreaker;
}
export type CallOutcomeStatus = 'Closed_Won' | 'Closed_Lost' | 'Nurture' | 'No_Show';
export interface CallOutcome {
  id: string;
  prospectId: string;
  occurredAt: string;
  outcome: CallOutcomeStatus;
  notes?: string;
}
export type ExperimentStatus = 'draft' | 'running' | 'paused' | 'completed' | 'archived';
export type ExperimentType = 'message' | 'snippet' | 'sequence_step';
export interface ExperimentVariant {
  id: string;
  experimentId: string;
  name: string;
  description?: string;
  snippetIds: string[];
  status: 'draft' | 'approved' | 'retired';
  createdAt: string;
}
export interface Experiment {
  id: string;
  name: string;
  description: string;
  status: ExperimentStatus;
  type: ExperimentType;
  segmentId?: string;
  createdAt: string;
  startedAt?: string;
  endedAt?: string;
  minimumSampleSize: number;
  variants: ExperimentVariant[];
  assignmentVersion: number;
  notes?: string;
  targetPurpose?: SnippetPurpose;
}
export interface ExperimentAssignment {
  id: string;
  experimentId: string;
  prospectId: string;
  variantId: string;
  assignedAt: string;
  assignmentVersion: number;
  status: 'assigned' | 'excluded' | 'completed';
  excludeReason?: string;
}

export interface InboundEventRecord {
  id: string;
  provider: string;
  providerEventId: string;
  providerMessageId?: string;
  status: 'processed' | 'uncorrelated' | 'rejected_authenticity' | 'failed';
  authenticity: 'verified' | 'failed' | 'unverified';
  receivedAt: string;
  processedAt: string;
  prospectId?: string;
  messageId?: string;
  fromEmail?: string;
}
