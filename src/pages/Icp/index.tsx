import { useState, useEffect } from 'react';
import { ICPSegment } from '@/data/mock';
import { icpSegmentService } from '@/services';
import { IcpOverview } from './IcpOverview';
import { IcpBuilder } from './IcpBuilder';

export function Icp() {
  const [segments, setSegments] = useState<ICPSegment[]>([]);
  const [isBuilding, setIsBuilding] = useState(false);
  const [loading, setLoading] = useState(true);

  const loadSegments = async () => {
    setLoading(true);
    const data = await icpSegmentService.getAllSegments();
    setSegments(data);
    setLoading(false);
  };

  useEffect(() => {
    loadSegments();
  }, []);

  const handleCreate = async () => {
    await icpSegmentService.clearDraft();
    setIsBuilding(true);
  };

  const handleEdit = async (id: string) => {
    await icpSegmentService.loadIntoDraft(id);
    setIsBuilding(true);
  };
  
  const handleBuilderClose = (saved: boolean) => {
    setIsBuilding(false);
    if (saved) {
      loadSegments();
    }
  };

  if (loading) {
    return <div className="p-8 text-content-muted">Loading ICP segments...</div>;
  }

  if (isBuilding) {
    return <IcpBuilder onClose={handleBuilderClose} />;
  }

  return <IcpOverview segments={segments} onCreate={handleCreate} onEdit={handleEdit} />;
}
