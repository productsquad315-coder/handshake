import {
  ILinkedInBrowserProvider,
  LinkedInBrowserHealth,
  BrowserResult,
  LinkedInProfileEvidence,
  LinkedInSearchSpec,
  LinkedInSearchResult,
  LinkedInActionResult,
  LinkedInConnectionState,
  LinkedInConversationResult,
  ApprovedMessage
} from './ILinkedInBrowserProvider';

export class MockLinkedInBrowserProvider implements ILinkedInBrowserProvider {
  private healthState: LinkedInBrowserHealth = 'not_running'; // Default to not_running to test lifecycle

  async ensureBrowserRunning(): Promise<BrowserResult> {
    if (this.healthState === 'not_running') {
      this.healthState = 'ready'; // Mock successful start
    }
    return { success: true, health: this.healthState };
  }

  // For testing failure states explicitly
  setMockHealth(state: LinkedInBrowserHealth) {
    this.healthState = state;
  }

  async checkHealth(): Promise<LinkedInBrowserHealth> {
    return this.healthState;
  }

  async openProfile(profileUrl: string): Promise<BrowserResult> {
    if (this.healthState !== 'ready') return { success: false, health: this.healthState, errorReason: 'Browser not ready' };
    console.log(`[MockLinkedIn] Opened profile: ${profileUrl}`);
    return { success: true, health: this.healthState };
  }

  async extractProfile(profileUrl: string): Promise<LinkedInProfileEvidence | null> {
    if (this.healthState !== 'ready') return null;
    
    if (profileUrl.includes('extraction-failure')) return null;
    if (profileUrl.includes('missing-field')) {
      return {
        linkedinUrl: profileUrl,
        name: 'Missing Fields User',
        connectionState: 'not_connected',
        extractedAt: new Date().toISOString()
      };
    }

    return {
      linkedinUrl: profileUrl,
      name: 'Mock User',
      firstName: 'Mock',
      lastName: 'User',
      headline: 'Mock Headline',
      currentCompany: 'Mock Company',
      location: 'San Francisco, CA',
      about: 'Mock About',
      openToWork: false,
      connectionState: 'not_connected',
      extractedAt: new Date().toISOString()
    };
  }

  async search(searchSpec: LinkedInSearchSpec): Promise<LinkedInSearchResult> {
    if (this.healthState !== 'ready') return { success: false, results: [], health: this.healthState };
    
    if ((searchSpec.keywordQueries && searchSpec.keywordQueries.includes('malformed'))) {
      return {
        success: true,
        health: this.healthState,
        results: [
          { linkedinUrl: 'not-a-url', name: 'Malformed', connectionState: 'not_connected', extractedAt: new Date().toISOString() } as any
        ]
      };
    }

    return {
      success: true,
      health: this.healthState,
      results: [
        {
          linkedinUrl: 'https://www.linkedin.com/in/normal-user',
          name: 'Normal User',
          headline: 'Normal Headline',
          location: 'Normal Location',
          connectionState: 'not_connected',
          extractedAt: new Date().toISOString()
        } as any,
        {
          linkedinUrl: 'https://www.linkedin.com/in/duplicate-user', // Same URL returned twice
          name: 'Duplicate User',
          connectionState: 'not_connected',
          extractedAt: new Date().toISOString()
        } as any,
        {
          linkedinUrl: 'https://www.linkedin.com/in/duplicate-user',
          name: 'Duplicate User',
          connectionState: 'not_connected',
          extractedAt: new Date().toISOString()
        } as any
      ]
    };
  }

  async sendConnectionInvite(profileUrl: string, message?: string): Promise<LinkedInActionResult> {
    if (this.healthState !== 'ready') {
      return { success: false, failureReason: 'Browser not ready', health: this.healthState };
    }
    console.log(`[MockLinkedIn] Sent invite to ${profileUrl} with note: ${message || 'none'}`);
    return {
      success: true,
      providerEventId: crypto.randomUUID(),
      executedAt: new Date().toISOString(),
      health: this.healthState
    };
  }

  async readConnectionState(profileUrl: string): Promise<LinkedInConnectionState> {
    if (this.healthState !== 'ready') console.log(profileUrl);
    return 'unknown';
    return 'connected';
  }

  async readConversation(profileUrl: string): Promise<LinkedInConversationResult> {
    if (this.healthState !== 'ready') {
      return { success: false, profileUrl, messages: [], health: this.healthState };
    }
    return {
      success: true,
      profileUrl,
      messages: [],
      health: this.healthState
    };
  }

  async sendMessage(profileUrl: string, message: ApprovedMessage): Promise<LinkedInActionResult> {
    if (this.healthState !== 'ready') {
      return { success: false, failureReason: 'Browser not ready', health: this.healthState };
    }
    console.log(`[MockLinkedIn] Sent message to ${profileUrl}: ${message.content}`);
    return {
      success: true,
      providerEventId: crypto.randomUUID(),
      actionId: message.id,
      executedAt: new Date().toISOString(),
      health: this.healthState
    };
  }
}
