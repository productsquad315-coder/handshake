import { Prospect } from '@/data/mock';
import { ISourcingProvider, SourcingCriteria } from './ISourcingProvider';

export class GooglePlacesSourcingProvider implements ISourcingProvider {
  id = 'google_places';
  name = 'Google Places';
  isMock = false;

  constructor(private getApiKey: () => Promise<string | null>) {}

  private extractLocation(criteria: SourcingCriteria): string {
    if (!criteria.geography || criteria.geography.mode === 'exclude') return '';
    const { cities, regions, countries } = criteria.geography;
    
    // Most specific to least specific
    if (cities && cities.length > 0) return cities[0];
    if (regions && regions.length > 0) return regions[0];
    if (countries && countries.length > 0) return countries[0];
    
    return '';
  }

  async search(criteria: SourcingCriteria, limit: number = 20): Promise<Prospect[]> {
    const apiKey = await this.getApiKey();
    if (!apiKey) {
      throw new Error('Google Places API key is not configured.');
    }

    const locationStr = this.extractLocation(criteria);
    // Use the segment name or searchSpecification to build a search intent.
    const query = `${criteria.searchSpecification || criteria.segmentName} ${locationStr}`.trim();
    
    if (!query) {
      throw new Error('Insufficient ICP or geography criteria to formulate a search query.');
    }

    try {
      // Using the New Google Places API (v1)
      const url = 'https://places.googleapis.com/v1/places:searchText';
      const requestBody = {
        textQuery: query,
        languageCode: 'en',
        maxResultCount: Math.min(limit, 20) // Google limits maxResultCount to 20 per page
      };

      const response = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Goog-Api-Key': apiKey,
          'X-Goog-FieldMask': 'places.id,places.displayName,places.primaryType,places.formattedAddress,places.websiteUri,places.nationalPhoneNumber,places.location'
        },
        body: JSON.stringify(requestBody)
      });

      if (!response.ok) {
        if (response.status === 401 || response.status === 403) {
           throw new Error('Authentication/configuration error: Invalid Google Places API Key or lack of permissions.');
        } else if (response.status === 429) {
           throw new Error('Google Places rate limit encountered. Try again later.');
        }
        throw new Error(`Google Places API returned ${response.status}: ${response.statusText}`);
      }

      const data = await response.json();
      const places = data.places || [];

      const now = new Date().toISOString();
      const prospects: Prospect[] = places.map((place: any) => {
        const companyName = place.displayName?.text || 'Unknown Organization';
        const rawWebsite = place.websiteUri || '';
        
        // Try to extract domain
        let domain = '';
        if (rawWebsite) {
          try {
             domain = new URL(rawWebsite).hostname.replace('www.', '');
          } catch(e) {}
        }
        
        return {
          id: crypto.randomUUID(),
          icpSegmentId: criteria.segmentId,
          name: '', // Decision maker not discovered
          company: companyName,
          domain: domain,
          title: '', // Not discovered
          location: place.formattedAddress || undefined,
          fitScore: 0,
          status: 'Sourced', // New state explicitly for organization discovery
          provenance: {
            provider: 'google_places',
            sourceId: place.id,
            sourceUrl: place.websiteUri || undefined,
            retrievedAt: now,
            confidence: 1
          },
          createdAt: now,
          enrichmentData: {
             industry: place.primaryType ? { value: place.primaryType, source: 'Google Places', timestamp: now, confidence: 'high' } : undefined,
             location: place.formattedAddress ? { value: place.formattedAddress, source: 'Google Places', timestamp: now, confidence: 'high' } : undefined,
             phone: place.nationalPhoneNumber ? { value: place.nationalPhoneNumber, source: 'Google Places', timestamp: now, confidence: 'high' } : undefined
          }
        } as Prospect;
      });

      return prospects;
    } catch (err: any) {
      if (err.message.includes('API key is not configured') || err.message.includes('Authentication') || err.message.includes('rate limit')) {
        throw err;
      }
      throw new Error(`Network error or unavailable provider: ${err.message}`);
    }
  }
}
