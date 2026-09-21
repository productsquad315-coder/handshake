// @ts-nocheck
import { SourcingService } from '../services/SourcingService';
import { MockLinkedInBrowserProvider } from '../services/providers/MockLinkedInBrowserProvider';
import { LocalStorageAdapter } from '../infrastructure/storage/LocalStorageAdapter';
import { ProspectRepository } from '../repositories/ProspectRepository';
import { ICPSegmentRepository } from '../repositories/ICPSegmentRepository';
import { ICPSegmentService } from '../services/ICPSegmentService';
import { EventRepository } from '../repositories/EventRepository';
import { EventService } from '../services/EventService';
import { DevelopmentMockSourcingProvider } from '../services/providers/DevelopmentMockSourcingProvider';
import { GooglePlacesSourcingProvider } from '../services/providers/GooglePlacesSourcingProvider';

async function runTests() {
  const storage = new LocalStorageAdapter();
  await storage._clearInMemory();

  const provider = new MockLinkedInBrowserProvider();
  const prospectRepo = new ProspectRepository(storage);
  const segmentRepo = new ICPSegmentRepository(storage);
  const icpService = new ICPSegmentService(segmentRepo);
  const eventRepo = new EventRepository(storage);
  const eventService = new EventService(eventRepo);

  const sourcingService = new SourcingService(prospectRepo, icpService, eventService, provider);
  
  const mockSourcing = new DevelopmentMockSourcingProvider();
  const googlePlaces = new GooglePlacesSourcingProvider(async () => 'mock-key');
  
  sourcingService.registerProvider(mockSourcing);
  sourcingService.registerProvider(googlePlaces);

  const providers = sourcingService.getProviders();
  
  console.log('Test 1: Assert provider registry exposes LinkedIn');
  const linkedinProvider = providers.find(p => p.id === 'linkedin');
  if (!linkedinProvider) throw new Error('LinkedIn provider missing from registry');

  console.log('Test 2: Assert Sourcing provider options contain Dev, Google, LinkedIn');
  if (providers.length !== 3) throw new Error('Expected exactly 3 providers');
  if (!providers.find(p => p.id === 'mock')) throw new Error('Missing mock provider');
  if (!providers.find(p => p.id === 'google_places')) throw new Error('Missing Google provider');
  
  console.log('Test 3: Assert there is only one registered LinkedIn provider implementation');
  const linkedinProviders = providers.filter(p => p.id === 'linkedin');
  if (linkedinProviders.length > 1) throw new Error('Duplicate LinkedIn providers found');
  
  console.log('All tests passed.');
}
