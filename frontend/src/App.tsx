import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { ProtectedRoute } from './components/auth/ProtectedRoute';
import { CommandShell } from './components/layout/CommandShell';
import { AuthProvider } from './context/AuthContext';
import { WarRoomProvider } from './context/WarRoomContext';
import { AccountPage } from './pages/AccountPage';
import { AgentWarRoomPage } from './pages/AgentWarRoomPage';
import { BattleIntelligencePage } from './pages/BattleIntelligencePage';
import { ForgotPasswordPage } from './pages/ForgotPasswordPage';
import { LoginPage } from './pages/LoginPage';
import { SignupPage } from './pages/SignupPage';
import { SystemMonitorPage } from './pages/SystemMonitorPage';
import { VillageIntelligencePage } from './pages/VillageIntelligencePage';
import { WarRoomOverviewPage } from './pages/WarRoomOverviewPage';

function ProtectedAppShell() {
  return (
    <ProtectedRoute>
      <WarRoomProvider>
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
      </WarRoomProvider>
    </ProtectedRoute>
  );
}

export function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/signup" element={<SignupPage />} />
          <Route path="/forgot-password" element={<ForgotPasswordPage />} />
          <Route path="/*" element={<ProtectedAppShell />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}

export default App;
