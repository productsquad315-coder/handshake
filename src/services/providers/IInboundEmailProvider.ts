export interface InboundEmailEvent {
  provider: string;
  providerEventId: string;
  providerMessageId?: string;
  providerThreadId?: string;

  from: {
    email: string;
    name?: string;
  };
  to: Array<{
    email: string;
    name?: string;
  }>;
  cc?: Array<{
    email: string;
    name?: string;
  }>;

  subject: string;
  bodyText: string;
  receivedAt: string;
  inReplyToProviderMessageId?: string;
  references?: string[];
  rawMetadata?: Record<string, unknown>;

  // Explicit verification result from the provider boundary
  authenticity: 'verified' | 'failed' | 'unverified';
}

export type InboundEmailHandler = (event: InboundEmailEvent) => Promise<void>;

export interface IInboundEmailProvider {
  startListening(handler: InboundEmailHandler): Promise<void>;
  stopListening(): Promise<void>;
}
