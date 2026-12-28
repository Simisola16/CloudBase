'use client';

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Lock, Shield, ShieldAlert } from 'lucide-react';
import { Badge, Button, Card, CardContent, CloudbaseLogo, Input, useToast } from '@cloudbase/ui';
import { apiRequest } from '../../../lib/api-client';
import { useAuth, type UserSummary } from '../../../components/providers';

const STAFF_ROLES = ['SUPPORT_AGENT', 'PLATFORM_ADMIN', 'SUPER_ADMIN'];

export default function PrivateAdminLoginPage() {
  const router = useRouter();
  const { user, setSession, logout } = useAuth();
  const { notify } = useToast();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [mfaChallenge, setMfaChallenge] = useState<string | null>(null);
  const [mfaToken, setMfaToken] = useState('');
  const [deniedError, setDeniedError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const getNextAdminPath = () => {
    if (typeof window === 'undefined') return '/admin';
    const next = new URLSearchParams(window.location.search).get('next')?.trim() || '';
    return next.startsWith('/admin') && !next.startsWith('/admin/login') ? next : '/admin';
  };

  useEffect(() => {
    if (user && STAFF_ROLES.includes(user.role)) {
      router.replace(getNextAdminPath());
    }
  }, [user, router]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setDeniedError(null);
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
          title: 'Staff MFA verification required',
          description: 'Enter the 6-digit code from your authenticator app.',
        });
        return;
      }

      if (res.accessToken && res.user) {
        if (!STAFF_ROLES.includes(res.user.role)) {
          // Strictly refuse non-staff accounts on the private admin portal
          await logout();
          setDeniedError(
            'Access denied. This private portal is restricted to authorized Database Orbit platform administrators.',
          );
          notify({
            tone: 'error',
            title: 'Administrator role required',
            description: 'Customer accounts cannot authenticate into the private admin console.',
          });
          return;
        }

        await setSession(res.accessToken, res.user);
        notify({
          tone: 'success',
          title: 'Private session verified',
          description: `Signed in as ${res.user.name} (${res.user.role}).`,
        });
        router.push(getNextAdminPath());
      }
    } catch (err) {
      setDeniedError((err as Error).message);
      notify({ tone: 'error', title: 'Authentication failed', description: (err as Error).message });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[#08111F] px-4 py-12 text-white cb-grid-pattern">
      <div className="w-full max-w-md space-y-6">
        <div className="flex flex-col items-center text-center space-y-3">
          <CloudbaseLogo size="lg" />
          <Badge tone="amber">PRIVATE OPERATIONS PORTAL</Badge>
          <div className="space-y-1">
            <h1 className="text-xl font-semibold text-white">Administrator Authentication</h1>
            <p className="text-xs text-[#A8B3C5]">
              Restricted control-plane portal. Authorized Database Orbit staff only.
            </p>
          </div>
        </div>

        <Card className="border-[#24344B] bg-[#0B1526]">
          <CardContent className="p-6">
            {deniedError && (
              <div className="mb-4 flex items-start gap-2.5 rounded-lg border border-red-500/40 bg-red-500/10 p-3 text-xs text-red-200">
                <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-red-400" />
                <span>{deniedError}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              {!mfaChallenge ? (
                <>
                  <div>
                    <label
                      htmlFor="admin-email"
                      className="mb-1.5 block text-xs font-medium text-[#A8B3C5]"
                    >
                      Administrator Email
                    </label>
                    <Input
                      id="admin-email"
                      name="email"
                      required
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="admin@cloudbase.internal"
                      autoComplete="username"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="admin-password"
                      className="mb-1.5 block text-xs font-medium text-[#A8B3C5]"
                    >
                      Password
                    </label>
                    <Input
                      id="admin-password"
                      name="password"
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
                  <label
                    htmlFor="admin-mfa"
                    className="mb-1.5 block text-xs font-medium text-[#A8B3C5]"
                  >
                    6-Digit Authenticator Code or Recovery Code
                  </label>
                  <Input
                    id="admin-mfa"
                    name="mfaToken"
                    required
                    value={mfaToken}
                    onChange={(e) => setMfaToken(e.target.value)}
                    placeholder="123456"
                    autoFocus
                  />
                </div>
              )}

              <Button type="submit" loading={loading} className="w-full">
                <Lock className="h-4 w-4" />
                {mfaChallenge ? 'Verify MFA & Enter Console' : 'Sign In to Private Admin Portal'}
              </Button>
            </form>

            <div className="mt-5 flex items-center gap-2 border-t border-[#24344B] pt-4 text-[11px] text-[#A8B3C5]">
              <Shield className="h-3.5 w-3.5 shrink-0 text-amber-400" />
              <span>
                All administrative sign-ins, credential updates, and account actions are recorded in the immutable audit
                log.
              </span>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
