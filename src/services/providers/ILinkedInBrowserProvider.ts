export type LinkedInBrowserHealth =
  | 'ready'
  | 'not_running'
  | 'login_required'
  | 'challenge'
  | 'restricted'
  | 'unexpected_state'
  | 'error';

export interface BrowserResult {
  success: boolean;
  errorReason?: string;
  health?: LinkedInBrowserHealth;
}

export type LinkedInConnectionState = 
  | 'not_connected'
  | 'pending'
  | 'connected'
  | 'unknown';

export interface LinkedInProfileEvidence {
  linkedinUrl: string;
  name: string;
  firstName?: string;
  lastName?: string;
  headline?: string;
  location?: string;
  currentCompany?: string;
  currentTitle?: string;
  about?: string;
  connectionState: LinkedInConnectionState;
  mutualConnections?: number;
  openToWork?: boolean;
  hiring?: boolean;
  extractedAt: string;
}

export interface LinkedInSearchSpec {
  entityType?: 'company' | 'organization' | 'person';
  keywordQueries: string[];
  locations?: string[];
  industries?: string[];
  companySizeBuckets?: string[];
  title?: string;
  connectionDegree?: '1st' | '2nd' | '3rd';
  exactGeography?: { city?: string; region?: string; country?: string; }[];
  rawGeography?: any;
}

export interface LinkedInSearchResult {
  success: boolean;
  results: LinkedInProfileEvidence[];
  totalAvailable?: number;
  health: LinkedInBrowserHealth;
}

export interface LinkedInActionResult {
  success: boolean;
  actionId?: string;
  providerEventId?: string;
  executedAt?: string;
  failureReason?: string;
  health: LinkedInBrowserHealth;
}

export interface LinkedInConversationMessage {
  messageId: string;
  sender: 'me' | 'prospect';
  text: string;
  timestamp: string;
}

export interface LinkedInConversationResult {
  success: boolean;
  profileUrl: string;
  messages: LinkedInConversationMessage[];
  health: LinkedInBrowserHealth;
}

export interface ApprovedMessage {
  id: string;
  content: string;
}

export interface ILinkedInBrowserProvider {
  ensureBrowserRunning?(): Promise<BrowserResult>;

  /**
   * Safe boundary: Verify local browser is attached and authenticated.
   */
  checkHealth(): Promise<LinkedInBrowserHealth>;

  /**
   * Opens a profile visibly in the browser.
   */
  openProfile(profileUrl: string): Promise<BrowserResult>;

  /**
   * Scrape profile exactly as visible on screen without evasion.
   */
  extractProfile(profileUrl: string): Promise<LinkedInProfileEvidence | null>;

  /**
   * Execute a LinkedIn search based on the provided spec.
   */
  search(searchSpec: LinkedInSearchSpec): Promise<LinkedInSearchResult>;

  /**
   * Send a connection invite with an optional note.
   */
  sendConnectionInvite(profileUrl: string, message?: string): Promise<LinkedInActionResult>;

  /**
   * Explicitly check the connection state of a prospect.
   */
  readConnectionState(profileUrl: string): Promise<LinkedInConnectionState>;

  /**
   * Detect new replies in the conversation.
   */
  readConversation(profileUrl: string): Promise<LinkedInConversationResult>;

  /**
   * Send a follow-up message to a 1st degree connection.
   */
  sendMessage(profileUrl: string, message: ApprovedMessage): Promise<LinkedInActionResult>;
}
