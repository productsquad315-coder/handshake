import { PageHeader } from '@/components/ui/PageHeader';
import { Button } from '@/components/ui/Button';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { Card } from '@/components/ui/Layout';
import { Plus } from 'lucide-react';

const MOCK_CAMPAIGNS = [
  { id: '1', name: 'SaaS Founders — September', count: 284, status: 'Active', statusType: 'info' as const },
  { id: '2', name: 'Agency Owners — Test', count: 87, status: 'Draft', statusType: 'neutral' as const },
];

export function Campaigns() {
  return (
    <div>
      <PageHeader 
        title="Campaigns" 
        action={<Button className="gap-2"><Plus className="w-4 h-4" />Create campaign</Button>}
      />
      
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {MOCK_CAMPAIGNS.map((c) => (
          <Card key={c.id} className="p-6 flex flex-col gap-4 cursor-pointer hover:border-border-strong transition-colors">
            <div className="flex items-start justify-between">
              <h3 className="font-medium text-content">{c.name}</h3>
            </div>
            <div className="mt-auto flex items-center justify-between">
              <span className="text-small text-content-muted">{c.count} prospects</span>
              <StatusBadge status={c.statusType} label={c.status} />
            </div>
          </Card>
        ))}
      </div>
    </div>
  );
}
