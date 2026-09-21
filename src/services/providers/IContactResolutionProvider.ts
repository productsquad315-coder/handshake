import { Prospect, PersonCandidate, ContactCandidate } from '@/data/mock';

export interface IContactResolutionProvider {
  id: string;
  name: string;
  
  resolveContacts(prospect: Prospect, person?: PersonCandidate): Promise<ContactCandidate[]>;
}
