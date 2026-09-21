import { useState, useEffect, useCallback, useRef } from 'react';
import { ICPSegment } from '@/data/mock';
import { icpSegmentService } from '@/services';

export function useIcpDraft() {
  const [data, setData] = useState<Partial<ICPSegment> | null>(null);
  const [saveStatus, setSaveStatus] = useState<'Saved just now' | 'Saving...' | 'Unsaved changes'>('Saved just now');
  const [isInitializing, setIsInitializing] = useState(true);

  const saveTimeoutRef = useRef<NodeJS.Timeout>();
  const latestDataRef = useRef<Partial<ICPSegment> | null>(null);

  useEffect(() => {
    let isMounted = true;
    icpSegmentService.getDraft().then(draft => {
      if (isMounted) {
        latestDataRef.current = draft;
        setData(draft);
        setIsInitializing(false);
      }
    });
    return () => { isMounted = false; };
  }, []);

  const updateData = useCallback((updates: Partial<ICPSegment> | ((prev: Partial<ICPSegment>) => Partial<ICPSegment>)) => {
    setData(prev => {
      if (!prev) return prev;
      const resolvedUpdates = typeof updates === 'function' ? updates(prev) : updates;
      const nextData = { ...prev, ...resolvedUpdates };
      latestDataRef.current = nextData;
      
      setSaveStatus('Saving...');
      
      if (saveTimeoutRef.current) clearTimeout(saveTimeoutRef.current);

      saveTimeoutRef.current = setTimeout(() => {
        icpSegmentService.saveDraft(nextData).then(() => {
          setSaveStatus('Saved just now');
        }).catch(err => {
          console.error('Failed to save draft', err);
          setSaveStatus('Unsaved changes');
        });
      }, 500);
      
      return nextData;
    });
  }, []);

  const publishData = useCallback(async () => {
    if (saveTimeoutRef.current && latestDataRef.current) {
      clearTimeout(saveTimeoutRef.current);
      await icpSegmentService.saveDraft(latestDataRef.current);
    }
    return icpSegmentService.publishDraft();
  }, []);

  return { data, updateData, publishData, saveStatus, isInitializing };
}
