import { ICPSegment } from '../../data/mock';
import { LinkedInSearchSpec } from './ILinkedInBrowserProvider';

export class LinkedInSearchCompiler {
  /**
   * Deterministically compiles a high-level ICPSegment into a specific, executable LinkedInSearchSpec.
   * Separates the "Discovery" (keywords/location) from "Qualification" (the full narrative rubric).
   * Now performs intelligent keyword expansion to generate multiple bounded discovery queries.
   */
  static compile(segment: ICPSegment, entityType: 'company' | 'organization' | 'person' = 'organization'): LinkedInSearchSpec {
    const spec: LinkedInSearchSpec = {
      entityType,
      keywordQueries: [],
      locations: [],
      industries: [],
      companySizeBuckets: []
    };

    // 1. Keyword Expansion Strategy
    const queries = new Set<string>();
    
    // Extract base phrase (e.g., "Healthcare Clinics — Small & Medium" -> "Healthcare Clinics")
    const primaryNameSegment = segment.name.split(/[-—|]/)[0].trim();
    if (primaryNameSegment) {
      queries.add(primaryNameSegment);
      
      // If the phrase has common conjunctions/commas (e.g., "Healthcare Clinics, Hospitals"), split them
      const splitTokens = primaryNameSegment.split(/,| and | \& /i).map(s => s.trim()).filter(Boolean);
      if (splitTokens.length > 1) {
        splitTokens.forEach(t => queries.add(t));
      }
      
      // If there's a multi-word phrase like "Healthcare Clinics", try extracting the broader noun if possible
      // (Deterministic heuristic: if 2 words, split and add the first as a broader net)
      const words = primaryNameSegment.split(' ');
      if (words.length === 2 && words[0].length > 4) {
        queries.add(words[0]);
      }
    }

    // 2. Extract explicit discovery filters from hardFilters
    for (const filter of segment.hardFilters || []) {
      const field = filter.field.toLowerCase();
      
      if (entityType === 'person' && (field.includes('title') || field.includes('role'))) {
        spec.title = typeof filter.value === 'string' ? filter.value : Array.isArray(filter.value) ? filter.value.join(' OR ') : undefined;
      }
      
      if (entityType === 'company' || entityType === 'organization') {
        if (field.includes('industry')) {
          const values = Array.isArray(filter.value) ? filter.value : [filter.value];
          values.forEach(v => {
            if (typeof v === 'string') {
              spec.industries!.push(v);
              if (queries.size < 3) queries.add(v);
            }
          });
        }
        if (field.includes('companysize') || field.includes('size')) {
          const values = Array.isArray(filter.value) ? filter.value : [filter.value];
          values.forEach(v => {
             if (typeof v === 'string') spec.companySizeBuckets!.push(v);
          });
        }
      }
    }

    // Assign queries
    spec.keywordQueries = Array.from(queries);
    // Ensure we have at least one query (fallback to an empty string to just filter by location/industry if needed)
    if (spec.keywordQueries.length === 0) {
      spec.keywordQueries = [''];
    }

    // 3. Compile EXACT Geography into a location array
    spec.rawGeography = segment.geography;
    if (segment.geography && segment.geography.mode === 'include') {
      const countries = segment.geography.countries || [];
      const regions = segment.geography.regions || [];
      const cities = segment.geography.cities || [];
      
      spec.exactGeography = [];
      const exactLocations: string[] = [];
      
      // If we have a city, region, country combo, we build exact objects
      if (cities.length > 0) {
        cities.forEach(city => {
           spec.exactGeography!.push({ city, region: regions[0], country: countries[0] });
        });
      } else if (regions.length > 0) {
        regions.forEach(region => {
           spec.exactGeography!.push({ region, country: countries[0] });
        });
      } else if (countries.length > 0) {
        countries.forEach(country => {
           spec.exactGeography!.push({ country });
        });
      }

      if (cities.length > 0) {
        cities.forEach(city => {
          let str = city;
          if (regions.length > 0) str += ', ' + regions[0];
          if (countries.length > 0) str += ', ' + countries[0];
          exactLocations.push(str);
        });
      } else if (regions.length > 0) {
        regions.forEach(region => {
          let str = region;
          if (countries.length > 0) str += ', ' + countries[0];
          exactLocations.push(str);
        });
      } else if (countries.length > 0) {
        exactLocations.push(...countries);
      }
      
      spec.locations = exactLocations;
    }

    return spec;
  }
}
