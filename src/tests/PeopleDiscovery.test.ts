import { PublicWebsitePeopleDiscoveryProvider } from '../services/providers/PublicWebsitePeopleDiscoveryProvider';
import { Prospect } from '../data/mock';

export async function runTests() {
  const provider = new PublicWebsitePeopleDiscoveryProvider();

  // Test 1: Provider exists and is not mock
  if (provider.id !== 'public_website') throw new Error('Invalid provider ID');
  if (provider.isMock) throw new Error('Provider should not be mock');

  // Test 2: Extraction logic
  const html = "<html><body><h1>Meet our team</h1><p>Dr. Jane Smith - Founder & Medical Director</p><div>John Doe - Practice Manager</div><span>Dr. Bob - Senior Physician</span></body></html>";

  const org: Prospect = {
    id: 'org1',
    company: 'Test Clinic',
    name: '',
    title: '',
    icpSegmentId: 'seg1',
    fitScore: 0,
    status: 'Sourced',
    createdAt: new Date().toISOString()
  };

  const extractCandidates = (provider as any).extractCandidates.bind(provider);
  const candidates = extractCandidates(html, 'https://testclinic.com/about', org);

  // Verification 1: Jane Smith
  const jane = candidates.find((c: any) => c.fullName.includes('Jane Smith'));
  if (!jane) throw new Error('Did not extract Jane Smith');
  if (jane.roleCategory !== 'founder_owner') throw new Error('Jane Smith should be founder_owner');
  if (!jane.evidence.excerpt.includes('Jane Smith')) throw new Error('Missing evidence for Jane');

  // Verification 2: John Doe
  const john = candidates.find((c: any) => c.fullName.includes('John Doe'));
  if (!john) throw new Error('Did not extract John Doe');
  if (john.roleCategory !== 'practice_manager') throw new Error('John Doe should be practice_manager');

  // Verification 3: Ranking
  const ranked = (provider as any).rankCandidates(candidates);
  if (ranked[0].fullName !== 'Jane Smith') throw new Error('Jane should be ranked highest');

  console.log('People Discovery tests passed!');
}
