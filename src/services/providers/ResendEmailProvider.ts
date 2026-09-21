import { IOutboundEmailProvider, ProviderConnectionStatus, SendResult, EmailPayload } from './IOutboundEmailProvider';
import { IInboundEmailProvider, InboundEmailHandler, InboundEmailEvent } from './IInboundEmailProvider';

export class ResendEmailProvider implements IOutboundEmailProvider, IInboundEmailProvider {
  environment: 'development' | 'live' = 'live';
  private inboundHandler?: InboundEmailHandler;
  
  constructor(
    private getApiKey: () => Promise<string | null>,
    private getWebhookSecret: () => Promise<string | null>,
    private getSenderEmail: () => Promise<string | null>
  ) {}

  async getStatus(): Promise<ProviderConnectionStatus> {
    const apiKey = await this.getApiKey();
    const sender = await this.getSenderEmail();
    const webhookSecret = await this.getWebhookSecret();
    
    const details = {
      apiKeyConfigured: !!apiKey,
      senderConfigured: !!sender,
      webhookSecretConfigured: !!webhookSecret,
      outboundReady: false,
      inboundReady: !!webhookSecret
    };

    if (!apiKey) {
      return { status: 'Not connected', details };
    }

    try {
      const res = await fetch('https://api.resend.com/emails', {
        method: 'GET',
        headers: { Authorization: `Bearer ${apiKey}` }
      });
      
      if (res.status === 401 || res.status === 403) {
        return { status: 'Authorization expired', details };
      }
      
      if (res.ok && sender) {
        details.outboundReady = true;
      }
      
      return { status: 'Connected', account: sender || 'Unknown', details };
    } catch (e) {
      return { status: 'Error', details };
    }
  }

    async authorize(): Promise<void> {}
  async revoke(): Promise<void> {}

  async send(payload: EmailPayload): Promise<SendResult> {
    try {
      const apiKey = await this.getApiKey();
      if (!apiKey) {
        return { success: false, provider: 'Resend', failureCode: 'AUTH_REQUIRED', failureMessage: 'Missing Resend API Key.' };
      }

      const sender = await this.getSenderEmail();
      if (!sender) {
        return { success: false, provider: 'Resend', failureCode: 'CONFIGURATION_ERROR', failureMessage: 'Missing Authorized Sender Email.' };
      }

      // We explicitly inject the Handshake messageId so it correlates inbound replies
      const requestBody = {
        from: sender,
        to: payload.to,
        subject: payload.subject,
        html: payload.body,
        text: payload.body.replace(/<[^>]+>/g, ''), // Strip HTML roughly if they prefer text
        headers: {
          'X-Handshake-Message-Id': payload.messageId
        }
      };

      const res = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${apiKey}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(requestBody)
      });

      const data = await res.json();

      if (!res.ok) {
        return {
          success: false,
          provider: 'Resend',
          failureCode: data.name || 'API_ERROR',
          failureMessage: data.message || JSON.stringify(data)
        };
      }

      return {
        success: true,
        provider: 'Resend',
        providerMessageId: data.id, // Resend's real ID
        sentAt: new Date().toISOString()
      };
    } catch (e: any) {
      return {
        success: false,
        provider: 'Resend',
        failureCode: 'NETWORK_ERROR',
        failureMessage: e.message || 'Unknown network error occurred.'
      };
    }
  }

  async startListening(handler: InboundEmailHandler): Promise<void> {
    this.inboundHandler = handler;
    
    // Only in Electron environment
    if (typeof window !== 'undefined' && (window as any).electronAPI && (window as any).electronAPI.startWebhookServer) {
      await (window as any).electronAPI.startWebhookServer(3000);
      
      (window as any).electronAPI.onWebhookReceived(async (data: { body: string, headers: Record<string, string>, authenticity?: 'verified'|'failed'|'unverified' }) => {
        await this.processWebhookPayload(data.body, data.headers, data.authenticity || 'unverified');
      });
    } else {
      console.warn('[ResendProvider] Not in Electron environment; Webhook server not started.');
    }
  }

  async stopListening(): Promise<void> {
    this.inboundHandler = undefined;
    if (typeof window !== 'undefined' && (window as any).electronAPI && (window as any).electronAPI.stopWebhookServer) {
      await (window as any).electronAPI.stopWebhookServer();
    }
  }

  private async processWebhookPayload(rawBody: string, _headers: Record<string, string>, authenticity: 'verified' | 'failed' | 'unverified' = 'unverified'): Promise<void> {
    if (!this.inboundHandler) return;

    let payload: any;
    try {
      payload = JSON.parse(rawBody);
    } catch (e) {
      console.error('[ResendProvider] Failed to parse webhook JSON payload');
      return;
    }

    if (payload.type !== 'email.received') return;

    const data = payload.data;
    if (!data) return;

    const event: InboundEmailEvent = {
      provider: 'Resend',
      providerEventId: payload.id || crypto.randomUUID(),
      providerMessageId: data.id,
      from: {
        email: typeof data.from === 'string' ? this.extractEmail(data.from) : this.extractEmail(data.from?.email || ''),
        name: typeof data.from === 'string' ? '' : data.from?.name
      },
      to: [{ email: this.extractEmail(data.to?.[0] || '') }],
      subject: data.subject || 'No Subject',
      bodyText: data.text || data.html || '',
      receivedAt: data.created_at || new Date().toISOString(),
      inReplyToProviderMessageId: data.in_reply_to,
      authenticity
    };

    await this.inboundHandler(event);
  }

  private extractEmail(field: string): string {
    const match = field.match(/<([^>]+)>/);
    return match ? match[1] : field;
  }

  }
