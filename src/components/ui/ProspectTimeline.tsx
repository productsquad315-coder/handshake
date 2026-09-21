import { useEffect, useState } from 'react';
import { Event } from '@/data/mock';
import { eventService } from '@/services';
import { StatusBadge } from '@/components/ui/StatusBadge';

export function ProspectTimeline({ prospectId }: { prospectId: string }) {
  const [events, setEvents] = useState<Event[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    eventService.getProspectEvents(prospectId).then(data => {
      setEvents(data);
      setLoading(false);
    });
  }, [prospectId]);

  if (loading) return <div className="text-content-muted p-4">Loading timeline...</div>;

  if (events.length === 0) {
    return (
      <div className="text-center p-8 text-content-muted">
        No events found for this prospect.
      </div>
    );
  }

  return (
    <div className="space-y-4 relative before:absolute before:inset-0 before:ml-4 before:-translate-x-px md:before:mx-auto md:before:translate-x-0 before:h-full before:w-0.5 before:bg-border">
      {events.map((event) => {
        const date = new Date(event.timestamp);
        
        let color = 'bg-surface-secondary';
        let borderColor = 'border-border';
        
        if (event.type.includes('approved') || event.type.includes('qualified') || event.type.includes('booked')) {
          borderColor = 'border-semantic-success';
        } else if (event.type.includes('rejected') || event.type.includes('blocked') || event.type.includes('halted')) {
          borderColor = 'border-semantic-danger';
        } else if (event.type.includes('reply')) {
          borderColor = 'border-semantic-info';
        }

        return (
          <div key={event.id} className="relative flex items-center justify-between md:justify-normal md:odd:flex-row-reverse group is-active">
            {/* Timeline Dot */}
            <div className={`flex items-center justify-center w-8 h-8 rounded-full border-2 ${borderColor} bg-surface shrink-0 md:order-1 md:group-odd:-translate-x-1/2 md:group-even:translate-x-1/2 shadow-sm z-10 mx-auto`}>
              <div className={`w-2 h-2 rounded-full ${color}`}></div>
            </div>

            {/* Event Card */}
            <div className="w-[calc(100%-3rem)] md:w-[calc(50%-2rem)] p-4 rounded-lg border border-border bg-surface shadow-sm">
              <div className="flex flex-col gap-1 mb-2">
                <div className="flex justify-between items-start">
                  <h4 className="text-small font-semibold text-content capitalize">{event.type.replace(/_/g, ' ')}</h4>
                  <span className="text-metadata text-content-tertiary">
                    {date.toLocaleDateString()} {date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </span>
                </div>
                {event.outcome && <p className="text-small text-content-muted">{event.outcome}</p>}
              </div>

              {(event.previousState || event.nextState) && (
                <div className="flex items-center gap-2 mt-3 text-metadata text-content-tertiary">
                  {event.previousState && <span className="line-through">{event.previousState}</span>}
                  {event.previousState && <span>→</span>}
                  {event.nextState && <StatusBadge status="neutral" label={event.nextState} />}
                </div>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}
