'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  AlertCircle,
  Building2,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  LogIn,
  ShieldCheck,
  UserPlus,
} from 'lucide-react';
import { Badge, Button, Card, CardContent, CloudbaseLogo, Input, Skeleton, useToast } from '@cloudbase/ui';
import { apiRequest } from '../../../lib/api-client';
import { useAuth, type UserSummary } from '../../../components/providers';

interface InvitationPreview {
  email: string;
  role: string;
  organizationId: string;
  organizationName: string;
  inviterName: string;
  expiresAt: string;
  accountExists: boolean;
}

export default function AcceptInvitePage() {
  const router = useRouter();
  const { user, setSession, refreshSession, selectOrg } = useAuth();
  const { notify } = useToast();

  const [token, setToken] = useState('');
  const [preview, setPreview] = useState<InvitationPreview | null>(null);
  const [loadingPreview, setLoadingPreview] = useState(true);
  const [previewError, setPreviewError] = useState<string | null>(null);

  // New member password creation fields
  const [fullName, setFullName] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  // Existing account sign-in fields
  const [existingPassword, setExistingPassword] = useState('');
  const [mfaChallenge, setMfaChallenge] = useState<string | null>(null);
  const [mfaToken, setMfaToken] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    const urlToken = params.get('token')?.trim() || params.get('invite')?.trim() || '';
    setToken(urlToken);
    if (!urlToken) {
      setPreviewError('No invitation token was found in this link. Please open the invitation link from your email.');
      setLoadingPreview(false);
      return;
    }

    setLoadingPreview(true);
    setPreviewError(null);
    apiRequest<InvitationPreview>(`/invitations/preview?token=${encodeURIComponent(urlToken)}`, {
      organizationId: null,
    })
      .then((data) => {
        setPreview(data);
      })
      .catch((err) => {
        setPreviewError((err as Error).message || 'This invitation link is invalid or has expired.');
      })
      .finally(() => {
        setLoadingPreview(false);
      });
  }, []);

  const hasMinLen = password.length >= 12;
  const hasUpper = /[A-Z]/.test(password);
  const hasLower = /[a-z]/.test(password);
  const hasNumber = /\d/.test(password);
  const passwordsMatch = password.length > 0 && password === confirmPassword;

  const handleCreatePasswordAndJoin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!preview || !token) return;
    setErrorMsg(null);

    if (!fullName.trim()) {
      setErrorMsg('Please enter your full name.');
      return;
    }
    if (!hasMinLen || !hasUpper || !hasLower || !hasNumber) {
      setErrorMsg('Password must be at least 12 characters and include uppercase, lowercase, and a number.');
      return;
    }
    if (!passwordsMatch) {
      setErrorMsg('Passwords do not match.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await apiRequest<{
        accessToken: string;
        organizationId: string;
        organizationName: string;
        user: UserSummary;
      }>('/invitations/accept-with-password', {
        method: 'POST',
        organizationId: null,
        body: {
          token,
          name: fullName.trim(),
          password,
        },
      });
      await setSession(res.accessToken, res.user);
      selectOrg(res.organizationId);
      notify({
        tone: 'success',
        title: `Welcome to ${res.organizationName}`,
        description: 'Your login password has been created and you are now signed into the company workspace.',
      });
      router.push('/dashboard');
    } catch (err) {
      const msg = (err as Error).message || 'Could not accept invitation.';
      setErrorMsg(msg);
      notify({ tone: 'error', title: 'Could not join workspace', description: msg });
    } finally {
      setSubmitting(false);
    }
  };

  const handleAcceptSignedIn = async () => {
    if (!preview || !token) return;
    setSubmitting(true);
    setErrorMsg(null);
    try {
      const res = await apiRequest<{ organizationId: string }>('/invitations/accept', {
        method: 'POST',
        organizationId: null,
        body: { token },
      });
      await refreshSession();
      selectOrg(res.organizationId);
      notify({
        tone: 'success',
        title: `Joined ${preview.organizationName}`,
        description: 'Switched your active workspace to the company console.',
      });
      router.push('/dashboard');
    } catch (err) {
      const msg = (err as Error).message || 'Could not accept invitation.';
      setErrorMsg(msg);
      notify({ tone: 'error', title: 'Acceptance failed', description: msg });
    } finally {
      setSubmitting(false);
    }
  };

  const handleSignInAndAccept = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!preview || !token) return;
    setSubmitting(true);
    setErrorMsg(null);
    try {
      const loginRes = await apiRequest<{
        accessToken?: string;
        user?: UserSummary;
        mfaRequired?: boolean;
        mfaChallenge?: string;
      }>('/auth/login', {
        method: 'POST',
        organizationId: null,
        body: {
          email: preview.email,
          password: existingPassword,
          ...(mfaChallenge ? { mfaChallenge, mfaToken } : {}),
        },
      });
      if (loginRes.mfaRequired && loginRes.mfaChallenge) {
        setMfaChallenge(loginRes.mfaChallenge);
        notify({
          tone: 'info',
          title: 'Authenticator code required',
          description: 'Enter the 6-digit code from your authenticator app to finish joining.',
        });
        return;
      }
      if (loginRes.accessToken && loginRes.user) {
        await setSession(loginRes.accessToken, loginRes.user);
        const accepted = await apiRequest<{ organizationId: string }>('/invitations/accept', {
          method: 'POST',
          organizationId: null,
          body: { token },
        });
        await refreshSession();
        selectOrg(accepted.organizationId);
        notify({
          tone: 'success',
          title: `Joined ${preview.organizationName}`,
          description: `You now have ${preview.role.replace(/_/g, ' ')} access to ${preview.organizationName}.`,
        });
        router.push('/dashboard');
      }
    } catch (err) {
      const msg = (err as Error).message || 'Sign-in failed.';
      setErrorMsg(msg);
      notify({ tone: 'error', title: 'Unable to sign in', description: msg });
    } finally {
      setSubmitting(false);
    }
  };

  const roleLabel = preview ? preview.role.replace(/_/g, ' ') : '';
  const signedInAsInvitedEmail = Boolean(
    user && preview && user.email.toLowerCase() === preview.email.toLowerCase(),
  );

  return (
    <div className="flex min-h-screen flex-col items-center justify-center px-4 py-12 cb-grid-pattern">
      <div className="w-full max-w-md space-y-6">
        <div className="flex flex-col items-center text-center space-y-2">
          <Link href="/">
            <CloudbaseLogo size="lg" />
          </Link>
          <h1 className="text-xl font-semibold text-slate-900 dark:text-white">
            {preview ? `Join ${preview.organizationName}` : 'Workspace Invitation'}
          </h1>
          <p className="text-xs text-slate-600 dark:text-[#A8B3C5]">
            {preview
              ? preview.accountExists
                ? 'Sign in with your invited email to accept workspace access.'
                : 'Create your login password below to access the company workspace.'
              : 'Verifying your Database Orbit workspace invitation…'}
          </p>
        </div>

        <Card>
          <CardContent className="pt-6 space-y-4">
            {loadingPreview ? (
              <div className="space-y-3">
                <Skeleton className="h-16 w-full" />
                <Skeleton className="h-10 w-full" />
                <Skeleton className="h-10 w-full" />
              </div>
            ) : previewError || !preview ? (
              <div className="space-y-4 text-center">
                <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-red-500/15 text-red-600 dark:text-red-400">
                  <AlertCircle className="h-5 w-5" />
                </div>
                <p className="text-xs text-slate-600 dark:text-[#A8B3C5]">
                  {previewError || 'This invitation link is invalid or expired.'}
                </p>
                <Link href="/auth/sign-in" className="block">
                  <Button className="w-full">Go to Sign In</Button>
                </Link>
              </div>
            ) : (
              <>
                {/* Workspace Invite Summary Banner */}
                <div className="rounded-xl border border-[#3978F6]/30 bg-[#3978F6]/[0.06] p-3.5 text-xs space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 font-semibold text-slate-900 dark:text-white">
                      <Building2 className="h-4 w-4 text-[#3978F6]" />
                      {preview.organizationName}
                    </span>
                    <Badge tone="blue">{roleLabel}</Badge>
                  </div>
                  <div className="text-[11px] text-slate-600 dark:text-[#A8B3C5]">
                    Invited by <strong className="text-slate-900 dark:text-white">{preview.inviterName}</strong> for{' '}
                    <code className="font-mono text-slate-900 dark:text-white">{preview.email}</code>
                  </div>
                </div>

                {errorMsg && (
                  <div className="flex items-start gap-2 rounded-lg border border-red-300 bg-red-50 p-3 text-xs text-red-700 dark:border-red-500/40 dark:bg-red-500/10 dark:text-red-300">
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                    <span>{errorMsg}</span>
                  </div>
                )}

                {!preview.accountExists ? (
                  /* New Team Member — Create Password Form */
                  <form onSubmit={handleCreatePasswordAndJoin} className="space-y-4">
                    <div>
                      <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-[#A8B3C5]">
                        Work Email (Invited)
                      </label>
                      <Input value={preview.email} disabled className="font-mono text-xs opacity-80" />
                    </div>

                    <div>
                      <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-[#A8B3C5]">
                        Your Full Name
                      </label>
                      <Input
                        required
                        value={fullName}
                        onChange={(e) => setFullName(e.target.value)}
                        placeholder="e.g. Alex Morgan"
                        autoComplete="name"
                      />
                    </div>

                    <div>
                      <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-[#A8B3C5]">
                        Create Login Password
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
                        Confirm Password
                      </label>
                      <Input
                        required
                        type={showPassword ? 'text' : 'password'}
                        autoComplete="new-password"
                        minLength={12}
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                        placeholder="Re-enter your password"
                      />
                    </div>

                    <div className="grid grid-cols-2 gap-1.5 rounded-lg border border-slate-200 bg-slate-50 p-2.5 text-[11px] dark:border-[#24344B] dark:bg-[#08111F]">
                      {[
                        { ok: hasMinLen, label: '12+ characters' },
                        { ok: hasUpper, label: 'Uppercase (A–Z)' },
                        { ok: hasLower, label: 'Lowercase (a–z)' },
                        { ok: hasNumber, label: 'Number (0–9)' },
                        { ok: passwordsMatch, label: 'Passwords match' },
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

                    <Button type="submit" loading={submitting} className="w-full">
                      <UserPlus className="h-4 w-4" /> Create Password &amp; Join {preview.organizationName}
                    </Button>

                    <p className="text-center text-[11px] text-slate-500 dark:text-[#A8B3C5]">
                      You will use <strong className="font-mono">{preview.email}</strong> and this password to sign in
                      for {preview.organizationName} anytime.
                    </p>
                  </form>
                ) : signedInAsInvitedEmail ? (
                  /* Existing Account — Already Signed In */
                  <div className="space-y-4">
                    <div className="flex items-start gap-2 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-800 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-300">
                      <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0" />
                      <span>
                        Signed in as <strong>{user?.email}</strong>. Click below to join{' '}
                        <strong>{preview.organizationName}</strong>.
                      </span>
                    </div>
                    <Button loading={submitting} onClick={() => void handleAcceptSignedIn()} className="w-full">
                      <KeyRound className="h-4 w-4" /> Accept &amp; Join {preview.organizationName}
                    </Button>
                  </div>
                ) : (
                  /* Existing Account — Sign In to Accept */
                  <form onSubmit={handleSignInAndAccept} className="space-y-4">
                    <p className="text-xs text-slate-600 dark:text-[#A8B3C5]">
                      An account already exists for <strong className="font-mono">{preview.email}</strong>. Enter your
                      password to sign in and join <strong>{preview.organizationName}</strong>.
                    </p>
                    <div>
                      <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-[#A8B3C5]">
                        Email
                      </label>
                      <Input value={preview.email} disabled className="font-mono text-xs opacity-80" />
                    </div>
                    {!mfaChallenge ? (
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
                          value={existingPassword}
                          onChange={(e) => setExistingPassword(e.target.value)}
                          autoComplete="current-password"
                        />
                      </div>
                    ) : (
                      <div>
                        <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-[#A8B3C5]">
                          6-digit Authenticator Code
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
                    <Button type="submit" loading={submitting} className="w-full">
                      <LogIn className="h-4 w-4" /> Sign In &amp; Join {preview.organizationName}
                    </Button>
                  </form>
                )}
              </>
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
