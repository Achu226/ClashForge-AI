import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Compass, Eye, EyeOff, Loader2, Lock, Mail, Sparkles } from 'lucide-react';
import { AuthShell } from '../components/auth/AuthShell';
import { Button } from '../components/ui/button';
import { useAuth } from '../context/authStore';
import { extractApiError } from '../services/apiClient';

declare global {
  interface Window {
    google?: {
      accounts: {
        id: {
          initialize: (cfg: {
            client_id: string;
            callback: (resp: { credential?: string }) => void;
          }) => void;
          renderButton: (el: HTMLElement, opts: Record<string, unknown>) => void;
        };
      };
    };
  }
}

export function LoginPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { login, loginDemo, loginGoogle, providers, isAuthenticated } = useAuth();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [demoLoading, setDemoLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);
  const googleBtnRef = useRef<HTMLDivElement | null>(null);

  const fromPath = (location.state as { from?: string } | null)?.from || '/';

  useEffect(() => {
    if (isAuthenticated) {
      navigate(fromPath, { replace: true });
    }
  }, [isAuthenticated, navigate, fromPath]);

  // Load official Google Identity Services if configured
  useEffect(() => {
    if (!providers.google_enabled || !providers.google_client_id || !googleBtnRef.current) {
      return;
    }

    const initGoogle = () => {
      if (!window.google?.accounts?.id || !googleBtnRef.current || !providers.google_client_id) return;
      window.google.accounts.id.initialize({
        client_id: providers.google_client_id,
        callback: (resp) => {
          if (!resp.credential) return;
          setError(null);
          setSubmitting(true);
          void loginGoogle(resp.credential)
            .then(() => navigate(fromPath, { replace: true }))
            .catch((err) => setError(extractApiError(err).message))
            .finally(() => setSubmitting(false));
        },
      });
      googleBtnRef.current.innerHTML = '';
      window.google.accounts.id.renderButton(googleBtnRef.current, {
        theme: 'outline',
        size: 'large',
        shape: 'pill',
        width: 360,
        text: 'continue_with',
      });
    };

    if (window.google?.accounts?.id) {
      initGoogle();
      return;
    }

    const script = document.createElement('script');
    script.src = 'https://accounts.google.com/gsi/client';
    script.async = true;
    script.defer = true;
    script.onload = initGoogle;
    document.head.appendChild(script);
  }, [providers.google_enabled, providers.google_client_id, loginGoogle, navigate, fromPath]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfoMsg(null);
    if (!email.trim() || !password) {
      setError('Please enter both your email address and password.');
      return;
    }
    setSubmitting(true);
    try {
      await login({ email: email.trim(), password, remember_me: rememberMe });
      navigate(fromPath, { replace: true });
    } catch (err) {
      setError(extractApiError(err).message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleDemoLogin = async () => {
    setError(null);
    setInfoMsg(null);
    setDemoLoading(true);
    try {
      await loginDemo();
      navigate('/', { replace: true });
    } catch (err) {
      setError(extractApiError(err).message);
    } finally {
      setDemoLoading(false);
    }
  };

  const handleUnconfiguredGoogle = () => {
    setError(null);
    setInfoMsg(
      'Google Sign-In is not configured yet. Add GOOGLE_CLIENT_ID to .env on the backend to enable official Google OAuth.',
    );
  };

  return (
    <AuthShell>
      <div className="text-center">
        <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
          WELCOME BACK, CHIEF.
        </h1>
        <p className="mt-1.5 text-sm text-slate-600">
          Your kingdom awaits. Continue commanding your strategy.
        </p>
      </div>

      {error && (
        <div
          role="alert"
          className="mt-4 rounded-xl border border-rose-500/30 bg-rose-500/12 px-3.5 py-2.5 text-xs font-medium text-rose-800"
        >
          {error}
        </div>
      )}

      {infoMsg && (
        <div className="mt-4 rounded-xl border border-amber-500/35 bg-amber-500/12 px-3.5 py-2.5 text-xs font-medium text-amber-900">
          {infoMsg}
        </div>
      )}

      <form onSubmit={(e) => void handleSubmit(e)} className="mt-5 space-y-4">
        <div>
          <label htmlFor="login-email" className="mb-1.5 block text-xs font-semibold text-slate-700">
            Email address
          </label>
          <div className="relative">
            <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              id="login-email"
              type="email"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="chief@kingdom.com"
              className="h-10 w-full rounded-xl border border-slate-900/12 bg-white/70 pl-9 pr-3 text-sm text-slate-900 outline-none transition focus:border-amber-500 focus:bg-white/90 focus:ring-2 focus:ring-amber-400/30"
            />
          </div>
        </div>

        <div>
          <label htmlFor="login-password" className="mb-1.5 block text-xs font-semibold text-slate-700">
            Password
          </label>
          <div className="relative">
            <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              id="login-password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter your password"
              className="h-10 w-full rounded-xl border border-slate-900/12 bg-white/70 pl-9 pr-10 text-sm text-slate-900 outline-none transition focus:border-amber-500 focus:bg-white/90 focus:ring-2 focus:ring-amber-400/30"
            />
            <button
              type="button"
              aria-label={showPassword ? 'Hide password' : 'Show password'}
              onClick={() => setShowPassword((prev) => !prev)}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-1 text-slate-500 hover:text-slate-800"
            >
              {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
        </div>

        <div className="flex items-center justify-between text-xs">
          <label className="inline-flex cursor-pointer items-center gap-2 text-slate-700">
            <input
              type="checkbox"
              checked={rememberMe}
              onChange={(e) => setRememberMe(e.target.checked)}
              className="h-3.5 w-3.5 rounded border-slate-300 text-amber-600 focus:ring-amber-500"
            />
            Remember me
          </label>
          <Link
            to="/forgot-password"
            className="font-medium text-amber-800 transition-colors hover:text-amber-600 hover:underline"
          >
            Forgot password?
          </Link>
        </div>

        <Button
          type="submit"
          size="lg"
          disabled={submitting || demoLoading}
          className="w-full rounded-full font-bold tracking-wide"
        >
          {submitting ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              ENTERING KINGDOM...
            </>
          ) : (
            'ENTER YOUR KINGDOM'
          )}
        </Button>
      </form>

      <div className="my-4 flex items-center gap-3">
        <div className="h-px flex-1 bg-slate-900/10" />
        <span className="text-[11px] font-medium uppercase tracking-wider text-slate-500">or</span>
        <div className="h-px flex-1 bg-slate-900/10" />
      </div>

      <div className="space-y-2.5">
        <Button
          type="button"
          variant="emerald"
          size="lg"
          disabled={submitting || demoLoading}
          onClick={() => void handleDemoLogin()}
          className="w-full rounded-full font-bold tracking-wide"
        >
          {demoLoading ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              LOADING DEMO KINGDOM...
            </>
          ) : (
            <>
              <Compass className="h-4 w-4" />
              EXPLORE DEMO KINGDOM
            </>
          )}
        </Button>

        {providers.google_enabled && providers.google_client_id ? (
          <div ref={googleBtnRef} className="flex justify-center pt-1" />
        ) : (
          <Button
            type="button"
            variant="secondary"
            size="lg"
            onClick={handleUnconfiguredGoogle}
            className="w-full rounded-full"
          >
            <Sparkles className="h-4 w-4 text-sky-700" />
            Continue with Google
          </Button>
        )}
      </div>

      <p className="mt-6 text-center text-xs text-slate-600">
        New to ClashForge?{' '}
        <Link to="/signup" className="font-semibold text-amber-800 hover:underline">
          Create an account.
        </Link>
      </p>
    </AuthShell>
  );
}
