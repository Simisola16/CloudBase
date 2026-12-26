'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { AlertCircle, Check, CheckCircle2, Eye, EyeOff, Mail } from 'lucide-react';
import { Button, Card, CardContent, CloudbaseLogo, Input, useToast } from '@cloudbase/ui';
import { apiRequest, ApiClientError } from '../../../lib/api-client';

export default function SignUpPage() {
  const { notify } = useToast();
  const [name, setName] = useState('');
  const [organizationName, setOrganizationName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [registeredEmail, setRegisteredEmail] = useState<string | null>(null);
  const [resending, setResending] = useState(false);
  const [cooldown, setCooldown] = useState(0);

  useEffect(() => {
    if (cooldown <= 0) return;
    const t = window.setInterval(() => setCooldown((c) => Math.max(0, c - 1)), 1000);
    return () => window.clearInterval(t);
  }, [cooldown]);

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
    const trimmedEmail = email.trim().toLowerCase();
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
      setRegisteredEmail(trimmedEmail);
      setCooldown(60);
      notify({
        tone: 'success',
        title: 'Account created — verify your email',
        description: `We sent a verification link to ${trimmedEmail}. Verify your email before signing in.`,
      });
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

  const handleResend = async () => {
    if (!registeredEmail || resending || cooldown > 0) return;
    setResending(true);
    try {
      await apiRequest('/auth/resend-verification', {
        method: 'POST',
        body: { email: registeredEmail },
      });
      setCooldown(60);
      notify({
        tone: 'success',
        title: 'Verification email resent',
        description: `Check ${registeredEmail} (and your spam folder) for your fresh link.`,
      });
    } catch (err) {
      notify({ tone: 'error', title: 'Resend failed', description: (err as Error).message });
    } finally {
      setResending(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col items-center justify-center px-4 py-12 cb-grid-pattern">
      <div className="w-full max-w-md space-y-6">
        <div className="flex flex-col items-center text-center space-y-2">
          <Link href="/">
            <CloudbaseLogo size="lg" />
          </Link>
          <h1 className="text-xl font-semibold text-slate-900 dark:text-white">
            {registeredEmail ? 'Verify your email address' : 'Create your Database Orbit account'}
          </h1>
          <p className="text-xs text-slate-600 dark:text-[#A8B3C5]">
            {registeredEmail
              ? 'One quick step before signing in to your cloud console.'
              : 'Deploy dedicated Linux & Windows Cloud VPS servers from one workspace.'}
          </p>
        </div>

        <Card>
          <CardContent>
            {registeredEmail ? (
              <div className="space-y-4 py-2 text-center">
                <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full border border-[#3978F6]/30 bg-[#3978F6]/10 text-[#3978F6] dark:text-[#55A6FF]">
                  <Mail className="h-6 w-6" />
                </div>
                <div className="space-y-1.5">
                  <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                    Check your inbox to activate your account
                  </h2>
                  <p className="text-xs leading-relaxed text-slate-600 dark:text-[#A8B3C5]">
                    We sent a verification link to{' '}
                    <strong className="text-slate-900 dark:text-white">{registeredEmail}</strong>. You must click the
                    verification link before you can sign in.
                  </p>
                </div>

                <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-left text-[11px] text-slate-600 dark:border-[#24344B] dark:bg-[#08111F] dark:text-[#A8B3C5]">
                  <div className="flex items-center gap-1.5 font-medium text-slate-800 dark:text-slate-200">
                    <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" />
                    Didn&apos;t receive the email?
                  </div>
                  <p className="mt-1">
                    Check your spam or promotions folder, or click below to send a fresh verification link.
                  </p>
                </div>

                <div className="space-y-2.5 pt-1">
                  <Link href="/auth/sign-in" className="block">
                    <Button className="w-full">I&apos;ve Verified — Go to Sign In</Button>
                  </Link>
                  <Button
                    type="button"
                    variant="outline"
                    loading={resending}
                    disabled={cooldown > 0}
                    onClick={() => void handleResend()}
                    className="w-full"
                  >
                    {cooldown > 0 ? `Resend Verification Email (${cooldown}s)` : 'Resend Verification Email'}
                  </Button>
                </div>
              </div>
            ) : (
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
                    Active email address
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
            )}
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
