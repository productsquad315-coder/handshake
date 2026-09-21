import { NavLink, Outlet } from 'react-router-dom';

import { 
  LayoutDashboard, 
  Users, 
  Megaphone, 
  MessageSquare, 
  Inbox as InboxIcon, 
  BarChart2, 
  Activity, 
  Settings,
  ListTodo,
  FileText,
  Beaker,
  Building2
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { StatusBadge } from '../ui/StatusBadge';

const navGroups = [
  {
    label: 'Workspace',
    items: [
      { name: 'Overview', to: '/overview', icon: LayoutDashboard },
      { name: 'Brand Profile', to: '/brand', icon: Building2 },
      { name: 'ICP Builder', to: '/icp', icon: Megaphone },
      { name: 'Prospects', to: '/prospects', icon: Users },
      { name: 'Composer', to: '/composer', icon: MessageSquare },
      { name: 'Snippets', to: '/snippets', icon: FileText },
      { name: 'Experiments', to: '/experiments', icon: Beaker },
      { name: 'Queue', to: '/queue', icon: ListTodo },
      { name: 'Inbox', to: '/inbox', icon: InboxIcon },
      { name: 'Handoff', to: '/handoff', icon: Users },
    ],
  },
  {
    label: 'Insights',
    items: [
      { name: 'Analytics', to: '/analytics', icon: BarChart2 },
    ],
  },
  {
    label: 'System',
    items: [
      { name: 'Account Health', to: '/account-health', icon: Activity },
      { name: 'Settings', to: '/settings', icon: Settings },
    ],
  },
];

export function Sidebar() {
  return (
    <aside className="w-[232px] flex-shrink-0 flex flex-col h-screen border-r border-border bg-app pt-6 pb-6 px-4">
      <div className="mb-8 px-2 flex items-center gap-3">
        <img src="./Logo.png" alt="Handshake Logo" style={{ height: '32px', width: '32px', objectFit: 'contain' }} />
        <h1 className="text-section tracking-tight">HANDSHAKE</h1>
      </div>
      
      <nav className="flex-1 flex flex-col gap-6 overflow-y-auto">
        {navGroups.map((group) => (
          <div key={group.label}>
            <h3 className="text-metadata text-content-tertiary font-medium mb-2 px-2 uppercase tracking-wider">
              {group.label}
            </h3>
            <ul className="flex flex-col gap-0.5">
              {group.items.map((item) => (
                <li key={item.name}>
                  <NavLink
                    to={item.to}
                    className={({ isActive }) =>
                      cn(
                        'flex items-center gap-3 px-2 py-1.5 rounded-md text-small transition-colors',
                        isActive 
                          ? 'bg-surface-secondary text-content font-medium' 
                          : 'text-content-muted hover:text-content hover:bg-surface-hover/50'
                      )
                    }
                  >
                    {({ isActive }) => (
                      <>
                        <item.icon className={cn("w-[18px] h-[18px]", isActive ? "text-content" : "text-content-tertiary")} strokeWidth={isActive ? 2 : 1.5} />
                        {item.name}
                      </>
                    )}
                  </NavLink>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </nav>

      <div className="mt-auto pt-4 border-t border-border/50 px-2">
        <StatusBadge status="success" label="Healthy" className="mb-3" />
        <div>
          <div className="text-small font-medium text-content">Govi Studio</div>
          <div className="text-metadata text-content-muted">Founder account</div>
        </div>
      </div>
    </aside>
  );
}

export function AppShell() {
  return (
    <div className="flex h-screen w-full bg-app overflow-hidden">
      <Sidebar />
      <main className="flex-1 overflow-y-auto bg-surface relative rounded-tl-xl border-t border-l border-border shadow-sm m-2 mr-0 mb-0 lg:m-0 lg:border-none lg:rounded-none lg:shadow-none">
        <div className="max-w-[1440px] mx-auto px-8 py-10 min-h-full">
          <Outlet />
        </div>
      </main>
    </div>
  );
}
