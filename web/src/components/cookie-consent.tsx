'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { Cookie, Settings2, ShieldCheck, X } from 'lucide-react';

const STORAGE_KEY = 'cb_cookie_consent_v1';

interface CookieConsentChoice {
  status: 'accepted' | 'denied' | 'custom';
  essential: true;
  analytics: boolean;
  preferences: boolean;
  updatedAt: string;
}

function persistConsent(choice: CookieConsentChoice) {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(choice));
  } catch {
    // Ignore storage quota / private mode errors
  }
  try {
    const secure = window.location.protocol === 'https:' ? '; Secure' : '';
    document.cookie = `dbo_cookie_consent=${encodeURIComponent(choice.status)}; Max-Age=15552000; Path=/; SameSite=Lax${secure}`;
  } catch {
    // Ignore cookie errors
  }
}

export function openCookiePreferences() {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('cb:open-cookie-consent'));
  }
}

export function CookieConsentBanner() {
  const [visible, setVisible] = useState(false);
  const [showDetails, setShowDetails] = useState(false);
  const [analytics, setAnalytics] = useState(true);
  const [preferences, setPreferences] = useState(true);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      const existing = window.localStorage.getItem(STORAGE_KEY);
      if (!existing) {
        setVisible(true);
      } else {
        const parsed = JSON.parse(existing) as Partial<CookieConsentChoice>;
        if (typeof parsed.analytics === 'boolean') setAnalytics(parsed.analytics);
        if (typeof parsed.preferences === 'boolean') setPreferences(parsed.preferences);
      }
    } catch {
      setVisible(true);
    }

    const onReopen = () => {
      setShowDetails(false);
      setVisible(true);
    };
    window.addEventListener('cb:open-cookie-consent', onReopen);
    return () => window.removeEventListener('cb:open-cookie-consent', onReopen);
  }, []);

  const handleAccept = () => {
    setAnalytics(true);
    setPreferences(true);
    persistConsent({
      status: 'accepted',
      essential: true,
      analytics: true,
      preferences: true,
      updatedAt: new Date().toISOString(),
    });
    setVisible(false);
  };

  const handleDeny = () => {
    setAnalytics(false);
    setPreferences(false);
    persistConsent({
      status: 'denied',
      essential: true,
      analytics: false,
      preferences: false,
      updatedAt: new Date().toISOString(),
    });
    setVisible(false);
  };

  const handleSaveCustom = () => {
    persistConsent({
      status: analytics && preferences ? 'accepted' : !analytics && !preferences ? 'denied' : 'custom',
      essential: true,
      analytics,
      preferences,
      updatedAt: new Date().toISOString(),
    });
    setVisible(false);
  };

  if (!visible) return null;

  return (
    <div
      role="dialog"
      aria-modal="false"
      aria-label="Cookie and privacy consent"
      className="fixed bottom-4 left-4 right-4 z-40 sm:bottom-5 sm:left-5 sm:right-auto sm:w-full sm:max-w-md"
    >
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xl dark:border-[#24344B] dark:bg-[#0D182A]">
        <div className="p-4 sm:p-5 space-y-3.5">
          {/* Header */}
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[#3978F6]/30 bg-[#3978F6]/10 text-[#3978F6] dark:text-[#55A6FF]">
                <Cookie className="h-4 w-4" />
              </div>
              <div>
                <h2 className="text-sm font-semibold text-slate-900 dark:text-white">We value your privacy</h2>
                <p className="text-[11px] text-slate-500 dark:text-[#A8B3C5]">Database Orbit Cookie Preferences</p>
              </div>
            </div>
            <button
              type="button"
              onClick={handleDeny}
              aria-label="Dismiss and deny optional cookies"
              className="rounded-md p-1 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-[#16263E] dark:hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {/* Description */}
          <p className="text-xs leading-relaxed text-slate-600 dark:text-[#A8B3C5]">
            We use essential cookies to keep your session and billing secure, plus optional cookies to remember preferences and improve site performance. Read our{' '}
            <Link href="/legal/privacy" className="font-medium text-[#3978F6] hover:underline dark:text-[#55A6FF]">
              Privacy Policy
            </Link>{' '}
            and{' '}
            <Link href="/legal/terms" className="font-medium text-[#3978F6] hover:underline dark:text-[#55A6FF]">
              Terms
            </Link>
            .
          </p>

          {/* Optional Granular Controls */}
          {showDetails && (
            <div className="space-y-2 rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs dark:border-[#24344B] dark:bg-[#08111F]">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <div className="flex items-center gap-1.5 font-medium text-slate-900 dark:text-white">
                    <ShieldCheck className="h-3.5 w-3.5 text-emerald-500" /> Essential Cookies
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-[#A8B3C5]">
                    Required for sign-in, security &amp; card checkout.
                  </div>
                </div>
                <span className="rounded bg-emerald-500/15 px-2 py-0.5 text-[10px] font-semibold text-emerald-700 dark:text-emerald-400">
                  Always On
                </span>
              </div>

              <label className="flex cursor-pointer items-center justify-between gap-2 border-t border-slate-200 pt-2 dark:border-[#24344B]">
                <div>
                  <div className="font-medium text-slate-900 dark:text-white">Preferences</div>
                  <div className="text-[11px] text-slate-500 dark:text-[#A8B3C5]">
                    Remembers dark/light theme and workspace settings.
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={preferences}
                  onChange={(e) => setPreferences(e.target.checked)}
                  className="h-4 w-4 accent-[#3978F6]"
                />
              </label>

              <label className="flex cursor-pointer items-center justify-between gap-2 border-t border-slate-200 pt-2 dark:border-[#24344B]">
                <div>
                  <div className="font-medium text-slate-900 dark:text-white">Performance &amp; Analytics</div>
                  <div className="text-[11px] text-slate-500 dark:text-[#A8B3C5]">
                    Helps us improve Cloud VPS console reliability.
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={analytics}
                  onChange={(e) => setAnalytics(e.target.checked)}
                  className="h-4 w-4 accent-[#3978F6]"
                />
              </label>
            </div>
          )}

          {/* Action Buttons */}
          <div className="flex flex-wrap items-center gap-2 pt-0.5">
            <button
              type="button"
              onClick={handleAccept}
              className="flex-1 rounded-lg bg-[#3978F6] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#2B66DE]"
            >
              Accept
            </button>
            <button
              type="button"
              onClick={handleDeny}
              className="flex-1 rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-100 dark:border-[#24344B] dark:bg-[#101D30] dark:text-slate-200 dark:hover:bg-[#16263E]"
            >
              Deny
            </button>
            {showDetails ? (
              <button
                type="button"
                onClick={handleSaveCustom}
                className="w-full rounded-lg border border-[#3978F6]/40 bg-[#3978F6]/10 px-3 py-1.5 text-xs font-semibold text-[#3978F6] transition-colors hover:bg-[#3978F6]/20 dark:text-[#55A6FF]"
              >
                Save Selected Preferences
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setShowDetails(true)}
                className="inline-flex items-center gap-1 rounded-lg px-2.5 py-2 text-xs font-medium text-slate-500 transition-colors hover:text-slate-900 dark:text-[#A8B3C5] dark:hover:text-white"
              >
                <Settings2 className="h-3.5 w-3.5" /> Customize
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
