'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Button, Card, CardContent, CloudbaseLogo, Input, useToast } from '@cloudbase/ui';
import { apiRequest } from '../../../lib/api-client';
import { useAuth, type UserSummary } from '../../../components/providers';

export default function SignUpPage() {
  const router = useRouter();
  const { setSession } = useAuth();
  const { notify } = useToast();
  const [name, setName] = useState('');
  const [organizationName, setOrganizationName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      await apiRequest('/auth/register', {
        method: 'POST',
        body: { name, email, password, organizationName: organizationName || undefined },
      });
      // Immediately sign in after registration
      const login = await apiRequest<{ accessToken: string; user: UserSummary }>('/auth/login', {
        method: 'POST',
        body: { email, password },
      });
      await setSession(login.accessToken, login.user);
      notify({ tone: 'success', title: 'Workspace ready', description: 'Your Database Orbit account and organization have been created.' });
      router.push('/dashboard');
    } catch (err) {
      notify({ tone: 'error', title: 'Registration failed', description: (err as Error).message });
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
          <h1 className="text-xl font-semibold text-slate-900 dark:text-white">Create your Database Orbit account</h1>
          <p className="text-xs text-slate-600 dark:text-[#A8B3C5]">
            Provision and govern cloud database infrastructure from one account.
          </p>
        </div>

        <Card>
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-[#A8B3C5]">Full name</label>
                <Input required value={name} onChange={(e) => setName(e.target.value)} placeholder="Jordan Taylor" />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-[#A8B3C5]">
                  Organization name <span className="text-slate-400">(optional)</span>
                </label>
                <Input value={organizationName} onChange={(e) => setOrganizationName(e.target.value)} placeholder="Acme Engineering" />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-[#A8B3C5]">Work email</label>
                <Input required type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="jordan@acme.com" autoComplete="email" />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-[#A8B3C5]">
                  Password <span className="text-slate-400">(12+ chars, upper, lower &amp; number)</span>
                </label>
                <Input required type="password" minLength={12} value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="new-password" />
              </div>

              <Button type="submit" loading={loading} className="w-full">
                Create Account
              </Button>
            </form>
          </CardContent>
        </Card>

        <p className="text-center text-xs text-slate-600 dark:text-[#A8B3C5]">
          Already have an account?{' '}
          <Link href="/auth/sign-in" className="font-medium text-[#3978F6] hover:underline">
            Sign in
          </Link>
        </p>
      </div>
    </div>
  );
}
