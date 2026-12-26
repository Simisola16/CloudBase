'use client';

import React, { Suspense, useEffect, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { CheckCircle2, AlertCircle, Mail } from 'lucide-react';
import { Button, Card, CardContent, CloudbaseLogo, Input, useToast } from '@cloudbase/ui';
import { apiRequest } from '../../../lib/api-client';

function VerifyEmailInner() {
  const searchParams = useSearchParams();
  const { notify } = useToast();
  const [token, setToken] = useState(searchParams.get('token') ?? '');
  const [status, setStatus] = useState<'idle' | 'loading' | 'success' | 'error'>('idle');
  const [message, setMessage] = useState('');
  const [resendEmail, setResendEmail] = useState('');
  const [resending, setResending] = useState(false);
  const [resentOk, setResentOk] = useState(false);

  const verify = async (t: string) => {
    setStatus('loading');
    try {
      await apiRequest('/auth/verify-email', { method: 'POST', body: { token: t } });
      setStatus('success');
      setMessage('Your email address has been verified. You can now sign in to your account.');
    } catch (err) {
      setStatus('error');
      setMessage((err as Error).message);
    }
  };

  useEffect(() => {
    const initial = searchParams.get('token');
    if (initial) void verify(initial);
  }, [searchParams]);

  const handleResend = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = resendEmail.trim().toLowerCase();
    if (!clean) return;
    setResending(true);
    setResentOk(false);
    try {
      await apiRequest('/auth/resend-verification', { method: 'POST', body: { email: clean } });
      setResentOk(true);
      notify({
        tone: 'success',
        title: 'Verification link sent',
        description: `If ${clean} has an unverified account, a fresh verification email is on its way.`,
      });
    } catch (err) {
      notify({ tone: 'error', title: 'Could not resend email', description: (err as Error).message });
    } finally {
      setResending(false);
    }
  };

  return (
    <Card>
      <CardContent className="space-y-4">
        {status === 'success' ? (
          <div className="space-y-3 py-4 text-center">
            <CheckCircle2 className="mx-auto h-9 w-9 text-emerald-500" />
            <p className="text-sm font-medium text-slate-900 dark:text-white">{message}</p>
            <Link href="/auth/sign-in" className="block">
              <Button className="w-full">Continue to Sign In</Button>
            </Link>
          </div>
        ) : (
          <div className="space-y-5">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void verify(token);
              }}
              className="space-y-4"
            >
              {status === 'error' && (
                <div className="flex items-center gap-2 rounded-md border border-red-300 bg-red-50 p-3 text-xs text-red-700 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-300">
                  <AlertCircle className="h-4 w-4 shrink-0" /> {message}
                </div>
              )}
              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-[#A8B3C5]">
                  Verification token
                </label>
                <Input
                  required
                  value={token}
                  onChange={(e) => setToken(e.target.value)}
                  placeholder="Paste your email verification token"
                />
              </div>
              <Button type="submit" loading={status === 'loading'} className="w-full">
                Verify Email
              </Button>
            </form>

            <div className="border-t border-slate-200 pt-4 dark:border-[#24344B]">
              <form onSubmit={handleResend} className="space-y-3">
                <div className="flex items-center gap-1.5 text-xs font-medium text-slate-700 dark:text-slate-200">
                  <Mail className="h-3.5 w-3.5 text-[#3978F6]" />
                  <span>Need a fresh verification link?</span>
                </div>
                {resentOk && (
                  <p className="text-[11px] font-medium text-emerald-600 dark:text-emerald-400">
                    Fresh verification email sent — please check your inbox and spam folder.
                  </p>
                )}
                <div className="flex gap-2">
                  <Input
                    required
                    type="email"
                    value={resendEmail}
                    onChange={(e) => setResendEmail(e.target.value)}
                    placeholder="you@company.com"
                  />
                  <Button type="submit" variant="outline" loading={resending}>
                    Resend
                  </Button>
                </div>
              </form>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

export default function VerifyEmailPage() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center px-4 py-12 cb-grid-pattern">
      <div className="w-full max-w-md space-y-6">
        <div className="flex flex-col items-center space-y-2">
          <Link href="/">
            <CloudbaseLogo size="lg" />
          </Link>
          <h1 className="text-xl font-semibold text-slate-900 dark:text-white">Verify your email</h1>
        </div>
        <Suspense fallback={<Card><CardContent>Loading…</CardContent></Card>}>
          <VerifyEmailInner />
        </Suspense>
      </div>
    </div>
  );
}
