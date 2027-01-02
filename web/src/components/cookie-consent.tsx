'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { Check, ChevronDown, Cookie, Lock, Settings2, ShieldCheck, Sliders, Sparkles, X } from 'lucide-react';

const STORAGE_KEY = 'cb_cookie_consent_v2';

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
  const [closing, setClosing] = useState(false);
  const [showDetails, setShowDetails] = useState(false);
  const [analytics, setAnalytics] = useState(true);
  const [preferences, setPreferences] = useState(true);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    let openTimer: number | null = null;
    try {
      const existing = window.localStorage.getItem(STORAGE_KEY);
      if (!existing) {
        // Brief delay after hydration so visitors clearly see the smooth entrance animation
        openTimer = window.setTimeout(() => {
          setClosing(false);
          setVisible(true);
        }, 300);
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
      setClosing(false);
      setVisible(true);
    };
    window.addEventListener('cb:open-cookie-consent', onReopen);
    return () => {
      if (openTimer) window.clearTimeout(openTimer);
      window.removeEventListener('cb:open-cookie-consent', onReopen);
    };
  }, []);

  const dismissWithAnimation = (choice: CookieConsentChoice) => {
    persistConsent(choice);
    if (choice.status === 'accepted' || choice.analytics) {
      window.dispatchEvent(new CustomEvent('cb:consent-accepted'));
    }
    setClosing(true);
    window.setTimeout(() => {
      setVisible(false);
      setClosing(false);
    }, 220);
  };

  const handleAccept = () => {
    setAnalytics(true);
    setPreferences(true);
    dismissWithAnimation({
      status: 'accepted',
      essential: true,
      analytics: true,
      preferences: true,
      updatedAt: new Date().toISOString(),
    });
  };

  const handleDeny = () => {
    setAnalytics(false);
    setPreferences(false);
    dismissWithAnimation({
      status: 'denied',
      essential: true,
      analytics: false,
      preferences: false,
      updatedAt: new Date().toISOString(),
    });
  };

  const handleSaveCustom = () => {
    dismissWithAnimation({
      status: analytics && preferences ? 'accepted' : !analytics && !preferences ? 'denied' : 'custom',
      essential: true,
      analytics,
      preferences,
      updatedAt: new Date().toISOString(),
    });
  };

  if (!visible) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="dbo-cookie-title"
      className={`fixed inset-0 z-[80] flex items-end justify-center bg-[#040914]/65 px-3 pt-6 pb-3 backdrop-blur-sm sm:px-6 sm:pb-6 ${
        closing ? 'cb-consent-backdrop-out' : 'cb-consent-backdrop-in'
      }`}
    >
      <div
        className={`relative w-full max-w-3xl max-h-[90dvh] overflow-y-auto rounded-2xl border border-slate-200 bg-white shadow-[0_-20px_70px_-15px_rgba(4,9,20,0.65)] dark:border-[#24344B] dark:bg-[#0D182A] ${
          closing ? 'cb-consent-modal-out' : 'cb-consent-modal-in'
        }`}
      >
        {/* Top Blue Gradient Accent Bar */}
        <div className="h-1.5 w-full bg-gradient-to-r from-[#3978F6] via-[#55A6FF] to-[#3978F6]" />

        <div className="p-6 sm:p-8 space-y-5">
          {/* Header Row */}
          <div className="flex items-start justify-between gap-4">
            <div className="flex items-center gap-3.5">
              <div className="relative flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-[#3978F6]/40 bg-[#3978F6]/15 text-[#3978F6] dark:text-[#55A6FF]">
                <span className="absolute inset-0 animate-ping rounded-xl bg-[#3978F6]/20 [animation-duration:2.6s]" />
                <Cookie className="relative h-6 w-6" />
              </div>
              <div>
                <div className="inline-flex items-center gap-1.5 rounded-full border border-[#3978F6]/30 bg-[#3978F6]/10 px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-[#3978F6] dark:text-[#55A6FF]">
                  <ShieldCheck className="h-3 w-3" /> Privacy &amp; Cookie Notice
                </div>
                <h2
                  id="dbo-cookie-title"
                  className="mt-1 text-xl font-bold tracking-tight text-slate-900 dark:text-white"
                >
                  We value your privacy
                </h2>
              </div>
            </div>

            <button
              type="button"
              onClick={handleDeny}
              aria-label="Close and deny optional cookies"
              className="rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-[#16263E] dark:hover:text-white"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          {/* Description */}
          <p className="text-sm leading-relaxed text-slate-600 dark:text-[#A8B3C5]">
            <strong className="font-semibold text-slate-900 dark:text-white">Database Orbit</strong> uses essential
            cookies to keep your account, Cloud VPS console, and encrypted USD card checkout secure, along with optional
            cookies to remember your preferences and improve site performance. Choose{' '}
            <strong className="font-semibold text-slate-900 dark:text-white">Accept</strong> or{' '}
            <strong className="font-semibold text-slate-900 dark:text-white">Deny</strong> below — you can change your
            choice anytime in our footer. Read our{' '}
            <Link
              href="/legal/privacy"
              onClick={() => setVisible(false)}
              className="font-medium text-[#3978F6] hover:underline dark:text-[#55A6FF]"
            >
              Privacy Policy
            </Link>{' '}
            and{' '}
            <Link
              href="/legal/terms"
              onClick={() => setVisible(false)}
              className="font-medium text-[#3978F6] hover:underline dark:text-[#55A6FF]"
            >
              Terms and Conditions
            </Link>
            .
          </p>

          {/* 3-Tile Quick Overview */}
          <div className="grid grid-cols-3 gap-2.5 text-xs">
            <div className="rounded-xl border border-slate-200 bg-slate-50/90 p-3 dark:border-[#24344B] dark:bg-[#08111F]">
              <div className="flex items-center gap-1.5 font-semibold text-slate-900 dark:text-white">
                <Lock className="h-3.5 w-3.5 text-emerald-500" />
                <span>Security</span>
              </div>
              <p className="mt-1 text-[11px] text-slate-500 dark:text-[#A8B3C5]">Always active for login &amp; billing</p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-slate-50/90 p-3 dark:border-[#24344B] dark:bg-[#08111F]">
              <div className="flex items-center gap-1.5 font-semibold text-slate-900 dark:text-white">
                <Sliders className="h-3.5 w-3.5 text-[#3978F6]" />
                <span>Preferences</span>
              </div>
              <p className="mt-1 text-[11px] text-slate-500 dark:text-[#A8B3C5]">Theme &amp; workspace layout</p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-slate-50/90 p-3 dark:border-[#24344B] dark:bg-[#08111F]">
              <div className="flex items-center gap-1.5 font-semibold text-slate-900 dark:text-white">
                <Sparkles className="h-3.5 w-3.5 text-[#55A6FF]" />
                <span>Performance</span>
              </div>
              <p className="mt-1 text-[11px] text-slate-500 dark:text-[#A8B3C5]">Speed &amp; reliability insights</p>
            </div>
          </div>

          {/* Expandable Customize Section */}
          <div>
            <button
              type="button"
              onClick={() => setShowDetails((v) => !v)}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#3978F6] transition-colors hover:text-[#2B66DE] dark:text-[#55A6FF]"
            >
              <Settings2 className="h-3.5 w-3.5" />
              <span>{showDetails ? 'Hide Cookie Settings' : 'Customize Cookie Settings'}</span>
              <ChevronDown className={`h-3.5 w-3.5 transition-transform duration-200 ${showDetails ? 'rotate-180' : ''}`} />
            </button>

            <div
              className={`grid transition-all duration-300 ease-out ${
                showDetails ? 'mt-3 grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0'
              }`}
            >
              <div className="overflow-hidden">
                <div className="space-y-2.5 rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs dark:border-[#24344B] dark:bg-[#08111F]">
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <div className="font-semibold text-slate-900 dark:text-white">Essential Cookies</div>
                      <div className="text-[11px] text-slate-500 dark:text-[#A8B3C5]">
                        Required for authentication, CSRF protection &amp; card checkout.
                      </div>
                    </div>
                    <span className="shrink-0 rounded-md bg-emerald-500/15 px-2.5 py-1 text-[10px] font-semibold text-emerald-700 dark:text-emerald-400">
                      Always On
                    </span>
                  </div>

                  <label className="flex cursor-pointer items-center justify-between gap-3 border-t border-slate-200 pt-2.5 dark:border-[#24344B]">
                    <div>
                      <div className="font-semibold text-slate-900 dark:text-white">Preferences</div>
                      <div className="text-[11px] text-slate-500 dark:text-[#A8B3C5]">
                        Remembers dark/light theme and active workspace choices.
                      </div>
                    </div>
                    <input
                      type="checkbox"
                      checked={preferences}
                      onChange={(e) => setPreferences(e.target.checked)}
                      className="h-4 w-4 accent-[#3978F6]"
                    />
                  </label>

                  <label className="flex cursor-pointer items-center justify-between gap-3 border-t border-slate-200 pt-2.5 dark:border-[#24344B]">
                    <div>
                      <div className="font-semibold text-slate-900 dark:text-white">Performance &amp; Analytics</div>
                      <div className="text-[11px] text-slate-500 dark:text-[#A8B3C5]">
                        Helps us monitor platform speed and improve Cloud VPS UX.
                      </div>
                    </div>
                    <input
                      type="checkbox"
                      checked={analytics}
                      onChange={(e) => setAnalytics(e.target.checked)}
                      className="h-4 w-4 accent-[#3978F6]"
                    />
                  </label>

                  <div className="pt-1">
                    <button
                      type="button"
                      onClick={handleSaveCustom}
                      className="w-full rounded-lg border border-[#3978F6]/40 bg-[#3978F6]/10 px-4 py-2 text-xs font-semibold text-[#3978F6] transition-colors hover:bg-[#3978F6]/20 dark:text-[#55A6FF]"
                    >
                      Save Selected Preferences
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Primary Action Buttons */}
          <div className="grid grid-cols-1 gap-3 pt-1 sm:grid-cols-2">
            <button
              type="button"
              onClick={handleDeny}
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-5 py-3 text-sm font-semibold text-slate-700 transition-all duration-150 hover:bg-slate-100 active:scale-[0.98] dark:border-[#24344B] dark:bg-[#101D30] dark:text-slate-200 dark:hover:bg-[#16263E]"
            >
              Deny
            </button>
            <button
              type="button"
              onClick={handleAccept}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#3978F6] px-5 py-3 text-sm font-semibold text-white shadow-lg shadow-[#3978F6]/25 transition-all duration-150 hover:-translate-y-0.5 hover:bg-[#2B66DE] active:scale-[0.98]"
            >
              <Check className="h-4 w-4" /> Accept
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
