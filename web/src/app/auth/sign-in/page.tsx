'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { AlertCircle, CheckCircle2, Mail } from 'lucide-react';
import { Button, Card, CardContent, CloudbaseLogo, Input, useToast } from '@cloudbase/ui';
import { ApiClientError, apiRequest } from '../../../lib/api-client';
import { useAuth, type UserSummary } from '../../../components/providers';

export default function SignInPage() {
  const router = useRouter();
  const { setSession } = useAuth();
  const { notify } = useToast();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [mfaChallenge, setMfaChallenge] = useState<string | null>(null);
  const [mfaToken, setMfaToken] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [needsVerification, setNeedsVerification] = useState(false);
  const [resending, setResending] = useState(false);
  const [resendSent, setResendSent] = useState(false);
  const [cooldown, setCooldown] = useState(0);

  useEffect(() => {
    if (cooldown <= 0) return;
    const t = window.setInterval(() => setCooldown((c) => Math.max(0, c - 1)), 1000);
    return () => window.clearInterval(t);
  }, [cooldown]);

  const handleResend = async () => {
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail || resending || cooldown > 0) return;
    setResending(true);
    setResendSent(false);
    try {
      await apiRequest('/auth/resend-verification', {
        method: 'POST',
        body: { email: cleanEmail },
      });
      setResendSent(true);
      setCooldown(60);
      notify({
        tone: 'success',
        title: 'Verification email sent',
        description: `Check ${cleanEmail} (and your spam folder) for your verification link.`,
      });
    } catch (err) {
      notify({
        tone: 'error',
        title: 'Could not resend verification email',
        description: (err as Error).message,
      });
    } finally {
      setResending(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setErrorMsg(null);
    setNeedsVerification(false);
    setResendSent(false);
    try {
      const res = await apiRequest<{
        accessToken?: string;
        user?: UserSummary;
        mfaRequired?: boolean;
        mfaChallenge?: string;
      }>('/auth/login', {
        method: 'POST',
        body: {
          email,
          password,
          ...(mfaChallenge ? { mfaChallenge, mfaToken } : {}),
        },
      });
      if (res.mfaRequired && res.mfaChallenge) {
        setMfaChallenge(res.mfaChallenge);
        notify({
          tone: 'info',
          title: 'Multi-factor authentication required',
          description: 'Enter the 6-digit code from your authenticator app.',
        });
        return;
      }
      if (res.accessToken && res.user) {
        await setSession(res.accessToken, res.user);
        notify({ tone: 'success', title: 'Signed in', description: `Welcome back, ${res.user.name}.` });
        router.push('/dashboard');
      }
    } catch (err) {
      const msg = (err as Error).message || 'Sign-in failed.';
      if (err instanceof ApiClientError && err.code === 'EMAIL_NOT_VERIFIED') {
        setNeedsVerification(true);
        setErrorMsg(msg);
      } else {
        setErrorMsg(msg);
      }
      notify({ tone: 'error', title: 'Sign-in blocked', description: msg });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col items-center justify-center px-4 py-12 cb-grid-pattern">
      <div className="w-full max-w-md space-y-6">
        <div className="flex flex-col items-center text-center space-y-2">
          <Link href="/">
            <CloudbaseLogo size="lg" />
          </Link>
          <h1 className="text-xl font-semibold text-slate-900 dark:text-white">Sign in to Database Orbit</h1>
          <p className="text-xs text-slate-600 dark:text-[#A8B3C5]">
            Access your Cloud VPS servers, workspaces, and billing console.
          </p>
        </div>

        <Card>
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-4">
              {needsVerification ? (
                <div className="space-y-2.5 rounded-lg border border-amber-300 bg-amber-50 p-3.5 text-xs text-amber-900 dark:border-amber-500/40 dark:bg-amber-500/10 dark:text-amber-200">
                  <div className="flex items-start gap-2">
                    <Mail className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
                    <div className="space-y-1">
                      <div className="font-semibold">Email Verification Required</div>
                      <p className="text-[11px] leading-relaxed">
                        {errorMsg || 'Please verify your email address before signing in.'}
                      </p>
                    </div>
                  </div>
                  {resendSent && (
                    <div className="flex items-center gap-1.5 text-[11px] font-medium text-emerald-700 dark:text-emerald-400">
                      <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                      <span>Fresh verification link sent to {email.trim().toLowerCase()}.</span>
                    </div>
                  )}
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    loading={resending}
                    disabled={cooldown > 0}
                    onClick={() => void handleResend()}
                    className="w-full"
                  >
                    {cooldown > 0 ? `Resend Verification Email (${cooldown}s)` : 'Resend Verification Email'}
                  </Button>
                </div>
              ) : errorMsg ? (
                <div className="flex items-start gap-2 rounded-lg border border-red-300 bg-red-50 p-3 text-xs text-red-700 dark:border-red-500/40 dark:bg-red-500/10 dark:text-red-300">
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{errorMsg}</span>
                </div>
              ) : null}

              {!mfaChallenge ? (
                <>
                  <div>
                    <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-[#A8B3C5]">Email</label>
                    <Input
                      required
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="you@company.com"
                      autoComplete="email"
                    />
                  </div>
                  <div>
                    <div className="mb-1.5 flex items-center justify-between">
                      <label className="text-xs font-medium text-slate-700 dark:text-[#A8B3C5]">Password</label>
                      <Link href="/auth/reset-password" className="text-xs text-[#3978F6] hover:underline">
                        Forgot password?
                      </Link>
                    </div>
                    <Input
                      required
                      type="password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      autoComplete="current-password"
                    />
                  </div>
                </>
              ) : (
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-[#A8B3C5]">
                    6-digit TOTP or recovery code
                  </label>
                  <Input
                    required
                    value={mfaToken}
                    onChange={(e) => setMfaToken(e.target.value)}
                    placeholder="123456"
                    autoFocus
                  />
                </div>
              )}

              <Button type="submit" loading={loading} className="w-full">
                {mfaChallenge ? 'Verify & Sign In' : 'Sign In'}
              </Button>
            </form>
          </CardContent>
        </Card>

        <p className="text-center text-xs text-slate-600 dark:text-[#A8B3C5]">
          New to Database Orbit?{' '}
          <Link href="/auth/sign-up" className="font-medium text-[#3978F6] hover:underline">
            Create an account
          </Link>
        </p>
      </div>
    </div>
  );
}
