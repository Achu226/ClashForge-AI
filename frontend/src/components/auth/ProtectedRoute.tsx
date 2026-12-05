import type { ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import { useAuth } from '../../context/authStore';

export function ProtectedRoute({ children }: { children: ReactNode }) {
  const { isAuthenticated, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#e8f2f9]">
        <div className="glass-panel-elevated flex items-center gap-3 rounded-full px-5 py-3 text-xs font-semibold text-slate-800">
          <Loader2 className="h-4 w-4 animate-spin text-amber-600" />
          Restoring your kingdom session...
        </div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location.pathname }} replace />;
  }

  return <>{children}</>;
}
