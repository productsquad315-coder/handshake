import { useState, useEffect, useCallback, useRef } from 'react';
import { BrandProfile } from '@/data/mock';
import { brandProfileService } from '@/services';

export function useBrandProfileDraft() {
  const [data, setData] = useState<Partial<BrandProfile> | null>(null);
  const [saveStatus, setSaveStatus] = useState<'Saved just now' | 'Saving...' | 'Unsaved changes'>('Saved just now');
  const [isInitializing, setIsInitializing] = useState(true);

  // Use a ref to debounce saves without losing updates
  const saveTimeoutRef = useRef<NodeJS.Timeout>();

  useEffect(() => {
    let isMounted = true;
    brandProfileService.getDraft().then(draft => {
      if (isMounted) {
        setData(draft);
        setIsInitializing(false);
      }
    });
    return () => { isMounted = false; };
  }, []);

  const updateData = useCallback((updates: Partial<BrandProfile>) => {
    setData(prev => {
      if (!prev) return prev;
      const nextData = { ...prev, ...updates };
      
      setSaveStatus('Saving...');
      
      if (saveTimeoutRef.current) {
        clearTimeout(saveTimeoutRef.current);
      }

      saveTimeoutRef.current = setTimeout(() => {
        brandProfileService.saveDraft(nextData).then(() => {
          setSaveStatus('Saved just now');
        }).catch(err => {
          console.error('Failed to save draft', err);
          setSaveStatus('Unsaved changes');
        });
      }, 500); // 500ms debounce
      
      return nextData;
    });
  }, []);

  const publishData = useCallback(async () => {
    return brandProfileService.publishProfile();
  }, []);

  return { data, updateData, publishData, saveStatus, isInitializing };
}
