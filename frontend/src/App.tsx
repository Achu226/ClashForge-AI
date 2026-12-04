import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { CommandShell } from './components/layout/CommandShell';
import { WarRoomProvider } from './context/WarRoomContext';
import { AccountPage } from './pages/AccountPage';
import { AgentWarRoomPage } from './pages/AgentWarRoomPage';
import { BattleIntelligencePage } from './pages/BattleIntelligencePage';
import { SystemMonitorPage } from './pages/SystemMonitorPage';
import { VillageIntelligencePage } from './pages/VillageIntelligencePage';
import { WarRoomOverviewPage } from './pages/WarRoomOverviewPage';

export function App() {
  return (
    <WarRoomProvider>
      <BrowserRouter>
        <CommandShell>
          <Routes>
            <Route path="/" element={<WarRoomOverviewPage />} />
            <Route path="/battle" element={<BattleIntelligencePage />} />
            <Route path="/village" element={<VillageIntelligencePage />} />
            <Route path="/war-room" element={<AgentWarRoomPage />} />
            <Route path="/account" element={<AccountPage />} />
            <Route path="/monitor" element={<SystemMonitorPage />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </CommandShell>
      </BrowserRouter>
    </WarRoomProvider>
  );
}

export default App;
