import { IOutboundEmailProvider, ProviderConnectionStatus, SendResult, EmailPayload } from './IOutboundEmailProvider';
import { IInboundEmailProvider, InboundEmailHandler, InboundEmailEvent } from './IInboundEmailProvider';

import { ILinkedInBrowserProvider, LinkedInActionResult, ApprovedMessage, LinkedInBrowserHealth } from './ILinkedInBrowserProvider';

export class DevelopmentMockEmailProvider implements IOutboundEmailProvider, IInboundEmailProvider, ILinkedInBrowserProvider {
  environment: 'development' | 'live' = 'development';
  private isConnected = false;
  private account = 'mock-authorized@example.com';
  private shouldTimeout = false;
  private inboundHandler?: InboundEmailHandler;
  public lastPayload: EmailPayload | null = null;
  
  // ILinkedInBrowserProvider implementation
  async checkHealth(): Promise<LinkedInBrowserHealth> { return 'ready'; }
  async openProfile(): Promise<any> { return { success: true, health: 'ready' }; }
  async extractProfile(): Promise<any> { return null; }
  async search(): Promise<any> { return { success: true, results: [], health: 'ready' }; }
  async sendConnectionInvite(url: string, note?: string): Promise<LinkedInActionResult> {
    this.lastPayload = { to: url, subject: 'Connection Invite', body: note || '', messageId: 'invite' };
    return { success: true, providerEventId: crypto.randomUUID(), executedAt: new Date().toISOString(), health: 'ready' };
  }
  async readConnectionState(): Promise<any> { return 'unknown'; }
  async readConversation(): Promise<any> { return { success: true, profileUrl: '', messages: [], health: 'ready' }; }
  async sendMessage(url: string, message: ApprovedMessage): Promise<LinkedInActionResult> {
    this.lastPayload = { to: url, subject: 'LinkedIn Message', body: message.content, messageId: message.id };
    return { success: true, actionId: message.id, providerEventId: crypto.randomUUID(), executedAt: new Date().toISOString(), health: 'ready' };
  }

  setShouldTimeout(value: boolean) {
    this.shouldTimeout = value;
  }

  async getStatus(): Promise<ProviderConnectionStatus> {
    if (this.isConnected) {
      return { status: 'Connected', account: this.account };
    }
    return { status: 'Not connected' };
  }

  async authorize(): Promise<void> {
    this.isConnected = true;
  }

  async revoke(): Promise<void> {
    this.isConnected = false;
  }

  async send(payload: EmailPayload): Promise<SendResult> {
    if (!this.isConnected) {
      return {
        success: false,
        provider: 'DevelopmentMock',
        failureCode: 'AUTH_REQUIRED',
        failureMessage: 'Development Mock Provider is not connected.'
      };
    }

    if (this.shouldTimeout) {
      throw new Error('Simulated network timeout');
    }

    console.log('[Development Simulation] No external email was sent.');
    console.log('[Development Simulation] Would have sent to: ' + payload.to);

    return {
      success: true,
      provider: 'DevelopmentMock',
      providerMessageId: 'mock-msg-' + payload.messageId,
      sentAt: new Date().toISOString()
    };
  }

  async startListening(handler: InboundEmailHandler): Promise<void> {
    this.inboundHandler = handler;
    console.log('[Development Simulation] Started listening for inbound emails.');
  }

  async stopListening(): Promise<void> {
    this.inboundHandler = undefined;
    console.log('[Development Simulation] Stopped listening for inbound emails.');
  }

  // Support optionally forcing an authenticity failure for testing
  async simulateInboundReply(inReplyToProviderMessageId: string, fromEmail: string, bodyText: string, authenticity: 'verified' | 'failed' | 'unverified' = 'verified') {
    if (!this.inboundHandler) {
      throw new Error('No inbound handler registered.');
    }

    const event: InboundEmailEvent = {
      provider: 'DevelopmentMock',
      providerEventId: 'evt-' + Date.now() + Math.random(),
      providerMessageId: 'inbound-msg-' + Date.now(),
      from: { email: fromEmail },
      to: [{ email: this.account }],
      subject: 'Re: Simulation',
      bodyText,
      receivedAt: new Date().toISOString(),
      inReplyToProviderMessageId,
      authenticity
    };

    await this.inboundHandler(event);
  }
}
