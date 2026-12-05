import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ArrowLeft, Eye, EyeOff, Loader2, Lock, Mail } from 'lucide-react';
import { AuthShell } from '../components/auth/AuthShell';
import { Button } from '../components/ui/button';
import { useAuth } from '../context/authStore';
import { extractApiError } from '../services/apiClient';
import { forgotPassword, resetPassword } from '../services/authApi';

export function ForgotPasswordPage() {
  const [searchParams] = useSearchParams();
  const token = searchParams.get('token')?.trim() || '';
  const { providers } = useAuth();

  const [email, setEmail] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const handleRequestReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccessMsg(null);
    if (!email.trim()) {
      setError('Please enter your registered email address.');
      return;
    }
    setSubmitting(true);
    try {
      const res = await forgotPassword(email.trim());
      setSuccessMsg(res.message);
    } catch (err) {
      setError(extractApiError(err).message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleResetSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccessMsg(null);
    if (newPassword.length < 8) {
      setError('New password must be at least 8 characters long.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }
    setSubmitting(true);
    try {
      const res = await resetPassword(token, newPassword);
      setSuccessMsg(res.message);
    } catch (err) {
      setError(extractApiError(err).message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthShell>
      <div className="text-center">
        <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900">
          {token ? 'SET NEW PASSWORD' : 'RECOVER YOUR KINGDOM'}
        </h1>
        <p className="mt-1.5 text-sm text-slate-600">
          {token
            ? 'Enter a new secure password for your ClashForge AI account.'
            : 'Enter your registered email to receive a single-use password reset link.'}
        </p>
      </div>

      {!token && !providers.smtp_configured && (
        <div className="mt-4 rounded-xl border border-amber-500/35 bg-amber-500/12 px-3.5 py-2.5 text-xs text-amber-900">
          <p className="font-semibold">Email delivery (SMTP) is not configured.</p>
          <p className="mt-1 text-amber-800">
            Configure <code className="font-mono">SMTP_HOST</code>,{' '}
            <code className="font-mono">SMTP_PORT</code>,{' '}
            <code className="font-mono">SMTP_USER</code>,{' '}
            <code className="font-mono">SMTP_PASSWORD</code>, and{' '}
            <code className="font-mono">SMTP_FROM</code> in <code className="font-mono">.env</code> to
            send recovery emails.
          </p>
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="mt-4 rounded-xl border border-rose-500/30 bg-rose-500/12 px-3.5 py-2.5 text-xs font-medium text-rose-800"
        >
          {error}
        </div>
      )}

      {successMsg && (
        <div className="mt-4 rounded-xl border border-emerald-600/30 bg-emerald-500/12 px-3.5 py-2.5 text-xs font-medium text-emerald-900">
          {successMsg}
        </div>
      )}

      {token ? (
        <form onSubmit={(e) => void handleResetSubmit(e)} className="mt-5 space-y-4">
          <div>
            <label htmlFor="reset-password" className="mb-1.5 block text-xs font-semibold text-slate-700">
              New password
            </label>
            <div className="relative">
              <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                id="reset-password"
                type={showPassword ? 'text' : 'password'}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="At least 8 characters"
                className="h-10 w-full rounded-xl border border-slate-900/12 bg-white/70 pl-9 pr-10 text-sm text-slate-900 outline-none transition focus:border-amber-500 focus:bg-white/90 focus:ring-2 focus:ring-amber-400/30"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-1 text-slate-500 hover:text-slate-800"
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>

          <div>
            <label htmlFor="reset-confirm" className="mb-1.5 block text-xs font-semibold text-slate-700">
              Confirm new password
            </label>
            <div className="relative">
              <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                id="reset-confirm"
                type={showPassword ? 'text' : 'password'}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Repeat new password"
                className="h-10 w-full rounded-xl border border-slate-900/12 bg-white/70 pl-9 pr-3 text-sm text-slate-900 outline-none transition focus:border-amber-500 focus:bg-white/90 focus:ring-2 focus:ring-amber-400/30"
              />
            </div>
          </div>

          <Button type="submit" size="lg" disabled={submitting} className="w-full rounded-full font-bold">
            {submitting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                UPDATING PASSWORD...
              </>
            ) : (
              'UPDATE PASSWORD'
            )}
          </Button>
        </form>
      ) : (
        <form onSubmit={(e) => void handleRequestReset(e)} className="mt-5 space-y-4">
          <div>
            <label htmlFor="forgot-email" className="mb-1.5 block text-xs font-semibold text-slate-700">
              Email address
            </label>
            <div className="relative">
              <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                id="forgot-email"
                type="email"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="chief@kingdom.com"
                className="h-10 w-full rounded-xl border border-slate-900/12 bg-white/70 pl-9 pr-3 text-sm text-slate-900 outline-none transition focus:border-amber-500 focus:bg-white/90 focus:ring-2 focus:ring-amber-400/30"
              />
            </div>
          </div>

          <Button type="submit" size="lg" disabled={submitting} className="w-full rounded-full font-bold">
            {submitting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                SENDING LINK...
              </>
            ) : (
              'SEND RESET LINK'
            )}
          </Button>
        </form>
      )}

      <div className="mt-6 text-center">
        <Link
          to="/login"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-800 hover:underline"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Sign in
        </Link>
      </div>
    </AuthShell>
  );
}
