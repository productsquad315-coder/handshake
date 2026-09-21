export interface SendResult {
  success: boolean;
  providerMessageId?: string;
  sentAt?: string;
  provider: string;
  failureCode?: string;
  failureMessage?: string;
}

export interface EmailPayload {
  to: string;
  subject: string;
  body: string;
  messageId: string;
}

export type ProviderEnvironment = 'development' | 'live';

export interface ProviderConnectionStatus {
  status: 'Not connected' | 'Connecting' | 'Connected' | 'Authorization expired' | 'Error' | 'Revoked';
  account?: string;
  details?: {
    apiKeyConfigured: boolean;
    senderConfigured: boolean;
    webhookSecretConfigured: boolean;
    outboundReady: boolean;
    inboundReady: boolean;
  };
}

export interface IOutboundEmailProvider {
  environment: ProviderEnvironment;
  getStatus(): Promise<ProviderConnectionStatus>;
  authorize(): Promise<void>;
  revoke(): Promise<void>;
  send(payload: EmailPayload): Promise<SendResult>;
}
