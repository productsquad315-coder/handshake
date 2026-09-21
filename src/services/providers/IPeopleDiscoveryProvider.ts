import { Prospect, PersonCandidate } from '@/data/mock';

export interface IPeopleDiscoveryProvider {
  id: string;
  name: string;
  isMock: boolean;
  
  discoverPeople(organization: Prospect): Promise<PersonCandidate[]>;
}
