'use client';

import React, { Suspense, useEffect, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { CheckCircle2, AlertCircle } from 'lucide-react';
import { Button, Card, CardContent, CloudbaseLogo, Input } from '@cloudbase/ui';
import { apiRequest } from '../../../lib/api-client';

function VerifyEmailInner() {
  const searchParams = useSearchParams();
  const [token, setToken] = useState(searchParams.get('token') ?? '');
  const [status, setStatus] = useState<'idle' | 'loading' | 'success' | 'error'>('idle');
  const [message, setMessage] = useState('');

  const verify = async (t: string) => {
    setStatus('loading');
    try {
      await apiRequest('/auth/verify-email', { method: 'POST', body: { token: t } });
      setStatus('success');
      setMessage('Your email address has been verified.');
    } catch (err) {
      setStatus('error');
      setMessage((err as Error).message);
    }
  };

  useEffect(() => {
    const initial = searchParams.get('token');
    if (initial) verify(initial);
  }, [searchParams]);

  return (
    <Card>
      <CardContent className="space-y-4">
        {status === 'success' ? (
          <div className="space-y-3 text-center py-4">
            <CheckCircle2 className="mx-auto h-9 w-9 text-emerald-500" />
            <p className="text-sm font-medium text-slate-900 dark:text-white">{message}</p>
            <Link href="/auth/sign-in">
              <Button className="w-full">Continue to Sign In</Button>
            </Link>
          </div>
        ) : (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              verify(token);
            }}
            className="space-y-4"
          >
            {status === 'error' && (
              <div className="flex items-center gap-2 rounded-md border border-red-300 bg-red-50 p-3 text-xs text-red-700 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-300">
                <AlertCircle className="h-4 w-4 shrink-0" /> {message}
              </div>
            )}
            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-[#A8B3C5]">Verification token</label>
              <Input required value={token} onChange={(e) => setToken(e.target.value)} placeholder="Paste your email verification token" />
            </div>
            <Button type="submit" loading={status === 'loading'} className="w-full">
              Verify Email
            </Button>
          </form>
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
