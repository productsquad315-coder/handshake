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

declare global {
  interface Window {
    electronAPI: any;
  }
}

export class RealLinkedInBrowserProvider implements ILinkedInBrowserProvider {
  async ensureBrowserRunning(): Promise<BrowserResult> {
    if (typeof window !== 'undefined' && window.electronAPI && window.electronAPI.linkedin) {
      return await window.electronAPI.linkedin.ensureBrowserRunning();
    }
    return { success: false, health: 'not_running', errorReason: 'Electron API unavailable' };
  }

  async checkHealth(): Promise<LinkedInBrowserHealth> {
    if (typeof window !== 'undefined' && window.electronAPI && window.electronAPI.linkedin) {
      return await window.electronAPI.linkedin.checkHealth();
    }
    return 'not_running';
  }

  async openProfile(profileUrl: string): Promise<BrowserResult> {
    if (typeof window !== 'undefined' && window.electronAPI && window.electronAPI.linkedin) {
      return await window.electronAPI.linkedin.openProfile(profileUrl);
    }
    return { success: false, health: 'not_running', errorReason: 'Electron API unavailable' };
  }

  async extractProfile(profileUrl: string): Promise<LinkedInProfileEvidence | null> {
    if (typeof window !== 'undefined' && window.electronAPI && window.electronAPI.linkedin) {
      const result = await window.electronAPI.linkedin.extractProfile(profileUrl);
      if (result.success && result.data) {
        return {
          linkedinUrl: profileUrl,
          name: result.data.name,
          firstName: result.data.firstName,
          lastName: result.data.lastName,
          headline: result.data.headline,
          location: result.data.location,
          currentCompany: result.data.currentCompany,
          about: result.data.about,
          openToWork: result.data.openToWork,
          connectionState: result.data.connectionState as LinkedInConnectionState,
          extractedAt: result.data.extractedAt,
        };
      }
    }
    return null;
  }

  async search(searchSpec: LinkedInSearchSpec): Promise<LinkedInSearchResult> {
    if (typeof window !== 'undefined' && window.electronAPI && window.electronAPI.linkedin) {
      const result = await window.electronAPI.linkedin.search(searchSpec);
      if (result.success) {
        return {
          success: true,
          health: result.health,
          results: result.results.map((r: any) => ({
            linkedinUrl: r.linkedinUrl,
            name: r.name,
            headline: r.headline,
            location: r.location,
            connectionState: r.connectionState as LinkedInConnectionState,
            extractedAt: r.extractedAt,
          })),
        };
      }
      return { success: false, health: result.health, results: [] };
    }
    return { success: false, health: 'not_running', results: [] };
  }

  // Action methods explicitly reject in read-only phase M34
  async sendConnectionInvite(_profileUrl: string, _message?: string): Promise<LinkedInActionResult> {
    return { success: false, health: 'ready', failureReason: 'M34 Read-Only Boundary: Actions disabled' };
  }

  async readConnectionState(_profileUrl: string): Promise<LinkedInConnectionState> {
    return 'unknown';
  }

  async readConversation(_profileUrl: string): Promise<LinkedInConversationResult> {
    return { success: false, profileUrl: _profileUrl, messages: [], health: 'ready' };
  }

  async sendMessage(_profileUrl: string, _message: ApprovedMessage): Promise<LinkedInActionResult> {
    return { success: false, health: 'ready', failureReason: 'M34 Read-Only Boundary: Actions disabled' };
  }
}
