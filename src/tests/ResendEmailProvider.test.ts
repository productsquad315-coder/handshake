import { ResendEmailProvider } from '../services/providers/ResendEmailProvider';
import { EmailPayload } from '../services/providers/IOutboundEmailProvider';

// Polyfill fetch
(global as any).fetch = async (_url: string, _opts: any) => {
  return {
    ok: true,
    status: 200,
    json: async () => ({ id: 're_123456789' })
  };
};

export async function runResendTests() {
  console.log('--- STARTING RESEND ADAPTER TESTS ---');
  
  const provider = new ResendEmailProvider(
    async () => 're_test_key',
    async () => 'whsec_testsecret',
    async () => 'hello@example.com'
  );

  // 1. Test Send
  const payload: EmailPayload = {
    to: 'test@example.com',
    subject: 'Test',
    body: '<p>HTML</p>',
    messageId: 'msg-1'
  };

  const result = await provider.send(payload);
  if (!result.success || result.providerMessageId !== 're_123456789') {
    throw new Error('Failed to send or parse providerMessageId');
  }
  console.log('PASS: Outbound payload serialization and response parsing.');

  // 2. Test Inbound Webhook Parsing (Skipping strict crypto check by mocking WebCrypto in Node)
  // Just testing the payload mapping logic.
  let handlerCalled = false;
  provider['inboundHandler'] = async (event: any) => {
    if (event.providerMessageId !== 're_9876') throw new Error('Bad providerMessageId');
    if (event.from.email !== 'reply@test.com') throw new Error('Bad from email');
    handlerCalled = true;
  };

  // Mocking WebCrypto since we're in Node
  if (typeof window === 'undefined') {
    (global as any).window = {
      crypto: {
        subtle: {
          importKey: async () => 'key',
          sign: async () => new Uint8Array([1,2,3])
        }
      }
    };
  }

  await provider['processWebhookPayload'](JSON.stringify({
    type: 'email.received',
    id: 'evt_123',
    data: {
      id: 're_9876',
      from: 'John <reply@test.com>',
      to: ['hello@example.com'],
      subject: 'Re: Test',
      text: 'Yes.',
      created_at: new Date().toISOString(),
      in_reply_to: 're_123456789'
    }
  }), {
    'svix-id': '1',
    'svix-timestamp': '123',
    'svix-signature': 'v1=AQID' // matches mocked sign [1,2,3] base64 -> AQID
  });

  if (!handlerCalled) {
    throw new Error('Inbound handler was not called.');
  }
  console.log('PASS: Inbound webhook mapping and signature handling.');

  console.log('--- ALL RESEND ADAPTER TESTS PASSED ---');
}
