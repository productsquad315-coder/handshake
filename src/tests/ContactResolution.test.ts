import { ManualContactProvider } from '../services/providers/ManualContactProvider';
import { PublicWebsiteContactProvider } from '../services/providers/PublicWebsiteContactProvider';
import { Prospect, PersonCandidate } from '../data/mock';

export async function runTests() {
  const manualProvider = new ManualContactProvider();
  const webProvider = new PublicWebsiteContactProvider();

  // MOCK PROSPECT
  const org: Prospect = {
    id: 'org1',
    company: 'Test Clinic',
    name: '',
    title: '',
    icpSegmentId: 'seg1',
    fitScore: 0,
    status: 'Sourced',
    createdAt: new Date().toISOString(),
    provenance: {
      provider: 'google_places',
      sourceUrl: 'https://testclinic.com',
      retrievedAt: new Date().toISOString()
    }
  };

  const person: PersonCandidate = {
    id: 'person1',
    prospectId: 'org1',
    fullName: 'Jane Smith',
    firstName: 'Jane',
    lastName: 'Smith',
    title: 'Founder',
    roleCategory: 'founder_owner',
    organizationName: 'Test Clinic',
    evidence: {
      sourceType: 'Public Website',
      excerpt: '"Jane Smith - Founder"',
      retrievedAt: new Date().toISOString()
    },
    provider: 'public_website',
    confidence: 'high',
    discoveredAt: new Date().toISOString(),
    status: 'selected'
  };

  // Test 1: Manual Provider generates correct model and verification state
  const manualContact = manualProvider.createManualContact('org1', 'person1', 'email', ' jane@example.com ', 'https://example.com');
  if (manualContact.value !== 'jane@example.com') throw new Error('Normalization (whitespace) failed');
  if (manualContact.verificationStatus !== 'unknown') throw new Error('Manual contact must have unknown verification');
  if (manualContact.provider !== 'manual') throw new Error('Provider must be manual');
  if (manualContact.personId !== 'person1') throw new Error('Did not assign to person');

  // Test 2: Web Provider heuristic extraction
  const html = "<html><body><a href='mailto:info@testclinic.com'>Contact Us</a> <a href='mailto:jane.smith@testclinic.com'>Email Jane</a></body></html>";
  const extractContacts = (webProvider as any).extractContacts.bind(webProvider);
  const contacts = extractContacts(html, 'https://testclinic.com', org, person);

  // We should have 2 contacts
  if (contacts.length !== 2) throw new Error('Should extract 2 contacts');
  
  const info = contacts.find((c: any) => c.value === 'info@testclinic.com');
  const jane = contacts.find((c: any) => c.value === 'jane.smith@testclinic.com');

  if (!info) throw new Error('info@ not found');
  if (!jane) throw new Error('jane.smith@ not found');

  // Verify generic goes to organization
  if (info.personId !== undefined) throw new Error('Generic email should be assigned to organization');
  
  // Verify personal matches and goes to person
  if (jane.personId !== 'person1') throw new Error('Personal email should be assigned to Jane');
  
  // Verify confidence split
  if (info.confidence !== 'high') throw new Error('Generic org email should be high confidence for org');
  if (jane.confidence !== 'high') throw new Error('Perfectly matched personal email should be high confidence for person');

  // Test 3: Readiness Model
  // Delivery readines is conceptually: org qualified && person selected && contact selected && status acceptable
  // This is a unit logic test:
  const isDeliveryReady = (p: Prospect) => {
     if (p.status !== 'Qualified' && p.status !== 'Approved') return false;
     if (!p.selectedDecisionMaker) return false;
     if (!p.selectedContact) return false;
     if (p.selectedContact.verificationStatus === 'invalid' || p.selectedContact.verificationStatus === 'unavailable') return false;
     return true;
  };

  org.status = 'Qualified';
  org.selectedDecisionMaker = person;
  org.selectedContact = jane;
  
  if (!isDeliveryReady(org)) throw new Error('Prospect should be delivery ready');

  if (org.selectedContact) org.selectedContact.verificationStatus = 'invalid';
  if (isDeliveryReady(org)) throw new Error('Prospect with invalid contact should not be ready');

  console.log('Contact Resolution tests passed!');
}
