import { useState, useEffect } from 'react';
import { brandProfileService, ProfileStatus } from '@/services';

export function useProfileStatus() {
  const [status, setStatus] = useState<ProfileStatus | null>(null);

  useEffect(() => {
    let isMounted = true;
    brandProfileService.getProfileStatus().then(st => {
      if (isMounted) {
        setStatus(st);
      }
    });
    return () => { isMounted = false; };
  }, []);

  return status;
}
