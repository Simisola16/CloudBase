'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { AlertCircle, Check, Eye, EyeOff } from 'lucide-react';
import { Button, Card, CardContent, CloudbaseLogo, Input, useToast } from '@cloudbase/ui';
import { apiRequest, ApiClientError } from '../../../lib/api-client';
import { useAuth, type UserSummary } from '../../../components/providers';

export default function SignUpPage() {
  const router = useRouter();
  const { setSession } = useAuth();
  const { notify } = useToast();
  const [name, setName] = useState('');
  const [organizationName, setOrganizationName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const pwChecks = {
    length: password.length >= 12,
    upper: /[A-Z]/.test(password),
    lower: /[a-z]/.test(password),
    number: /[0-9]/.test(password),
  };
  const passwordValid = pwChecks.length && pwChecks.upper && pwChecks.lower && pwChecks.number;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const trimmedName = name.trim();
    const trimmedEmail = email.trim();
    const trimmedOrg = organizationName.trim();

    if (!trimmedName) {
      setError('Please enter your full name.');
      return;
    }
    if (trimmedOrg && trimmedOrg.length < 2) {
      setError('Organization name must be at least 2 characters (or leave it blank).');
      return;
    }
    if (!passwordValid) {
      setError('Password must be at least 12 characters and include an uppercase letter, a lowercase letter, and a number.');
      return;
    }

    setLoading(true);
    try {
      await apiRequest('/auth/register', {
        method: 'POST',
        body: {
          name: trimmedName,
          email: trimmedEmail,
          password,
          organizationName: trimmedOrg || undefined,
        },
      });
      // Immediately sign in after registration
      const login = await apiRequest<{ accessToken: string; user: UserSummary }>('/auth/login', {
        method: 'POST',
        body: { email: trimmedEmail, password },
      });
      await setSession(login.accessToken, login.user);
      notify({
        tone: 'success',
        title: 'Workspace ready',
        description: 'Your Database Orbit account is active. Check your email for your verification link.',
      });
      router.push('/dashboard');
    } catch (err) {
      let msg = (err as Error).message || 'Registration failed.';
      if (err instanceof ApiClientError && Array.isArray(err.details) && err.details.length > 0) {
        const firstDetail = (err.details as Array<{ message?: string }>)[0]?.message;
        if (firstDetail && !msg.includes(firstDetail)) msg = firstDetail;
      }
      setError(msg);
      notify({ tone: 'error', title: 'Registration failed', description: msg });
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
              {error && (
                <div className="flex items-start gap-2 rounded-lg border border-red-300 bg-red-50 p-3 text-xs text-red-700 dark:border-red-500/40 dark:bg-red-500/10 dark:text-red-300">
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{error}</span>
                </div>
              )}

              <div>
                <label htmlFor="signup-name" className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-[#A8B3C5]">
                  Full name
                </label>
                <Input
                  id="signup-name"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Jordan Taylor"
                />
              </div>
              <div>
                <label htmlFor="signup-org" className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-[#A8B3C5]">
                  Organization name <span className="text-slate-400">(optional)</span>
                </label>
                <Input
                  id="signup-org"
                  value={organizationName}
                  onChange={(e) => setOrganizationName(e.target.value)}
                  placeholder="Acme Engineering"
                />
              </div>
              <div>
                <label htmlFor="signup-email" className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-[#A8B3C5]">
                  Work email
                </label>
                <Input
                  id="signup-email"
                  required
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="jordan@acme.com"
                  autoComplete="email"
                />
              </div>
              <div>
                <label htmlFor="signup-password" className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-[#A8B3C5]">
                  Password
                </label>
                <div className="relative">
                  <Input
                    id="signup-password"
                    required
                    type={showPassword ? 'text' : 'password'}
                    minLength={12}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    autoComplete="new-password"
                    className="pr-10"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-1 text-slate-400 hover:text-slate-600 dark:hover:text-white"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
                <div className="mt-2 grid grid-cols-2 gap-1.5 text-[11px]">
                  {[
                    { ok: pwChecks.length, label: '12+ characters' },
                    { ok: pwChecks.upper, label: 'Uppercase letter (A-Z)' },
                    { ok: pwChecks.lower, label: 'Lowercase letter (a-z)' },
                    { ok: pwChecks.number, label: 'Number (0-9)' },
                  ].map((item) => (
                    <span
                      key={item.label}
                      className={`inline-flex items-center gap-1 ${
                        item.ok ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-500 dark:text-[#A8B3C5]'
                      }`}
                    >
                      <Check className={`h-3 w-3 ${item.ok ? 'opacity-100' : 'opacity-30'}`} />
                      {item.label}
                    </span>
                  ))}
                </div>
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
