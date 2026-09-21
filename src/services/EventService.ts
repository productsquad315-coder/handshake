import { Event } from '@/data/mock';
import { EventRepository } from '@/repositories/EventRepository';

export class EventService {
  constructor(private eventRepository: EventRepository) {}

  async logEvent(partialEvent: Omit<Event, 'id' | 'timestamp'>): Promise<Event> {
    const event: Event = {
      ...partialEvent,
      id: `evt_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`,
      timestamp: new Date().toISOString(),
    };
    
    await this.eventRepository.addEvent(event);
    return event;
  }

  async getProspectEvents(prospectId: string): Promise<Event[]> {
    return this.eventRepository.getEventsForProspect(prospectId);
  }
}
