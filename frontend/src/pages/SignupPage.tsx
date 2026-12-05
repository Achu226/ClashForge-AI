import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Eye, EyeOff, Loader2, Lock, Mail, User, UserCheck } from 'lucide-react';
import { AuthShell } from '../components/auth/AuthShell';
import { Button } from '../components/ui/button';
import { useAuth } from '../context/authStore';
import { cn } from '../lib/utils';
import { extractApiError } from '../services/apiClient';

function computePasswordStrength(pw: string): { score: number; label: string; color: string } {
  if (!pw) return { score: 0, label: 'Enter password', color: 'bg-slate-300' };
  let score = 0;
  if (pw.length >= 8) score += 1;
  if (/[A-Z]/.test(pw) && /[a-z]/.test(pw)) score += 1;
  if (/\d/.test(pw)) score += 1;
  if (/[^A-Za-z0-9]/.test(pw) || pw.length >= 12) score += 1;

  if (score <= 1) return { score: 1, label: 'Weak', color: 'bg-rose-500' };
  if (score === 2) return { score: 2, label: 'Fair', color: 'bg-amber-500' };
  if (score === 3) return { score: 3, label: 'Strong', color: 'bg-emerald-500' };
  return { score: 4, label: 'Fortress', color: 'bg-emerald-600' };
}

export function SignupPage() {
  const navigate = useNavigate();
  const { signup } = useAuth();

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const strength = useMemo(() => computePasswordStrength(password), [password]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (fullName.trim().length < 2) {
      setError('Full name must be at least 2 characters.');
      return;
    }
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email.trim())) {
      setError('Please enter a valid email address.');
      return;
    }
    if (!/^[a-zA-Z0-9_.-]{3,32}$/.test(username.trim())) {
      setError('Username must be 3–32 characters (letters, numbers, _, ., -).');
      return;
    }
    if (password.length < 8) {
      setError('Password must be at least 8 characters long.');
      return;
    }
    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setSubmitting(true);
    try {
      await signup({
        full_name: fullName.trim(),
        email: email.trim(),
        username: username.trim(),
        password,
      });
      navigate('/', { replace: true });
    } catch (err) {
      setError(extractApiError(err).message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthShell>
      <div className="text-center">
        <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
          BUILD YOUR LEGACY.
        </h1>
        <p className="mt-1.5 text-sm text-slate-600">
          Create your account and begin your journey as a strategic commander.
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

      <form onSubmit={(e) => void handleSubmit(e)} className="mt-5 space-y-3.5">
        <div>
          <label htmlFor="signup-name" className="mb-1 block text-xs font-semibold text-slate-700">
            Full name
          </label>
          <div className="relative">
            <User className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              id="signup-name"
              type="text"
              autoComplete="name"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="Chief Alex"
              className="h-10 w-full rounded-xl border border-slate-900/12 bg-white/70 pl-9 pr-3 text-sm text-slate-900 outline-none transition focus:border-amber-500 focus:bg-white/90 focus:ring-2 focus:ring-amber-400/30"
            />
          </div>
        </div>

        <div>
          <label htmlFor="signup-email" className="mb-1 block text-xs font-semibold text-slate-700">
            Email address
          </label>
          <div className="relative">
            <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              id="signup-email"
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
          <label htmlFor="signup-username" className="mb-1 block text-xs font-semibold text-slate-700">
            Username
          </label>
          <div className="relative">
            <UserCheck className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              id="signup-username"
              type="text"
              autoComplete="username"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="chief_alex"
              className="h-10 w-full rounded-xl border border-slate-900/12 bg-white/70 pl-9 pr-3 text-sm text-slate-900 outline-none transition focus:border-amber-500 focus:bg-white/90 focus:ring-2 focus:ring-amber-400/30"
            />
          </div>
        </div>

        <div>
          <label htmlFor="signup-password" className="mb-1 block text-xs font-semibold text-slate-700">
            Password
          </label>
          <div className="relative">
            <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              id="signup-password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="new-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="At least 8 characters"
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
          {password && (
            <div className="mt-1.5 flex items-center gap-2">
              <div className="grid flex-1 grid-cols-4 gap-1">
                {[1, 2, 3, 4].map((step) => (
                  <div
                    key={step}
                    className={cn(
                      'h-1.5 rounded-full transition-colors',
                      strength.score >= step ? strength.color : 'bg-slate-900/10',
                    )}
                  />
                ))}
              </div>
              <span className="text-[11px] font-semibold text-slate-600">{strength.label}</span>
            </div>
          )}
        </div>

        <div>
          <label htmlFor="signup-confirm" className="mb-1 block text-xs font-semibold text-slate-700">
            Confirm password
          </label>
          <div className="relative">
            <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              id="signup-confirm"
              type={showConfirm ? 'text' : 'password'}
              autoComplete="new-password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="Repeat password"
              className="h-10 w-full rounded-xl border border-slate-900/12 bg-white/70 pl-9 pr-10 text-sm text-slate-900 outline-none transition focus:border-amber-500 focus:bg-white/90 focus:ring-2 focus:ring-amber-400/30"
            />
            <button
              type="button"
              aria-label={showConfirm ? 'Hide confirm password' : 'Show confirm password'}
              onClick={() => setShowConfirm((prev) => !prev)}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-1 text-slate-500 hover:text-slate-800"
            >
              {showConfirm ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
        </div>

        <Button
          type="submit"
          size="lg"
          disabled={submitting}
          className="mt-2 w-full rounded-full font-bold tracking-wide"
        >
          {submitting ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              FORGING KINGDOM...
            </>
          ) : (
            'CREATE MY KINGDOM'
          )}
        </Button>
      </form>

      <p className="mt-6 text-center text-xs text-slate-600">
        Already have an account?{' '}
        <Link to="/login" className="font-semibold text-amber-800 hover:underline">
          Sign in.
        </Link>
      </p>
    </AuthShell>
  );
}
