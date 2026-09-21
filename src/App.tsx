import { ToastProvider } from './contexts/ToastContext';
import { HashRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AppShell } from './components/layout/AppShell';

// Pages
import { Overview } from './pages/Overview';
import { Prospects } from './pages/Prospects';
import { Inbox } from './pages/Inbox';
import { Handoff } from './pages/Handoff';
import { Analytics } from './pages/Analytics';
import { AccountHealth } from './pages/AccountHealth';
import { Settings } from './pages/Settings';
import { BrandIntake } from './pages/BrandIntake';
import { Icp } from './pages/Icp';
import { Sourcing } from './pages/Sourcing';
import { Enrichment } from './pages/Enrichment';
import { Qualification } from './pages/Qualification';
import { Composer } from './pages/Composer';
import { Queue } from './pages/Queue';
import { Snippets } from './pages/Snippets';
import { Experiments } from './pages/Experiments';

export default function App() {
  return (
    <ToastProvider>
    <HashRouter>
      <Routes>
        <Route element={<AppShell />}>
          <Route path="/" element={<Navigate to="/overview" replace />} />
          <Route path="/overview" element={<Overview />} />
          <Route path="/prospects" element={<Prospects />} />
          <Route path="/sourcing" element={<Sourcing />} />
          <Route path="/enrichment" element={<Enrichment />} />
          <Route path="/qualification" element={<Qualification />} />
          <Route path="/composer" element={<Composer />} />
          <Route path="/snippets" element={<Snippets />} />
          <Route path="/experiments" element={<Experiments />} />
          <Route path="/queue" element={<Queue />} />
          <Route path="/inbox" element={<Inbox />} />
          <Route path="/handoff" element={<Handoff />} />
          <Route path="/analytics" element={<Analytics />} />
          <Route path="/account-health" element={<AccountHealth />} />
          <Route path="/settings" element={<Settings />} />
          <Route path="/brand" element={<BrandIntake />} />
          <Route path="/icp" element={<Icp />} />
          <Route path="*" element={<Navigate to="/overview" replace />} />
        </Route>
      </Routes>
    </HashRouter>
    </ToastProvider>
  );
}
