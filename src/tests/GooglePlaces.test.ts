import { GooglePlacesSourcingProvider } from '../services/providers/GooglePlacesSourcingProvider';
import { DevelopmentMockSourcingProvider } from '../services/providers/DevelopmentMockSourcingProvider';
import { SourcingCriteria } from '../services/providers/ISourcingProvider';

export async function runTests() {
  const getApiKey = async () => 'test_api_key';
  const provider = new GooglePlacesSourcingProvider(getApiKey);
  
  // Create a mock criteria
  const criteria: SourcingCriteria = {
    segmentId: 'seg-1',
    segmentName: 'Healthcare Clinics',
    searchSpecification: 'Small to medium clinics',
    geography: { mode: 'include', countries: ['United States'], regions: [], cities: ['Austin'] },
    hardFilters: []
  };

  // Ensure Location extraction logic prioritizes cities
  // Using a mock fetch trick for testing is harder in this simple execution script without overriding global.fetch
  // But we can test the `extractLocation` by making it public or using cast.
  const locationStr = (provider as any).extractLocation(criteria);
  if (locationStr !== 'Austin') {
    throw new Error('Should extract Austin as location');
  }

  // Mock Provider determinism
  const mockProvider = new DevelopmentMockSourcingProvider();
  const res = await mockProvider.search(criteria, 5);
  if (res.length !== 5) {
     throw new Error('Mock provider should respect limit');
  }

  console.log('Provider configuration logic and mock limits test passed!');
}
