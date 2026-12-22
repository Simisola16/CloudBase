'use client';

import React, { useEffect, useRef, useState } from 'react';
import { AlertCircle, Check, CreditCard, Lock, Mail, RefreshCw, ShieldCheck, X } from 'lucide-react';
import { Badge, Button, CloudbaseLogo } from '@cloudbase/ui';
import { formatUsd } from '@cloudbase/shared';
import { apiRequest } from '../lib/api-client';

export type PayPalSdkIntent = 'capture' | 'authorize' | 'subscription';

declare global {
  interface Window {
    paypal?: any;
    __cbPayPalCardFieldsIneligible?: Record<string, boolean>;
    __cbPayPalScriptCache?: {
      clientId: string;
      intent: PayPalSdkIntent;
      promise: Promise<any>;
      loaded: boolean;
    };
  }
}

export interface CheckoutPlanSelection {
  code: string;
  name: string;
  interval: 'DAILY' | 'WEEKLY' | 'MONTHLY' | 'ANNUAL';
  amountCents: number;
  monthlyPriceCents?: number | null;
  annualDiscountPercent?: number;
  description?: string | null;
  features?: string[];
  autoRenewRecommended?: boolean;
}

export interface DefaultCardSummary {
  id: string;
  brand: string;
  last4: string;
  expiryMonth?: number | null;
  expiryYear?: number | null;
  cardholderName?: string | null;
  autoChargeReady: boolean;
}

interface PayPalCardCheckoutModalProps {
  open: boolean;
  onClose: () => void;
  clientId: string;
  mode: 'sandbox' | 'live';
  plan: CheckoutPlanSelection | null;
  customerEmail?: string | null;
  organizationName?: string | null;
  defaultPaymentMethod?: DefaultCardSummary | null;
  onSuccess: (result: {
    orderId: string;
    captureId: string;
    amountCents: number;
    cardBrand?: string | null;
    cardLastDigits?: string | null;
    autoRenew?: boolean;
  }) => void;
}

function addPreconnect(href: string) {
  if (typeof document === 'undefined') return;
  if (document.querySelector(`link[rel="preconnect"][href="${href}"]`)) return;
  const link = document.createElement('link');
  link.rel = 'preconnect';
  link.href = href;
  link.crossOrigin = 'anonymous';
  document.head.appendChild(link);
}

/**
 * Preloads ONLY the encrypted payment SDK script in the background on /dashboard/billing mount.
 * Does NOT instantiate CardFields until the checkout modal opens (prevents duplicate bridge instances).
 */
export function preloadPayPalCheckout(
  clientId: string,
  mode: 'sandbox' | 'live' = 'sandbox',
  intent: PayPalSdkIntent = 'capture',
): Promise<any> {
  if (typeof window === 'undefined') return Promise.reject(new Error('Browser required'));

  addPreconnect('https://www.paypal.com');
  addPreconnect(mode === 'live' ? 'https://api-m.paypal.com' : 'https://www.sandbox.paypal.com');

  const cached = window.__cbPayPalScriptCache;
  if (cached && cached.clientId === clientId && cached.intent === intent) {
    return cached.promise;
  }

  const existingScript = document.getElementById('cloudbase-paypal-sdk');
  if (existingScript) existingScript.remove();
  window.paypal = undefined;

  const isSub = intent === 'subscription';
  const query = isSub
    ? `client-id=${encodeURIComponent(clientId)}&components=buttons&currency=USD&intent=subscription&vault=true&enable-funding=card`
    : `client-id=${encodeURIComponent(clientId)}&components=card-fields,buttons&currency=USD&intent=${intent}&enable-funding=card`;

  const promise = new Promise<any>((resolve, reject) => {
    const script = document.createElement('script');
    script.id = 'cloudbase-paypal-sdk';
    script.src = `https://www.paypal.com/sdk/js?${query}`;
    script.async = true;
    script.onload = () => {
      if (window.paypal) {
        if (window.__cbPayPalScriptCache?.clientId === clientId && window.__cbPayPalScriptCache?.intent === intent) {
          window.__cbPayPalScriptCache.loaded = true;
        }
        resolve(window.paypal);
      } else {
        window.__cbPayPalScriptCache = undefined;
        reject(new Error('Secure payment fields failed to initialize.'));
      }
    };
    script.onerror = () => {
      window.__cbPayPalScriptCache = undefined;
      reject(new Error('Unable to load encrypted payment fields. Check your connection or ad-blocker.'));
    };
    document.head.appendChild(script);
  });

  window.__cbPayPalScriptCache = { clientId, intent, promise, loaded: false };
  return promise;
}

function CardNetworkBadges() {
  return (
    <div className="flex items-center gap-1.5" aria-label="Supported card networks">
      <span className="inline-flex h-5 items-center rounded border border-slate-200 bg-slate-50 px-1.5 font-sans text-[9px] font-extrabold tracking-tight text-[#1A1F71]">
        VISA
      </span>
      <span className="inline-flex h-5 items-center gap-0.5 rounded border border-slate-200 bg-slate-50 px-1.5" title="Mastercard">
        <span className="h-2.5 w-2.5 rounded-full bg-[#EB001B]" />
        <span className="-ml-1.5 h-2.5 w-2.5 rounded-full bg-[#F79E1B]/90" />
      </span>
      <span className="inline-flex h-5 items-center rounded border border-slate-200 bg-[#016FD0] px-1.5 font-sans text-[8px] font-bold tracking-wider text-white">
        AMEX
      </span>
      <span className="inline-flex h-5 items-center rounded border border-slate-200 bg-slate-50 px-1.5 font-sans text-[8px] font-bold tracking-tight text-slate-700">
        DISC
      </span>
    </div>
  );
}

export function PayPalCardCheckoutModal({
  open,
  onClose,
  clientId,
  mode,
  plan,
  customerEmail,
  organizationName,
  defaultPaymentMethod,
  onSuccess,
}: PayPalCardCheckoutModalProps) {
  const [sdkReady, setSdkReady] = useState(
    Boolean(
      typeof window !== 'undefined' &&
        window.__cbPayPalScriptCache?.clientId === clientId &&
        window.__cbPayPalScriptCache?.intent === 'capture' &&
        window.__cbPayPalScriptCache.loaded &&
        window.paypal,
    ),
  );
  const [useSavedCard, setUseSavedCard] = useState(Boolean(defaultPaymentMethod?.autoChargeReady));
  const [useFallbackCardBtn, setUseFallbackCardBtn] = useState(false);
  const [fieldsMounted, setFieldsMounted] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitPhase, setSubmitPhase] = useState<string>('');
  const [error, setError] = useState<string | null>(null);

  const nameRef = useRef<HTMLDivElement>(null);
  const numberRef = useRef<HTMLDivElement>(null);
  const expiryRef = useRef<HTMLDivElement>(null);
  const cvvRef = useRef<HTMLDivElement>(null);
  const inlineCardFallbackRef = useRef<HTMLDivElement>(null);
  const cardFieldsInstanceRef = useRef<any>(null);
  const onSuccessRef = useRef(onSuccess);
  onSuccessRef.current = onSuccess;
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    if (!open || !plan) return;
    setUseSavedCard(Boolean(defaultPaymentMethod?.autoChargeReady));
  }, [open, plan?.code, plan?.interval, defaultPaymentMethod?.autoChargeReady]);

  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !submitting) onCloseRef.current();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, submitting]);

  // Reset modal state on open / plan change
  useEffect(() => {
    if (!open || !plan || !clientId) return;
    setError(null);
    setSubmitting(false);
    setSubmitPhase('');
    setFieldsMounted(false);
    setUseFallbackCardBtn(Boolean(window.__cbPayPalCardFieldsIneligible?.[clientId]));
  }, [open, plan?.code, plan?.interval, clientId]);

  // Effect 1: Ensure preloaded SDK script is ready for the active intent (capture vs subscription)
  useEffect(() => {
    if (!open || !plan || !clientId) return;
    let cancelled = false;
    const targetIntent: PayPalSdkIntent =
      useFallbackCardBtn || window.__cbPayPalCardFieldsIneligible?.[clientId] ? 'subscription' : 'capture';

    if (
      window.__cbPayPalScriptCache?.clientId === clientId &&
      window.__cbPayPalScriptCache?.intent === targetIntent &&
      window.__cbPayPalScriptCache.loaded &&
      window.paypal
    ) {
      setSdkReady(true);
      return;
    }

    setSdkReady(false);
    preloadPayPalCheckout(clientId, mode, targetIntent)
      .then(() => {
        if (!cancelled) setSdkReady(true);
      })
      .catch((err) => {
        if (!cancelled) {
          setFieldsMounted(true);
          setError((err as Error).message);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [open, plan?.code, plan?.interval, clientId, mode, useFallbackCardBtn]);

  // Effect 2: Mount CardFields OR native Recurring Card Subscription button cleanly after container commits
  useEffect(() => {
    if (!open || !plan || !sdkReady || !window.paypal || useSavedCard) return;
    let cancelled = false;
    const paypal = window.paypal;
    const mountedComponents: Array<{ close?: () => Promise<void> | void }> = [];
    cardFieldsInstanceRef.current = null;
    setFieldsMounted(false);

    const createServerOrder = async (): Promise<string> => {
      setError(null);
      setSubmitPhase('Securing payment session…');
      const res = await apiRequest<{ orderId: string }>('/billing/paypal/orders', {
        method: 'POST',
        body: { planCode: plan.code, interval: plan.interval },
      });
      setSubmitPhase('Authorizing card…');
      return res.orderId;
    };

    const captureServerOrder = async (orderId: string) => {
      setSubmitting(true);
      setSubmitPhase('Confirming & issuing PDF invoice…');
      setError(null);
      try {
        const result = await apiRequest<{
          verified: boolean;
          orderId: string;
          captureId: string;
          amountCents: number;
          cardBrand?: string | null;
          cardLastDigits?: string | null;
        }>(`/billing/paypal/orders/${encodeURIComponent(orderId)}/capture`, {
          method: 'POST',
        });
        if (!cancelled) {
          onSuccessRef.current(result);
        }
      } catch (err) {
        if (!cancelled) {
          setError((err as Error).message || 'Payment capture failed. Please check your card details and try again.');
        }
      } finally {
        if (!cancelled) {
          setSubmitting(false);
          setSubmitPhase('');
        }
      }
    };

    // Style PayPal's own native inputs directly — zero outer clipping, 100% full-box clickability
    const fieldStyle = {
      input: {
        'font-size': '14px',
        'font-family': 'Inter, -apple-system, BlinkMacSystemFont, sans-serif',
        'font-weight': '500',
        color: '#0F172A',
        background: '#FFFFFF',
        border: '1px solid #CBD5E1',
        'border-radius': '8px',
        padding: '12px 14px',
        'box-shadow': '0 1px 2px rgba(15, 23, 42, 0.04)',
      },
      'input:focus': {
        border: '1px solid #3978F6',
        'box-shadow': '0 0 0 3px rgba(57, 120, 246, 0.16)',
        outline: 'none',
      },
      '.invalid': {
        border: '1px solid #DC2626',
        color: '#DC2626',
      },
      '::placeholder': {
        color: '#94A3B8',
        'font-weight': '400',
      },
    };

    const revealSafetyTimer = window.setTimeout(() => {
      if (!cancelled) setFieldsMounted(true);
    }, 3000);

    if (!useFallbackCardBtn) {
      const cardFields =
        typeof paypal.CardFields === 'function'
          ? paypal.CardFields({
              style: fieldStyle,
              createOrder: createServerOrder,
              onApprove: async (data: { orderID: string }) => {
                await captureServerOrder(data.orderID);
              },
              onError: (err: any) => {
                if (!cancelled) {
                  setSubmitting(false);
                  setSubmitPhase('');
                  setError(err?.message || 'Card validation failed. Please check your card details.');
                }
              },
            })
          : null;

      const isEligible = Boolean(cardFields && typeof cardFields.isEligible === 'function' && cardFields.isEligible());

      if (isEligible && cardFields) {
        cardFieldsInstanceRef.current = cardFields;

        const mountField = (container: HTMLDivElement | null, field: any): Promise<void> => {
          if (!container || !field) return Promise.resolve();
          container.innerHTML = '';
          mountedComponents.push(field);
          return Promise.resolve(field.render(container)).then(() => undefined);
        };

        Promise.all([
          mountField(nameRef.current, cardFields.NameField({ placeholder: 'Full name on card' })),
          mountField(numberRef.current, cardFields.NumberField({ placeholder: '1234 5678 9012 3456' })),
          mountField(expiryRef.current, cardFields.ExpiryField({ placeholder: 'MM / YY' })),
          mountField(cvvRef.current, cardFields.CVVField({ placeholder: 'CVV' })),
        ])
          .then(() => {
            window.clearTimeout(revealSafetyTimer);
            if (!cancelled) setFieldsMounted(true);
          })
          .catch((err) => {
            window.clearTimeout(revealSafetyTimer);
            if (!cancelled) {
              setFieldsMounted(true);
              setError(`Could not load card fields: ${(err as Error)?.message || 'Secure field render error'}`);
            }
          });
      } else {
        // Live account without ACDC (branded: true): flip to useFallbackCardBtn so Effect 1
        // loads intent=subscription&vault=true and inlineCardFallbackRef commits before mounting Buttons
        window.__cbPayPalCardFieldsIneligible = { ...(window.__cbPayPalCardFieldsIneligible ?? {}), [clientId]: true };
        window.clearTimeout(revealSafetyTimer);
        setSdkReady(false);
        setUseFallbackCardBtn(true);
      }
    } else if (
      window.__cbPayPalScriptCache?.intent === 'subscription' &&
      typeof paypal.Buttons === 'function' &&
      inlineCardFallbackRef.current
    ) {
      // Both SDK (intent=subscription&vault=true) AND inlineCardFallbackRef DOM container are guaranteed ready
      inlineCardFallbackRef.current.innerHTML = '';

      const createRecurringSub = async (_data: unknown, actions: any) => {
        setError(null);
        setSubmitPhase('Preparing automatic recurring billing plan…');
        const session = await apiRequest<{ paypalPlanId: string; customId: string }>('/billing/paypal/subscriptions', {
          method: 'POST',
          body: { planCode: plan.code, interval: plan.interval, forEmbeddedButtons: true },
        });
        return actions.subscription.create({
          plan_id: session.paypalPlanId,
          custom_id: session.customId,
        });
      };

      const onApproveRecurringSub = async (data: { subscriptionID?: string }) => {
        if (!data.subscriptionID) return;
        setSubmitting(true);
        setSubmitPhase('Activating automatic debit & issuing PDF invoice…');
        setError(null);
        try {
          const verified = await apiRequest<{
            subscriptionId: string;
            amountCents: number;
            autoRenew?: boolean;
          }>('/billing/paypal/verify', {
            method: 'POST',
            body: { subscriptionId: data.subscriptionID },
          });
          if (!cancelled) {
            onSuccessRef.current({
              orderId: verified.subscriptionId,
              captureId: verified.subscriptionId,
              amountCents: verified.amountCents,
              autoRenew: true,
            });
          }
        } catch (err) {
          if (!cancelled) {
            setError((err as Error).message || 'Could not confirm automatic subscription.');
          }
        } finally {
          if (!cancelled) {
            setSubmitting(false);
            setSubmitPhase('');
          }
        }
      };

      const opts = {
        style: { layout: 'vertical', color: 'black', shape: 'rect', height: 46, label: 'subscribe' },
        createSubscription: createRecurringSub,
        onApprove: onApproveRecurringSub,
        onCancel: () => {
          if (!cancelled) {
            setSubmitting(false);
            setSubmitPhase('');
          }
        },
        onError: (err: any) => {
          if (!cancelled) {
            setSubmitting(false);
            setSubmitPhase('');
            setError(err?.message || 'Unable to initialize automatic card billing.');
          }
        },
      };

      const cardSubBtn = paypal.Buttons({ ...opts, fundingSource: paypal.FUNDING?.CARD });
      const targetBtn = cardSubBtn.isEligible() ? cardSubBtn : paypal.Buttons(opts);
      if (targetBtn.isEligible()) {
        mountedComponents.push(targetBtn);
        Promise.resolve(targetBtn.render(inlineCardFallbackRef.current))
          .then(() => {
            window.clearTimeout(revealSafetyTimer);
            if (!cancelled) setFieldsMounted(true);
          })
          .catch(() => {
            window.clearTimeout(revealSafetyTimer);
            if (!cancelled) setFieldsMounted(true);
          });
      } else {
        window.clearTimeout(revealSafetyTimer);
        setFieldsMounted(true);
      }
    } else if (useFallbackCardBtn && window.__cbPayPalScriptCache?.intent !== 'subscription') {
      // Waiting for Effect 1 to finish loading intent=subscription&vault=true
      window.clearTimeout(revealSafetyTimer);
    } else {
      window.clearTimeout(revealSafetyTimer);
      setFieldsMounted(true);
    }

    return () => {
      cancelled = true;
      window.clearTimeout(revealSafetyTimer);
      cardFieldsInstanceRef.current = null;
      for (const comp of mountedComponents) {
        try {
          if (typeof comp?.close === 'function') {
            Promise.resolve(comp.close()).catch(() => {});
          }
        } catch {
          // Ignore teardown errors
        }
      }
      if (nameRef.current) nameRef.current.innerHTML = '';
      if (numberRef.current) numberRef.current.innerHTML = '';
      if (expiryRef.current) expiryRef.current.innerHTML = '';
      if (cvvRef.current) cvvRef.current.innerHTML = '';
      if (inlineCardFallbackRef.current) inlineCardFallbackRef.current.innerHTML = '';
    };
  }, [open, sdkReady, useSavedCard, useFallbackCardBtn, clientId, mode, plan?.code, plan?.interval]);

  const handleSavedCardAutoPay = async () => {
    if (!plan || submitting || !defaultPaymentMethod?.autoChargeReady) return;
    setSubmitting(true);
    setSubmitPhase('Charging saved card & starting automatic billing…');
    setError(null);
    try {
      const res = await apiRequest<{
        orderId: string;
        captureId: string;
        amountCents: number;
        cardBrand?: string | null;
        cardLastDigits?: string | null;
        autoRenew?: boolean;
      }>('/billing/charge-saved-card', {
        method: 'POST',
        body: { planCode: plan.code, interval: plan.interval, paymentMethodId: defaultPaymentMethod.id },
      });
      onSuccessRef.current(res);
    } catch (err) {
      setError((err as Error).message || 'Could not charge saved card.');
    } finally {
      setSubmitting(false);
      setSubmitPhase('');
    }
  };

  const handleCardSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!cardFieldsInstanceRef.current || submitting || !fieldsMounted) return;
    setSubmitting(true);
    setSubmitPhase('Validating card…');
    setError(null);
    try {
      await cardFieldsInstanceRef.current.submit();
    } catch (err) {
      setSubmitting(false);
      setSubmitPhase('');
      setError((err as Error).message || 'Please check your card number, expiration date, and security code.');
    }
  };

  if (!open || !plan) return null;

  const formattedAmount = formatUsd(plan.amountCents, { showCents: true });
  const intervalBadge =
    plan.interval === 'DAILY'
      ? 'Daily Auto-Pay'
      : plan.interval === 'WEEKLY'
        ? 'Weekly Auto-Pay'
        : plan.interval === 'ANNUAL'
          ? 'Annual'
          : 'Monthly';
  const intervalUnitText =
    plan.interval === 'DAILY'
      ? 'day'
      : plan.interval === 'WEEKLY'
        ? 'week'
        : plan.interval === 'ANNUAL'
          ? 'year'
          : 'month';
  const cycleDescription =
    plan.interval === 'DAILY'
      ? `Automatically charges ${formattedAmount} USD every 24 hours`
      : plan.interval === 'WEEKLY'
        ? `Automatically charges ${formattedAmount} USD every 7 days`
        : plan.interval === 'ANNUAL'
          ? `Automatically charges ${formattedAmount} USD annually`
          : `Automatically charges ${formattedAmount} USD monthly`;
  const showFieldShimmer = !useSavedCard && (!sdkReady || !fieldsMounted);
  const displayFeatures =
    plan.features && plan.features.length > 0
      ? plan.features.slice(0, 5)
      : [
          'Managed cloud database provisioning',
          'Automated backups & monitoring',
          'Instant PDF invoice & ledger receipt',
          'Cancel or switch plans anytime',
        ];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-3 sm:p-5 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label={`Subscribe to CloudBase ${plan.name}`}
      onMouseDown={(e) => {
        if (e.target === e.currentTarget && !submitting) onClose();
      }}
    >
      <div className="my-auto grid w-full max-w-3xl overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-2xl md:grid-cols-12 dark:border-[#24344B]">
        {/* ───────── LEFT PANEL: Executive CloudBase Order Summary ───────── */}
        <div className="relative flex flex-col justify-between bg-[#08111F] p-6 text-white md:col-span-5 sm:p-7">
          <div className="space-y-6">
            <div className="flex items-center justify-between">
              <CloudbaseLogo size="sm" />
              <span className="rounded-full border border-[#3978F6]/40 bg-[#3978F6]/15 px-2.5 py-0.5 font-mono text-[10px] font-semibold text-[#55A6FF]">
                USD
              </span>
            </div>

            <div className="space-y-2">
              <div className="flex items-center gap-2">
                <span className="text-xs font-medium text-[#A8B3C5]">Subscribe to</span>
                <Badge tone="blue">{intervalBadge}</Badge>
              </div>
              <h2 className="text-xl font-semibold tracking-tight text-white">
                CloudBase {plan.name}
              </h2>
              <div className="flex items-baseline gap-1.5 pt-1">
                <span className="text-3xl font-bold tracking-tight text-white">{formattedAmount}</span>
                <span className="text-xs text-[#A8B3C5]">/ {intervalUnitText}</span>
              </div>
              <p className="text-[11px] text-[#55A6FF]">{cycleDescription}</p>
              {plan.interval === 'ANNUAL' && plan.annualDiscountPercent ? (
                <p className="text-[11px] font-medium text-emerald-400">
                  Includes {plan.annualDiscountPercent}% annual savings
                </p>
              ) : null}
            </div>

            {/* Included Plan Highlights */}
            <div className="space-y-2.5 border-t border-[#1D2D44] pt-5">
              <div className="text-[10px] font-semibold uppercase tracking-wider text-[#6E819C]">
                Included in {plan.name}
              </div>
              <ul className="space-y-2 text-xs text-slate-200">
                {displayFeatures.map((feat) => (
                  <li key={feat} className="flex items-start gap-2">
                    <span className="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-[#3978F6]/20 text-[#55A6FF]">
                      <Check className="h-2.5 w-2.5" />
                    </span>
                    <span className="leading-snug text-slate-300">{feat}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          {/* Receipt Totals Breakdown */}
          <div className="mt-6 space-y-2 border-t border-[#1D2D44] pt-4 text-xs">
            <div className="flex justify-between text-[#A8B3C5]">
              <span>Subtotal</span>
              <span>{formattedAmount}</span>
            </div>
            <div className="flex justify-between text-[#A8B3C5]">
              <span>Tax</span>
              <span>$0.00</span>
            </div>
            <div className="flex items-center justify-between border-t border-[#1D2D44] pt-2.5 text-sm font-semibold text-white">
              <span>Total due today</span>
              <span>{formattedAmount} USD</span>
            </div>
            {organizationName && (
              <div className="pt-1 text-[10px] text-[#6E819C]">
                Workspace: <span className="text-[#A8B3C5]">{organizationName}</span>
              </div>
            )}
          </div>
        </div>

        {/* ───────── RIGHT PANEL: Crisp Bank-Grade Card Form Sheet ───────── */}
        <div className="relative flex flex-col justify-between bg-white p-6 text-slate-900 md:col-span-7 sm:p-7">
          <div>
            {/* Top Bar */}
            <div className="mb-5 flex items-start justify-between gap-3">
              <div>
                <h3 className="text-base font-semibold text-slate-900">Payment details</h3>
                <p className="mt-0.5 text-xs text-slate-500">
                  Complete your order with any debit or credit card.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  if (!submitting) onClose();
                }}
                aria-label="Close checkout"
                className="rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {error && (
              <div className="mb-4 flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-700">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            {/* Email receipt preview */}
            {customerEmail && (
              <div className="mb-3 flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50/80 px-3 py-2 text-xs">
                <span className="flex items-center gap-1.5 text-slate-500">
                  <Mail className="h-3.5 w-3.5 text-[#3978F6]" />
                  Invoice &amp; PDF receipt
                </span>
                <span className="max-w-[200px] truncate font-medium text-slate-800">{customerEmail}</span>
              </div>
            )}

            {/* Saved Card 1-Click Auto-Debit Switcher (only shown if org already has a vaulted card) */}
            {defaultPaymentMethod?.autoChargeReady && (
              <div className="mb-3 grid grid-cols-2 gap-1.5 rounded-lg border border-slate-200 bg-slate-100 p-1 text-xs">
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => {
                    setError(null);
                    setUseSavedCard(true);
                  }}
                  className={`flex items-center justify-center gap-1.5 rounded-md px-3 py-1.5 font-semibold transition-colors ${
                    useSavedCard ? 'bg-white text-[#08111F] shadow-sm' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <RefreshCw className="h-3.5 w-3.5 text-[#3978F6]" />
                  <span>Saved Card (•••• {defaultPaymentMethod.last4})</span>
                </button>
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => {
                    setError(null);
                    setUseSavedCard(false);
                  }}
                  className={`flex items-center justify-center gap-1.5 rounded-md px-3 py-1.5 font-semibold transition-colors ${
                    !useSavedCard ? 'bg-white text-[#08111F] shadow-sm' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <CreditCard className="h-3.5 w-3.5 text-[#3978F6]" />
                  <span>Use New Card</span>
                </button>
              </div>
            )}

            {/* OPTION A: Instant 1-Click Charge with Saved Auto-Debit Card */}
            {useSavedCard && defaultPaymentMethod?.autoChargeReady && (
              <div className="space-y-4">
                <div className="flex items-center justify-between rounded-xl border-2 border-[#3978F6] bg-blue-50/50 p-3.5 text-xs">
                  <div className="flex items-center gap-3">
                    <span className="inline-flex h-7 items-center rounded border border-slate-200 bg-white px-2 font-bold text-[#1A1F71]">
                      {defaultPaymentMethod.brand}
                    </span>
                    <div>
                      <div className="font-mono font-semibold text-slate-900">
                        •••• •••• •••• {defaultPaymentMethod.last4}
                      </div>
                      <div className="text-[11px] text-slate-500">
                        Default card · Automatic recurring debit enabled
                      </div>
                    </div>
                  </div>
                  <Badge tone="green">Auto-Debit Ready</Badge>
                </div>

                <div className="rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-[11px] text-slate-600">
                  Debits <strong>{formattedAmount} USD</strong> now and automatically renews every{' '}
                  <strong>{intervalUnitText}</strong> with zero action required. Pause or cancel anytime in Payment Settings.
                </div>

                <Button
                  type="button"
                  className="h-11 w-full rounded-lg bg-[#3978F6] text-sm font-semibold text-white shadow-sm hover:bg-[#2A66DE]"
                  loading={submitting}
                  onClick={handleSavedCardAutoPay}
                >
                  <Lock className="h-3.5 w-3.5" />
                  {submitting
                    ? submitPhase || 'Processing automatic debit…'
                    : `Pay ${formattedAmount} USD & Start Auto-Debit`}
                </Button>
              </div>
            )}

            {/* OPTION B: Pure On-Page 4-Field Card Form (charges today + vaults card for automatic recurring debit) */}
            {!useSavedCard && !useFallbackCardBtn && (
              <form onSubmit={handleCardSubmit} className="space-y-3">

                {/* Cardholder Name */}
                <div>
                  <div className="mb-0.5 text-xs font-medium text-slate-700">Name on card</div>
                  <div className="relative min-h-[54px]">
                    {showFieldShimmer && (
                      <div className="pointer-events-none absolute inset-x-0 top-1.5 z-10 flex h-11 items-center rounded-lg border border-slate-200 bg-slate-50 px-3">
                        <div className="h-3 w-36 animate-pulse rounded bg-slate-200" />
                      </div>
                    )}
                    <div ref={nameRef} className="cb-card-field w-full" />
                  </div>
                </div>

                {/* Card Number */}
                <div>
                  <div className="mb-0.5 flex items-center justify-between">
                    <span className="text-xs font-medium text-slate-700">Card number</span>
                    <CardNetworkBadges />
                  </div>
                  <div className="relative min-h-[54px]">
                    {showFieldShimmer && (
                      <div className="pointer-events-none absolute inset-x-0 top-1.5 z-10 flex h-11 items-center rounded-lg border border-slate-200 bg-slate-50 px-3">
                        <div className="h-3 w-48 animate-pulse rounded bg-slate-200" />
                      </div>
                    )}
                    <div ref={numberRef} className="cb-card-field w-full" />
                  </div>
                </div>

                {/* Expiry & CVV side-by-side */}
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <div className="mb-0.5 text-xs font-medium text-slate-700">Expiration date</div>
                    <div className="relative min-h-[54px]">
                      {showFieldShimmer && (
                        <div className="pointer-events-none absolute inset-x-0 top-1.5 z-10 flex h-11 items-center rounded-lg border border-slate-200 bg-slate-50 px-3">
                          <div className="h-3 w-16 animate-pulse rounded bg-slate-200" />
                        </div>
                      )}
                      <div ref={expiryRef} className="cb-card-field w-full" />
                    </div>
                  </div>
                  <div>
                    <div className="mb-0.5 text-xs font-medium text-slate-700">Security code (CVV)</div>
                    <div className="relative min-h-[54px]">
                      {showFieldShimmer && (
                        <div className="pointer-events-none absolute inset-x-0 top-1.5 z-10 flex h-11 items-center rounded-lg border border-slate-200 bg-slate-50 px-3">
                          <div className="h-3 w-12 animate-pulse rounded bg-slate-200" />
                        </div>
                      )}
                      <div ref={cvvRef} className="cb-card-field w-full" />
                    </div>
                  </div>
                </div>

                {/* Recurring Auto-Debit Consent Disclosure + Primary Pay Button */}
                <div className="pt-1 space-y-2.5">
                  <p className="text-[11px] leading-relaxed text-slate-500">
                    By subscribing, your card is securely saved and automatically debited{' '}
                    <strong className="text-slate-700">{formattedAmount} USD</strong> every{' '}
                    <strong className="text-slate-700">{intervalUnitText}</strong> without needing you to re-enter payment details. Pause or cancel anytime in Payment Settings.
                  </p>
                  <Button
                    type="submit"
                    className="h-11 w-full rounded-lg bg-[#3978F6] text-sm font-semibold text-white shadow-sm hover:bg-[#2A66DE]"
                    loading={submitting}
                    disabled={showFieldShimmer}
                  >
                    <Lock className="h-3.5 w-3.5" />
                    {submitting
                      ? submitPhase || 'Processing automatic debit…'
                      : showFieldShimmer
                        ? 'Preparing secure card form…'
                        : `Pay ${formattedAmount} USD & Start Auto-Debit`}
                  </Button>
                </div>
              </form>
            )}

            {/* Inline Automatic Recurring Card Button (when unbranded CardFields is not active on merchant account) */}
            {!useSavedCard && useFallbackCardBtn && (
              <div className="space-y-3.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-800">Debit or Credit Card · Automatic Debit</span>
                  <CardNetworkBadges />
                </div>
                <p className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5 text-[11px] leading-relaxed text-slate-600">
                  Debits <strong className="text-slate-900">{formattedAmount} USD</strong> today and automatically renews every{' '}
                  <strong className="text-slate-900">{intervalUnitText}</strong> without needing you to pay manually again. Cancel anytime in Billing.
                </p>
                {showFieldShimmer && (
                  <div className="flex h-12 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-xs text-slate-500">
                    Loading encrypted card form…
                  </div>
                )}
                <div ref={inlineCardFallbackRef} className="min-h-[48px]" />
              </div>
            )}
          </div>

          {/* Footer Security Trust Strip */}
          <div className="mt-5 flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5 text-[11px] text-slate-500">
            <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-600" />
            <span>
              256-bit TLS encrypted &amp; PCI-DSS compliant. CloudBase never stores raw card numbers.
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
