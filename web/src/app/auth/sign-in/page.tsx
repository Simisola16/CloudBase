'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Button, Card, CardContent, CloudbaseLogo, Input, useToast } from '@cloudbase/ui';
import { apiRequest } from '../../../lib/api-client';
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

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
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
        notify({ tone: 'info', title: 'Multi-factor authentication required', description: 'Enter the 6-digit code from your authenticator app.' });
        return;
      }
      if (res.accessToken && res.user) {
        await setSession(res.accessToken, res.user);
        notify({ tone: 'success', title: 'Signed in', description: `Welcome back, ${res.user.name}.` });
        router.push('/dashboard');
      }
    } catch (err) {
      notify({ tone: 'error', title: 'Sign-in failed', description: (err as Error).message });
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
          <p className="text-xs text-slate-600 dark:text-[#A8B3C5]">Access your databases, workspaces and billing console.</p>
        </div>

        <Card>
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-4">
              {!mfaChallenge ? (
                <>
                  <div>
                    <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-[#A8B3C5]">Email</label>
                    <Input required type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@company.com" autoComplete="email" />
                  </div>
                  <div>
                    <div className="mb-1.5 flex items-center justify-between">
                      <label className="text-xs font-medium text-slate-700 dark:text-[#A8B3C5]">Password</label>
                      <Link href="/auth/reset-password" className="text-xs text-[#3978F6] hover:underline">
                        Forgot password?
                      </Link>
                    </div>
                    <Input required type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" />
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
