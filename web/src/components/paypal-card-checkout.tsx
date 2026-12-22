'use client';

import React, { useEffect, useRef, useState } from 'react';
import { AlertCircle, Check, Lock, Mail, ShieldCheck, X } from 'lucide-react';
import { Badge, Button, CloudbaseLogo } from '@cloudbase/ui';
import { formatUsd } from '@cloudbase/shared';
import { apiRequest } from '../lib/api-client';

declare global {
  interface Window {
    paypal?: any;
    __cbPayPalSdkCache?: {
      clientId: string;
      promise: Promise<{ paypal: any; cardFieldsEligible: boolean }>;
      resolved?: { paypal: any; cardFieldsEligible: boolean };
    };
  }
}

export interface CheckoutPlanSelection {
  code: string;
  name: string;
  interval: 'MONTHLY' | 'ANNUAL';
  amountCents: number;
  monthlyPriceCents?: number | null;
  annualDiscountPercent?: number;
  description?: string | null;
  features?: string[];
}

interface PayPalCardCheckoutModalProps {
  open: boolean;
  onClose: () => void;
  clientId: string;
  mode: 'sandbox' | 'live';
  plan: CheckoutPlanSelection | null;
  customerEmail?: string | null;
  organizationName?: string | null;
  onSuccess: (result: {
    orderId: string;
    captureId: string;
    amountCents: number;
    cardBrand?: string | null;
    cardLastDigits?: string | null;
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
 * Preloads the encrypted card SDK in the background on /dashboard/billing mount
 * so opening the checkout sheet feels instant.
 */
export function preloadPayPalCheckout(
  clientId: string,
  mode: 'sandbox' | 'live' = 'sandbox',
): Promise<{ paypal: any; cardFieldsEligible: boolean }> {
  if (typeof window === 'undefined') return Promise.reject(new Error('Browser required'));

  addPreconnect('https://www.paypal.com');
  addPreconnect(mode === 'live' ? 'https://api-m.paypal.com' : 'https://www.sandbox.paypal.com');

  const cached = window.__cbPayPalSdkCache;
  if (cached && cached.clientId === clientId) {
    return cached.promise;
  }

  const existingScript = document.getElementById('cloudbase-paypal-sdk');
  if (existingScript) existingScript.remove();

  const promise = new Promise<{ paypal: any; cardFieldsEligible: boolean }>((resolve, reject) => {
    const finish = () => {
      const pp = window.paypal;
      if (!pp) {
        window.__cbPayPalSdkCache = undefined;
        reject(new Error('Secure payment fields failed to initialize.'));
        return;
      }
      let eligible = false;
      try {
        if (typeof pp.CardFields === 'function') {
          const probe = pp.CardFields({
            createOrder: async () => '',
            onApprove: async () => {},
          });
          eligible = Boolean(probe && typeof probe.isEligible === 'function' && probe.isEligible());
        }
      } catch {
        eligible = false;
      }
      const result = { paypal: pp, cardFieldsEligible: eligible };
      if (window.__cbPayPalSdkCache && window.__cbPayPalSdkCache.clientId === clientId) {
        window.__cbPayPalSdkCache.resolved = result;
      }
      resolve(result);
    };

    const script = document.createElement('script');
    script.id = 'cloudbase-paypal-sdk';
    script.src = `https://www.paypal.com/sdk/js?client-id=${encodeURIComponent(clientId)}&components=card-fields,buttons&currency=USD&intent=capture&enable-funding=card`;
    script.async = true;
    script.onload = finish;
    script.onerror = () => {
      window.__cbPayPalSdkCache = undefined;
      reject(new Error('Unable to load encrypted payment fields. Check your connection or ad-blocker.'));
    };
    document.head.appendChild(script);
  });

  window.__cbPayPalSdkCache = { clientId, promise };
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
  onSuccess,
}: PayPalCardCheckoutModalProps) {
  const initialResolved =
    typeof window !== 'undefined' && window.__cbPayPalSdkCache?.clientId === clientId
      ? window.__cbPayPalSdkCache.resolved
      : undefined;

  const [sdkReady, setSdkReady] = useState(Boolean(initialResolved));
  const [cardFieldsEligible, setCardFieldsEligible] = useState<boolean | null>(
    initialResolved ? initialResolved.cardFieldsEligible : null,
  );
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

  // Escape key closes modal when not submitting
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !submitting) onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, submitting, onClose]);

  // Effect 1: Resolve already-preloaded SDK immediately (or load if not yet cached)
  useEffect(() => {
    if (!open || !plan || !clientId) return;
    let cancelled = false;
    setError(null);
    setSubmitting(false);
    setSubmitPhase('');
    setFieldsMounted(false);

    const cached = window.__cbPayPalSdkCache;
    if (cached?.clientId === clientId && cached.resolved) {
      setCardFieldsEligible(cached.resolved.cardFieldsEligible);
      setSdkReady(true);
      return;
    }

    setSdkReady(false);
    setCardFieldsEligible(null);

    preloadPayPalCheckout(clientId, mode)
      .then((res) => {
        if (cancelled) return;
        setCardFieldsEligible(res.cardFieldsEligible);
        setSdkReady(true);
      })
      .catch((err) => {
        if (!cancelled) {
          setError((err as Error).message);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [open, plan?.code, plan?.interval, clientId, mode]);

  // Effect 2: Mount all 4 Card Fields in parallel onto the crisp white payment sheet
  useEffect(() => {
    if (!open || !plan || !sdkReady || cardFieldsEligible === null || !window.paypal) return;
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

    // Pure white crisp bank-grade input styling — 100% seamless with hosted iframes across all browsers
    const fieldStyle = {
      input: {
        'font-size': '14px',
        'font-family': 'Inter, -apple-system, BlinkMacSystemFont, sans-serif',
        'font-weight': '500',
        color: '#0F172A',
        background: '#FFFFFF',
        border: 'none',
        'border-radius': '0px',
        'box-shadow': 'none',
        padding: '0px 12px',
        margin: '0px',
        height: '44px',
      },
      'input:focus': {
        border: 'none',
        'box-shadow': 'none',
        outline: 'none',
      },
      '::placeholder': {
        color: '#94A3B8',
        'font-weight': '400',
      },
      '.invalid': {
        color: '#DC2626',
      },
    };

    const revealSafetyTimer = window.setTimeout(() => {
      if (!cancelled) setFieldsMounted(true);
    }, 3500);

    if (cardFieldsEligible && typeof paypal.CardFields === 'function') {
      const cardFields = paypal.CardFields({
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
      });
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
    } else if (typeof paypal.Buttons === 'function' && inlineCardFallbackRef.current) {
      inlineCardFallbackRef.current.innerHTML = '';
      const cardBtn = paypal.Buttons({
        fundingSource: paypal.FUNDING?.CARD,
        style: { layout: 'vertical', color: 'black', shape: 'rect', height: 44 },
        createOrder: createServerOrder,
        onApprove: async (data: { orderID: string }) => {
          await captureServerOrder(data.orderID);
        },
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
            setError(err?.message || 'Unable to process card payment.');
          }
        },
      });
      if (cardBtn.isEligible()) {
        mountedComponents.push(cardBtn);
        Promise.resolve(cardBtn.render(inlineCardFallbackRef.current))
          .then(() => {
            window.clearTimeout(revealSafetyTimer);
            if (!cancelled) setFieldsMounted(true);
          })
          .catch((err) => {
            window.clearTimeout(revealSafetyTimer);
            if (!cancelled) {
              setFieldsMounted(true);
              setError(`Could not load card checkout: ${(err as Error)?.message || 'Render error'}`);
            }
          });
      } else {
        window.clearTimeout(revealSafetyTimer);
        setFieldsMounted(true);
      }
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
          // Ignore teardown errors on closed iframes
        }
      }
      if (nameRef.current) nameRef.current.innerHTML = '';
      if (numberRef.current) numberRef.current.innerHTML = '';
      if (expiryRef.current) expiryRef.current.innerHTML = '';
      if (cvvRef.current) cvvRef.current.innerHTML = '';
      if (inlineCardFallbackRef.current) inlineCardFallbackRef.current.innerHTML = '';
    };
  }, [open, sdkReady, cardFieldsEligible, plan?.code, plan?.interval]);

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
  const showFieldShimmer = !sdkReady || !fieldsMounted;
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
                <Badge tone="blue">{plan.interval === 'ANNUAL' ? 'Annual' : 'Monthly'}</Badge>
              </div>
              <h2 className="text-xl font-semibold tracking-tight text-white">
                CloudBase {plan.name}
              </h2>
              <div className="flex items-baseline gap-1.5 pt-1">
                <span className="text-3xl font-bold tracking-tight text-white">{formattedAmount}</span>
                <span className="text-xs text-[#A8B3C5]">
                  / {plan.interval === 'ANNUAL' ? 'year' : 'month'}
                </span>
              </div>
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

            {/* Embedded Stripe-Style Grouped Card Form */}
            {cardFieldsEligible !== false && (
              <form onSubmit={handleCardSubmit} className="space-y-4">
                {/* Email receipt preview */}
                {customerEmail && (
                  <div className="flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50/80 px-3 py-2 text-xs">
                    <span className="flex items-center gap-1.5 text-slate-500">
                      <Mail className="h-3.5 w-3.5 text-[#3978F6]" />
                      Invoice &amp; PDF receipt
                    </span>
                    <span className="truncate font-medium text-slate-800 max-w-[200px]">{customerEmail}</span>
                  </div>
                )}

                {/* Cardholder Name */}
                <div>
                  <div className="mb-1.5 text-xs font-medium text-slate-700">Name on card</div>
                  <div className="relative h-[46px] overflow-hidden rounded-lg border border-slate-300 bg-white shadow-sm transition-colors focus-within:border-[#3978F6] focus-within:ring-2 focus-within:ring-[#3978F6]/20">
                    {showFieldShimmer && (
                      <div className="pointer-events-none absolute inset-0 z-10 flex items-center bg-white px-3">
                        <div className="h-3 w-36 animate-pulse rounded bg-slate-200" />
                      </div>
                    )}
                    <div
                      ref={nameRef}
                      className={`cb-card-field h-full w-full transition-opacity duration-150 ${showFieldShimmer ? 'opacity-0' : 'opacity-100'}`}
                    />
                  </div>
                </div>

                {/* Grouped Card Number + Expiry + CVV Block (Stripe signature layout) */}
                <div>
                  <div className="mb-1.5 flex items-center justify-between">
                    <span className="text-xs font-medium text-slate-700">Card information</span>
                    <CardNetworkBadges />
                  </div>
                  <div className="overflow-hidden rounded-lg border border-slate-300 bg-white shadow-sm transition-colors focus-within:border-[#3978F6] focus-within:ring-2 focus-within:ring-[#3978F6]/20">
                    {/* Row 1: Card Number */}
                    <div className="relative h-[46px] border-b border-slate-200">
                      {showFieldShimmer && (
                        <div className="pointer-events-none absolute inset-0 z-10 flex items-center bg-white px-3">
                          <div className="h-3 w-48 animate-pulse rounded bg-slate-200" />
                        </div>
                      )}
                      <div
                        ref={numberRef}
                        className={`cb-card-field h-full w-full transition-opacity duration-150 ${showFieldShimmer ? 'opacity-0' : 'opacity-100'}`}
                      />
                    </div>
                    {/* Row 2: Expiry | CVV */}
                    <div className="grid grid-cols-2 divide-x divide-slate-200">
                      <div className="relative h-[46px]">
                        {showFieldShimmer && (
                          <div className="pointer-events-none absolute inset-0 z-10 flex items-center bg-white px-3">
                            <div className="h-3 w-16 animate-pulse rounded bg-slate-200" />
                          </div>
                        )}
                        <div
                          ref={expiryRef}
                          className={`cb-card-field h-full w-full transition-opacity duration-150 ${showFieldShimmer ? 'opacity-0' : 'opacity-100'}`}
                        />
                      </div>
                      <div className="relative h-[46px]">
                        {showFieldShimmer && (
                          <div className="pointer-events-none absolute inset-0 z-10 flex items-center bg-white px-3">
                            <div className="h-3 w-12 animate-pulse rounded bg-slate-200" />
                          </div>
                        )}
                        <div
                          ref={cvvRef}
                          className={`cb-card-field h-full w-full transition-opacity duration-150 ${showFieldShimmer ? 'opacity-0' : 'opacity-100'}`}
                        />
                      </div>
                    </div>
                  </div>
                </div>

                {/* Primary Pay Button */}
                <div className="pt-1">
                  <Button
                    type="submit"
                    className="h-11 w-full rounded-lg bg-[#3978F6] text-sm font-semibold text-white shadow-sm hover:bg-[#2A66DE]"
                    loading={submitting}
                    disabled={showFieldShimmer}
                  >
                    <Lock className="h-3.5 w-3.5" />
                    {submitting
                      ? submitPhase || 'Processing payment…'
                      : showFieldShimmer
                        ? 'Preparing secure card form…'
                        : `Pay ${formattedAmount} USD`}
                  </Button>
                </div>
              </form>
            )}

            {/* Inline Card Drawer fallback when hosted card fields are unavailable */}
            {sdkReady && cardFieldsEligible === false && (
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-slate-700">Debit or Credit Card</span>
                  <CardNetworkBadges />
                </div>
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
