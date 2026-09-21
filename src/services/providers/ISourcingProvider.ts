import { Prospect, ICPSegment } from '@/data/mock';

export interface SourcingCriteria {
  segmentId: string;
  segmentName: string;
  searchSpecification: string;
  geography?: ICPSegment['geography'];
  hardFilters?: ICPSegment['hardFilters'];
}

export interface ISourcingProvider {
  id: string;
  name: string;
  isMock: boolean;
  
  /**
   * Search for prospects matching the given criteria
   */
  search(criteria: SourcingCriteria, limit?: number): Promise<Prospect[]>;
}
