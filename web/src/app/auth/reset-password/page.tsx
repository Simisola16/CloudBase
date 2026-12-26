'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { AlertCircle, CheckCircle2, Eye, EyeOff, KeyRound, Mail, ShieldCheck } from 'lucide-react';
import { Button, Card, CardContent, CloudbaseLogo, Input, useToast } from '@cloudbase/ui';
import { apiRequest } from '../../../lib/api-client';

export default function ResetPasswordPage() {
  const router = useRouter();
  const { notify } = useToast();

  const [step, setStep] = useState<'request' | 'sent' | 'confirm' | 'done'>('request');
  const [email, setEmail] = useState('');
  const [token, setToken] = useState('');
  const [tokenFromLink, setTokenFromLink] = useState(false);
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [cooldown, setCooldown] = useState(0);

  // Automatically read ?token=... from the password reset email link
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    const urlToken = params.get('token')?.trim() || '';
    const urlEmail = params.get('email')?.trim() || '';
    if (urlEmail) setEmail(urlEmail);
    if (urlToken) {
      setToken(urlToken);
      setTokenFromLink(true);
      setStep('confirm');
    }
  }, []);

  useEffect(() => {
    if (cooldown <= 0) return;
    const t = window.setInterval(() => setCooldown((c) => Math.max(0, c - 1)), 1000);
    return () => window.clearInterval(t);
  }, [cooldown]);

  const sendResetEmail = async (targetEmail: string) => {
    const clean = targetEmail.trim().toLowerCase();
    if (!clean) return;
    setLoading(true);
    setErrorMsg(null);
    try {
      await apiRequest('/auth/forgot-password', { method: 'POST', body: { email: clean } });
      setEmail(clean);
      setStep('sent');
      setCooldown(60);
      notify({
        tone: 'success',
        title: 'Reset email sent',
        description: `If an account exists for ${clean}, a reset link has been sent to your inbox.`,
      });
    } catch (err) {
      const msg = (err as Error).message || 'Could not send reset email.';
      setErrorMsg(msg);
      notify({ tone: 'error', title: 'Request failed', description: msg });
    } finally {
      setLoading(false);
    }
  };

  const handleRequestSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await sendResetEmail(email);
  };

  const handleConfirmSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (!token.trim()) {
      setErrorMsg('Please use the link from your reset email or paste your reset token.');
      return;
    }
    if (password.length < 12) {
      setErrorMsg('Password must be at least 12 characters long.');
      return;
    }
    if (password !== confirmPassword) {
      setErrorMsg('Passwords do not match.');
      return;
    }

    setLoading(true);
    try {
      await apiRequest('/auth/reset-password', {
        method: 'POST',
        body: { token: token.trim(), password },
      });
      setStep('done');
      notify({
        tone: 'success',
        title: 'Password updated',
        description: 'All prior sessions were signed out. You can now sign in with your new password.',
      });
      window.setTimeout(() => {
        router.push('/auth/sign-in');
      }, 2200);
    } catch (err) {
      const msg = (err as Error).message || 'Reset failed. Your reset link may have expired.';
      setErrorMsg(msg);
      notify({ tone: 'error', title: 'Password reset failed', description: msg });
    } finally {
      setLoading(false);
    }
  };

  const hasMinLen = password.length >= 12;
  const hasUpper = /[A-Z]/.test(password);
  const hasLower = /[a-z]/.test(password);
  const hasNumber = /\d/.test(password);
  const hasSymbol = /[^A-Za-z0-9]/.test(password);

  return (
    <div className="flex min-h-screen flex-col items-center justify-center px-4 py-12 cb-grid-pattern">
      <div className="w-full max-w-md space-y-6">
        <div className="flex flex-col items-center text-center space-y-2">
          <Link href="/">
            <CloudbaseLogo size="lg" />
          </Link>
          <h1 className="text-xl font-semibold text-slate-900 dark:text-white">
            {step === 'confirm'
              ? 'Choose a new password'
              : step === 'sent'
                ? 'Check your email'
                : step === 'done'
                  ? 'Password updated'
                  : 'Reset your password'}
          </h1>
          <p className="text-xs text-slate-600 dark:text-[#A8B3C5]">
            {step === 'confirm'
              ? 'Create a strong password for your Database Orbit account.'
              : step === 'sent'
                ? 'We sent a secure 1-click password reset link to your inbox.'
                : step === 'done'
                  ? 'Your password has been changed and all older sessions were signed out.'
                  : 'Enter your registered email address and we will email you a secure reset link.'}
          </p>
        </div>

        <Card>
          <CardContent className="pt-6">
            {errorMsg && (
              <div className="mb-4 flex items-start gap-2 rounded-lg border border-red-300 bg-red-50 p-3 text-xs text-red-700 dark:border-red-500/40 dark:bg-red-500/10 dark:text-red-300">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{errorMsg}</span>
              </div>
            )}

            {step === 'request' && (
              <form onSubmit={handleRequestSubmit} className="space-y-4">
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-[#A8B3C5]">
                    Account Email Address
                  </label>
                  <Input
                    required
                    type="email"
                    autoComplete="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@company.com"
                  />
                </div>
                <Button type="submit" loading={loading} className="w-full">
                  <Mail className="h-3.5 w-3.5" /> Send Password Reset Email
                </Button>
                <button
                  type="button"
                  onClick={() => {
                    setErrorMsg(null);
                    setTokenFromLink(false);
                    setStep('confirm');
                  }}
                  className="w-full text-center text-xs text-[#3978F6] hover:underline"
                >
                  Already have a reset token?
                </button>
              </form>
            )}

            {step === 'sent' && (
              <div className="space-y-4 text-center">
                <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[#3978F6]/15 text-[#3978F6]">
                  <Mail className="h-6 w-6" />
                </div>
                <div className="space-y-1.5 text-xs text-slate-600 dark:text-[#A8B3C5]">
                  <p>
                    If a Database Orbit account exists for{' '}
                    <strong className="font-mono text-slate-900 dark:text-white">{email}</strong>, we have emailed a
                    secure password reset link from <strong className="text-slate-900 dark:text-white">Database Orbit Security</strong>.
                  </p>
                  <p className="text-[11px]">
                    Click the <strong>Reset Password</strong> button in the email (valid for 60 minutes). Check your
                    spam or junk folder if you don&apos;t see it within a minute.
                  </p>
                </div>

                <div className="space-y-2 pt-2">
                  <Button
                    type="button"
                    variant="outline"
                    loading={loading}
                    disabled={cooldown > 0}
                    onClick={() => void sendResetEmail(email)}
                    className="w-full"
                  >
                    {cooldown > 0 ? `Resend Reset Email (${cooldown}s)` : 'Resend Reset Email'}
                  </Button>
                  <button
                    type="button"
                    onClick={() => {
                      setErrorMsg(null);
                      setStep('request');
                    }}
                    className="w-full text-center text-xs text-slate-500 hover:text-slate-900 dark:text-[#A8B3C5] dark:hover:text-white"
                  >
                    Use a different email address
                  </button>
                </div>
              </div>
            )}

            {step === 'confirm' && (
              <form onSubmit={handleConfirmSubmit} className="space-y-4">
                {tokenFromLink ? (
                  <div className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-800 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-300">
                    <ShieldCheck className="h-4 w-4 shrink-0" />
                    <span>Secure reset link verified. Enter your new password below.</span>
                  </div>
                ) : (
                  <div>
                    <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-[#A8B3C5]">
                      Reset Token
                    </label>
                    <Input
                      required
                      value={token}
                      onChange={(e) => setToken(e.target.value)}
                      placeholder="Paste reset token from your email"
                      className="font-mono text-xs"
                    />
                  </div>
                )}

                <div>
                  <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-[#A8B3C5]">
                    New Password
                  </label>
                  <div className="relative">
                    <Input
                      required
                      type={showPassword ? 'text' : 'password'}
                      autoComplete="new-password"
                      minLength={12}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Minimum 12 characters"
                      className="pr-9"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((v) => !v)}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      className="absolute right-2.5 top-2.5 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                    >
                      {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-[#A8B3C5]">
                    Confirm New Password
                  </label>
                  <Input
                    required
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                    minLength={12}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Re-enter new password"
                  />
                </div>

                {/* Live password requirements checklist */}
                <div className="grid grid-cols-2 gap-1.5 rounded-lg border border-slate-200 bg-slate-50 p-2.5 text-[11px] dark:border-[#24344B] dark:bg-[#08111F]">
                  {[
                    { ok: hasMinLen, label: '12+ characters' },
                    { ok: hasUpper, label: 'Uppercase (A–Z)' },
                    { ok: hasLower, label: 'Lowercase (a–z)' },
                    { ok: hasNumber, label: 'Number (0–9)' },
                    { ok: hasSymbol, label: 'Symbol (!@#$…)' },
                    { ok: Boolean(confirmPassword && password === confirmPassword), label: 'Passwords match' },
                  ].map((rule) => (
                    <div
                      key={rule.label}
                      className={`flex items-center gap-1.5 ${
                        rule.ok ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-500 dark:text-[#7E90AC]'
                      }`}
                    >
                      <CheckCircle2 className={`h-3 w-3 shrink-0 ${rule.ok ? 'opacity-100' : 'opacity-35'}`} />
                      <span>{rule.label}</span>
                    </div>
                  ))}
                </div>

                <Button type="submit" loading={loading} className="w-full">
                  <KeyRound className="h-3.5 w-3.5" /> Update Password
                </Button>

                <button
                  type="button"
                  onClick={() => {
                    setErrorMsg(null);
                    setTokenFromLink(false);
                    setStep('request');
                  }}
                  className="w-full text-center text-xs text-slate-500 hover:text-[#3978F6]"
                >
                  Need a fresh reset link? Request a new email
                </button>
              </form>
            )}

            {step === 'done' && (
              <div className="space-y-4 text-center">
                <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
                  <CheckCircle2 className="h-6 w-6" />
                </div>
                <p className="text-xs text-slate-600 dark:text-[#A8B3C5]">
                  Your password has been updated. Redirecting you to Sign In…
                </p>
                <Link href="/auth/sign-in" className="block">
                  <Button className="w-full">Go to Sign In</Button>
                </Link>
              </div>
            )}
          </CardContent>
        </Card>

        <p className="text-center text-xs text-slate-600 dark:text-[#A8B3C5]">
          <Link href="/auth/sign-in" className="font-medium text-[#3978F6] hover:underline">
            Back to Sign In
          </Link>
        </p>
      </div>
    </div>
  );
}
