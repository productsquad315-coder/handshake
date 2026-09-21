import { InboundEventRepository } from '@/repositories/InboundEventRepository';
import { InboundDeliveryBoundary } from './InboundDeliveryBoundary';
import { GovernedExecutor } from './GovernedExecutor';
import { MessageInvalidator } from './MessageInvalidator';
import { WithdrawalService } from './WithdrawalService';
import { ExperimentRepository } from '@/repositories/ExperimentRepository';
import { ExperimentService } from './ExperimentService';
import { LocalStorageAdapter } from '@/infrastructure/storage/LocalStorageAdapter';
import { BrandProfileRepository } from '@/repositories/BrandProfileRepository';
import { BrandProfileService, ProfileStatus } from './BrandProfileService';
import { ICPSegmentRepository } from '@/repositories/ICPSegmentRepository';
import { ICPSegmentService } from './ICPSegmentService';
import { ProspectRepository } from '@/repositories/ProspectRepository';
import { SourcingService } from './SourcingService';
import { EnrichmentService } from './EnrichmentService';
import { QualificationService } from './QualificationService';
import { MessageRepository } from '@/repositories/MessageRepository';
import { ComposerService } from './ComposerService';
import { ActionRepository } from '@/repositories/ActionRepository';
import { SequencerService } from './SequencerService';
import { HealthRepository } from '@/repositories/HealthRepository';
import { GovernorService } from './GovernorService';
import { RuntimeRepository } from '@/runtime/RuntimeRepository';
import { MockExecutionAdapter } from '@/runtime/MockExecutionAdapter';
import { ExecutionRuntime } from '@/runtime/ExecutionRuntime';
import { EventRepository } from '@/repositories/EventRepository';
import { EventService } from './EventService';
import { SnippetRepository } from '@/repositories/SnippetRepository';
import { SnippetService } from './SnippetService';

// Lightweight DI Container
export const storageAdapter = new LocalStorageAdapter();
export const brandProfileRepository = new BrandProfileRepository(storageAdapter);
export const brandProfileService = new BrandProfileService(brandProfileRepository);

export const icpSegmentRepository = new ICPSegmentRepository(storageAdapter);
export const icpSegmentService = new ICPSegmentService(icpSegmentRepository);

export const eventRepository = new EventRepository(storageAdapter);
export const eventService = new EventService(eventRepository);

export const prospectRepository = new ProspectRepository(storageAdapter);
import { DevelopmentMockSourcingProvider } from './providers/DevelopmentMockSourcingProvider';

import { RealLinkedInBrowserProvider } from './providers/RealLinkedInBrowserProvider';
export const linkedinBrowserProvider = new RealLinkedInBrowserProvider();

export const sourcingProvider = new DevelopmentMockSourcingProvider();

export const sourcingService = new SourcingService(prospectRepository, icpSegmentService, eventService, linkedinBrowserProvider);
import { GooglePlacesSourcingProvider } from './providers/GooglePlacesSourcingProvider';
export const googlePlacesProvider = new GooglePlacesSourcingProvider(async () => {
  if (typeof window !== 'undefined' && (window as any).electronAPI) {
    return await (window as any).electronAPI.storeGetSecure( 'GOOGLE_PLACES_API_KEY');
  }
  return localStorage.getItem('GOOGLE_PLACES_API_KEY');
});
sourcingService.registerProvider(sourcingProvider);
sourcingService.registerProvider(googlePlacesProvider);


export const enrichmentService = new EnrichmentService(prospectRepository, eventService, linkedinBrowserProvider);
export const qualificationService = new QualificationService(prospectRepository, icpSegmentService, eventService);

export const messageRepository = new MessageRepository(storageAdapter);
export const messageInvalidator = new MessageInvalidator(messageRepository);

import { InboxRepository } from '@/repositories/InboxRepository';
import { SuppressionRepository } from '@/repositories/SuppressionRepository';
import { InboxService } from './InboxService';
export const inboxRepository = new InboxRepository(storageAdapter);
export const suppressionRepository = new SuppressionRepository(storageAdapter);

import { HandoffRepository } from '@/repositories/HandoffRepository';
import { HandoffService } from './HandoffService';
export const handoffRepository = new HandoffRepository(storageAdapter);
export const handoffService = new HandoffService(handoffRepository, prospectRepository, eventService);

export const actionRepository = new ActionRepository(storageAdapter);

export const snippetRepository = new SnippetRepository(storageAdapter);
export const experimentRepository = new ExperimentRepository(storageAdapter);
export const snippetService = new SnippetService(snippetRepository, messageRepository, inboxRepository, handoffRepository, eventService);
// Ensure defaults exist
snippetService.seedDefaultSnippets();

export const experimentService = new ExperimentService(
  experimentRepository, 
  eventService, 
  prospectRepository, 
  messageRepository,
  inboxRepository,
  handoffRepository,
  actionRepository
);

export const composerService = new ComposerService(messageRepository, prospectRepository, brandProfileService, eventService, snippetService, experimentService);

export const healthRepository = new HealthRepository(storageAdapter);
export const governorService = new GovernorService(healthRepository, eventService);

import { ResendEmailProvider } from './providers/ResendEmailProvider';
export const outboundEmailProvider = new ResendEmailProvider(
  async () => {
    if (typeof window !== 'undefined' && (window as any).electronAPI) {
      return await (window as any).electronAPI.storeGetSecure('RESEND_API_KEY');
    }
    return typeof localStorage !== 'undefined' ? localStorage.getItem('RESEND_API_KEY') : null;
  },
  async () => {
    if (typeof window !== 'undefined' && (window as any).electronAPI) {
      return await (window as any).electronAPI.storeGetSecure('RESEND_WEBHOOK_SECRET');
    }
    return typeof localStorage !== 'undefined' ? localStorage.getItem('RESEND_WEBHOOK_SECRET') : null;
  },
  async () => {
    if (typeof window !== 'undefined' && (window as any).electronAPI) {
      return await (window as any).electronAPI.storeGet('AUTHORIZED_SENDER_EMAIL');
    }
    return typeof localStorage !== 'undefined' ? localStorage.getItem('AUTHORIZED_SENDER_EMAIL') : null;
  }
);

export const governedExecutor = new GovernedExecutor(governorService, linkedinBrowserProvider, actionRepository, messageRepository, prospectRepository, eventService);
export const sequencerService = new SequencerService(actionRepository, messageRepository, prospectRepository, eventService);

export const runtimeRepository = new RuntimeRepository(storageAdapter, actionRepository, prospectRepository);
export const mockExecutionAdapter = new MockExecutionAdapter();
export const executionRuntime = new ExecutionRuntime(governorService, mockExecutionAdapter, runtimeRepository);

export const inboundEventRepository = new InboundEventRepository(storageAdapter);
export const inboxService = new InboxService(inboxRepository, suppressionRepository, prospectRepository, actionRepository, composerService, eventService);

export const inboundDeliveryBoundary = new InboundDeliveryBoundary(outboundEmailProvider, messageRepository, prospectRepository, inboundEventRepository, eventService, inboxService);
inboundDeliveryBoundary.start();


export const withdrawalService = new WithdrawalService(prospectRepository, actionRepository, governorService, eventService);

export type { ProfileStatus };