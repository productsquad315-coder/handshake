import { ComposerService } from '../services/ComposerService';
import { MessageRepository } from '../repositories/MessageRepository';
import { ProspectRepository } from '../repositories/ProspectRepository';
import { BrandProfileService } from '../services/BrandProfileService';
import { BrandProfileRepository } from '../repositories/BrandProfileRepository';
import { LocalStorageAdapter } from '../infrastructure/storage/LocalStorageAdapter';
import { Prospect, BrandProfile } from '../data/mock';

export async function runTests() {
  const storage = new LocalStorageAdapter();
  const messageRepo = new MessageRepository(storage);
  const prospectRepo = new ProspectRepository(storage);
  const brandRepo = new BrandProfileRepository(storage);
  const brandService = new BrandProfileService(brandRepo);

  const composer = new ComposerService(messageRepo, prospectRepo, brandService);

  // Setup mock data
  const brand = {

    id: 'brand1',
    company: { name: 'Test Brand', type: 'Test', description: '' },
    offer: { name: '', description: '', deliveryModel: '' },
    outcomes: { primary: '', secondary: [] },
    positioning: { category: '', differentiators: [], alternatives: [], notStatement: '' },
    voice: { bannedPhrases: [] },
    createdAt: new Date().toISOString()
  } as unknown as BrandProfile;
  await brandRepo.saveProfile(brand);

  const prospect: Prospect = {
    id: 'p1',
    company: 'Target Corp',
    name: '',
    title: '',
    icpSegmentId: 'icp1',
    fitScore: 80,
    status: 'Approved',
    createdAt: new Date().toISOString()
  };
  await prospectRepo.saveProspects([prospect]);

  // Test 1: Generate fails without decision maker
  let failed = false;
  try {
    await composer.generateMessage('p1');
  } catch (e: any) {
    if (e.message.includes('Not ready: Decision maker not selected')) failed = true;
  }
  if (!failed) throw new Error('Should block message generation without decision maker');

  // Add person
  prospect.selectedDecisionMaker = {
    id: 'dm1',
    prospectId: 'p1',
    fullName: 'Jane Doe',
    title: 'Founder',
    roleCategory: 'founder_owner',
    organizationName: 'Target Corp',
    provider: 'manual',
    confidence: 'high',
    discoveredAt: new Date().toISOString(),
    status: 'selected',
    evidence: { sourceType: 'manual', excerpt: 'CEO', retrievedAt: '' }
  };
  await prospectRepo.saveProspects([prospect]);

  // Test 2: Generate fails without contact
  failed = false;
  try {
    await composer.generateMessage('p1');
  } catch (e: any) {
    if (e.message.includes('Not ready: Contact not selected')) failed = true;
  }
  if (!failed) throw new Error('Should block message generation without contact');

  // Add contact
  prospect.selectedContact = {
    id: 'c1',
    prospectId: 'p1',
    type: 'email',
    value: 'jane@target.com',
    normalizedValue: 'jane@target.com',
    sourceType: 'manual',
    provider: 'manual',
    confidence: 'high',
    verificationStatus: 'unknown',
    discoveredAt: new Date().toISOString(),
    status: 'selected'
  };
  await prospectRepo.saveProspects([prospect]);

  // Now it passes delivery gate... but might fail because no snippets exist. Let's mock snippets.
  // Actually, we can test QA logic directly via private method.
  
  const performQA = (composer as any).performQA.bind(composer);
  const q1 = performQA("Hi, I saw your recent post on LinkedIn.");
  if (q1.status !== 'failed') throw new Error('Should fail QA for fabricated phrase');

  const q2 = performQA("Your clinic is growing rapidly.");
  if (q2.status !== 'failed') throw new Error('Should fail QA for fabricated growth claim');

  const q3 = performQA("We help clinics like yours.");
  if (q3.status !== 'passed') throw new Error('Should pass QA for benign phrase');

  console.log('Outbound Readiness tests passed!');
}
