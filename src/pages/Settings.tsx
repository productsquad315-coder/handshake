import { PageHeader } from '@/components/ui/PageHeader';
import { Card } from '@/components/ui/Layout';

const SETTINGS_SECTIONS = [
  'Account',
  'Workspace',
  'Preferences',
  'Notifications',
  'Data',
  'About'
];

export function Settings() {
  return (
    <div className="flex gap-12 h-full">
      <div className="w-48 flex-shrink-0">
        <h1 className="text-page-title mb-6">Settings</h1>
        <nav className="flex flex-col gap-1">
          {SETTINGS_SECTIONS.map((section, idx) => (
            <button 
              key={section}
              className={`text-left px-3 py-2 rounded-md text-small transition-colors ${
                idx === 0 
                  ? 'bg-surface-secondary text-content font-medium' 
                  : 'text-content-muted hover:text-content hover:bg-surface-hover/50'
              }`}
            >
              {section}
            </button>
          ))}
        </nav>
      </div>
      
      <div className="flex-1 max-w-2xl pt-2">
        <PageHeader title="Account" description="Manage your account settings and preferences." />
        
        <Card className="p-6">
          <div className="space-y-6">
            <div>
              <label className="block text-small font-medium text-content mb-1.5">Name</label>
              <input 
                type="text" 
                className="flex h-10 w-full max-w-md rounded-md border border-border bg-surface px-3 py-2 text-small focus:outline-none focus:ring-1 focus:ring-content"
                defaultValue="Govi"
              />
            </div>
            <div>
              <label className="block text-small font-medium text-content mb-1.5">Email address</label>
              <input 
                type="email" 
                className="flex h-10 w-full max-w-md rounded-md border border-border bg-surface px-3 py-2 text-small focus:outline-none focus:ring-1 focus:ring-content"
                defaultValue="govi@example.com"
                disabled
              />
            </div>
          </div>
        </Card>
      </div>
    </div>
  );
}
