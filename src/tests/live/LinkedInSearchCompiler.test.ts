// @ts-nocheck
import { LinkedInSearchCompiler } from '../../services/providers/LinkedInSearchCompiler';
import { ICPSegment } from '../../data/mock';

export async function runCompilerTest() {
  console.log('--- STARTING COMPILER TEST ---');
  
  const mockSegment: ICPSegment = {
    id: 'test-1',
    brandId: 'b-1',
    name: 'Healthcare Clinics — Small & Medium',
    description: '',
    hardFilters: [
      { id: '1', field: 'companySize', condition: 'range', value: '5-200' },
      { id: '2', field: 'industry', condition: 'equals', value: 'Hospital & Health Care' },
    ],
    scoringRubric: [],
    evidenceMapping: [],
    searchSpecification: 'Find small and mid-sized healthcare clinics that have an active patient-facing business...',
    geography: {
      mode: 'include',
      countries: ['United States'],
      regions: ['California'],
      cities: ['San Francisco']
    },
    version: 1,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  };

  const spec = LinkedInSearchCompiler.compile(mockSegment, 'company');
  console.log('Compiled Spec:', spec);

  if (spec.entityType !== 'company') {
    console.error('Failed: entityType should be company');
    return false;
  }
  if (!spec.keywordQueries.includes('Healthcare Clinics')) {
    console.error('Failed: keywordQueries should include "Healthcare Clinics"');
    return false;
  }
  if (!spec.industries.includes('Hospital & Health Care')) {
    console.error('Failed: industries should include "Hospital & Health Care"');
    return false;
  }
  if (!spec.locations.includes('San Francisco')) {
    console.error('Failed: locations should include "San Francisco"');
    return false;
  }

  console.log('--- COMPILER TEST PASSED ---');
  return true;
}

const isMain = import.meta.url === `file://${process.argv[1].replace(/\\/g, '/')}`;
if (isMain || process.argv[1].includes('LinkedInSearchCompiler.test')) {
  runCompilerTest().then(success => {
    if (!success) process.exit(1);
    process.exit(0);
  });
}
