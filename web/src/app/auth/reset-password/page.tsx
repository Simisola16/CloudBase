'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { Button, Card, CardContent, CloudbaseLogo, Input, useToast } from '@cloudbase/ui';
import { apiRequest } from '../../../lib/api-client';

export default function ResetPasswordPage() {
  const { notify } = useToast();
  const [step, setStep] = useState<'request' | 'confirm'>('request');
  const [email, setEmail] = useState('');
  const [token, setToken] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);

  const requestReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      await apiRequest('/auth/forgot-password', { method: 'POST', body: { email } });
      setStep('confirm');
      notify({ tone: 'success', title: 'Reset instructions sent', description: 'If an account exists, a reset token has been issued.' });
    } catch (err) {
      notify({ tone: 'error', title: 'Request failed', description: (err as Error).message });
    } finally {
      setLoading(false);
    }
  };

  const confirmReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      await apiRequest('/auth/reset-password', { method: 'POST', body: { token, password } });
      notify({ tone: 'success', title: 'Password updated', description: 'All prior sessions were revoked. Sign in with your new password.' });
    } catch (err) {
      notify({ tone: 'error', title: 'Reset failed', description: (err as Error).message });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col items-center justify-center px-4 py-12 cb-grid-pattern">
      <div className="w-full max-w-md space-y-6">
        <div className="flex flex-col items-center space-y-2">
          <Link href="/">
            <CloudbaseLogo size="lg" />
          </Link>
          <h1 className="text-xl font-semibold text-slate-900 dark:text-white">Reset password</h1>
        </div>

        <Card>
          <CardContent>
            {step === 'request' ? (
              <form onSubmit={requestReset} className="space-y-4">
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-[#A8B3C5]">Account email</label>
                  <Input required type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@company.com" />
                </div>
                <Button type="submit" loading={loading} className="w-full">
                  Send Reset Token
                </Button>
                <button
                  type="button"
                  onClick={() => setStep('confirm')}
                  className="w-full text-center text-xs text-[#3978F6] hover:underline"
                >
                  Already have a reset token?
                </button>
              </form>
            ) : (
              <form onSubmit={confirmReset} className="space-y-4">
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-[#A8B3C5]">Reset token</label>
                  <Input required value={token} onChange={(e) => setToken(e.target.value)} placeholder="Paste reset token" />
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-[#A8B3C5]">New password</label>
                  <Input required type="password" minLength={12} value={password} onChange={(e) => setPassword(e.target.value)} />
                </div>
                <Button type="submit" loading={loading} className="w-full">
                  Update Password
                </Button>
              </form>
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
