'use client';

import React, { useEffect, useRef, useState } from 'react';
import { AlertCircle, CreditCard, Lock, ShieldCheck } from 'lucide-react';
import { Badge, Button, Modal } from '@cloudbase/ui';
import { formatUsd } from '@cloudbase/shared';
import { apiRequest } from '../lib/api-client';
import { useTheme } from './providers';

declare global {
  interface Window {
    paypal?: any;
    __cbPayPalSdkPromise?: { clientId: string; promise: Promise<any> };
  }
}

export interface CheckoutPlanSelection {
  code: string;
  name: string;
  interval: 'MONTHLY' | 'ANNUAL';
  amountCents: number;
  description?: string | null;
}

interface PayPalCardCheckoutModalProps {
  open: boolean;
  onClose: () => void;
  clientId: string;
  mode: 'sandbox' | 'live';
  plan: CheckoutPlanSelection | null;
  onSuccess: (result: {
    orderId: string;
    captureId: string;
    amountCents: number;
    cardBrand?: string | null;
    cardLastDigits?: string | null;
  }) => void;
}

function loadPayPalSdk(clientId: string): Promise<any> {
  if (typeof window === 'undefined') return Promise.reject(new Error('Browser required'));
  if (window.paypal && window.__cbPayPalSdkPromise?.clientId === clientId) {
    return Promise.resolve(window.paypal);
  }
  if (window.__cbPayPalSdkPromise?.clientId === clientId) {
    return window.__cbPayPalSdkPromise.promise;
  }

  // Remove stale SDK script if client ID changed
  const existingScript = document.getElementById('cloudbase-paypal-sdk');
  if (existingScript) existingScript.remove();

  const promise = new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.id = 'cloudbase-paypal-sdk';
    script.src = `https://www.paypal.com/sdk/js?client-id=${encodeURIComponent(clientId)}&components=buttons,card-fields&currency=USD&intent=capture&enable-funding=card`;
    script.async = true;
    script.onload = () => {
      if (window.paypal) resolve(window.paypal);
      else reject(new Error('PayPal SDK loaded without initializing window.paypal.'));
    };
    script.onerror = () => {
      window.__cbPayPalSdkPromise = undefined;
      reject(new Error('Unable to load PayPal secure payment fields. Check your connection or ad-blocker.'));
    };
    document.head.appendChild(script);
  });

  window.__cbPayPalSdkPromise = { clientId, promise };
  return promise;
}

export function PayPalCardCheckoutModal({
  open,
  onClose,
  clientId,
  mode,
  plan,
  onSuccess,
}: PayPalCardCheckoutModalProps) {
  const { theme } = useTheme();
  const [sdkReady, setSdkReady] = useState(false);
  const [cardFieldsEligible, setCardFieldsEligible] = useState<boolean | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const nameRef = useRef<HTMLDivElement>(null);
  const numberRef = useRef<HTMLDivElement>(null);
  const expiryRef = useRef<HTMLDivElement>(null);
  const cvvRef = useRef<HTMLDivElement>(null);
  const inlineCardFallbackRef = useRef<HTMLDivElement>(null);
  const paypalButtonRef = useRef<HTMLDivElement>(null);
  const cardFieldsInstanceRef = useRef<any>(null);

  useEffect(() => {
    if (!open || !plan || !clientId) return;
    let cancelled = false;
    setError(null);
    setSdkReady(false);
    setCardFieldsEligible(null);
    setSubmitting(false);
    cardFieldsInstanceRef.current = null;

    const createServerOrder = async (): Promise<string> => {
      setError(null);
      const res = await apiRequest<{ orderId: string }>('/billing/paypal/orders', {
        method: 'POST',
        body: { planCode: plan.code, interval: plan.interval },
      });
      return res.orderId;
    };

    const captureServerOrder = async (orderId: string) => {
      setSubmitting(true);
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
          onSuccess(result);
        }
      } catch (err) {
        if (!cancelled) {
          setError((err as Error).message || 'Payment capture failed. Please check your card details and try again.');
        }
      } finally {
        if (!cancelled) setSubmitting(false);
      }
    };

    loadPayPalSdk(clientId)
      .then((paypal) => {
        if (cancelled) return;
        setSdkReady(true);

        const isDark = theme === 'dark';
        const fieldStyle = {
          input: {
            'font-size': '13px',
            'font-family': 'Inter, system-ui, sans-serif',
            color: isDark ? '#F8FAFC' : '#0F172A',
            padding: '10px 12px',
          },
          '::placeholder': {
            color: isDark ? '#64748B' : '#94A3B8',
          },
          '.invalid': {
            color: '#EF4444',
          },
        };

        // 1. Mount PayPal PCI-Compliant Advanced Card Fields directly on our website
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
                    setError(err?.message || 'Card validation failed. Please verify your card details.');
                  }
                },
              })
            : null;

        const eligible = Boolean(cardFields && typeof cardFields.isEligible === 'function' && cardFields.isEligible());
        setCardFieldsEligible(eligible);

        if (eligible && cardFields) {
          cardFieldsInstanceRef.current = cardFields;
          // Wait one animation frame so container refs are visible in DOM
          window.requestAnimationFrame(() => {
            if (cancelled) return;
            if (nameRef.current) {
              nameRef.current.innerHTML = '';
              cardFields.NameField({ placeholder: 'Full name on card' }).render(nameRef.current);
            }
            if (numberRef.current) {
              numberRef.current.innerHTML = '';
              cardFields.NumberField({ placeholder: '1234 5678 9012 3456' }).render(numberRef.current);
            }
            if (expiryRef.current) {
              expiryRef.current.innerHTML = '';
              cardFields.ExpiryField({ placeholder: 'MM / YY' }).render(expiryRef.current);
            }
            if (cvvRef.current) {
              cvvRef.current.innerHTML = '';
              cardFields.CVVField({ placeholder: 'CVV' }).render(cvvRef.current);
            }
          });
        } else if (typeof paypal.Buttons === 'function') {
          // Graceful inline Debit/Credit Card drawer fallback via PayPal Buttons when ACDC is not enabled on account
          window.requestAnimationFrame(() => {
            if (cancelled || !inlineCardFallbackRef.current) return;
            inlineCardFallbackRef.current.innerHTML = '';
            const cardBtn = paypal.Buttons({
              fundingSource: paypal.FUNDING?.CARD,
              style: { layout: 'vertical', color: 'black', shape: 'rect', height: 42 },
              createOrder: createServerOrder,
              onApprove: async (data: { orderID: string }) => {
                await captureServerOrder(data.orderID);
              },
              onCancel: () => {
                if (!cancelled) setSubmitting(false);
              },
              onError: (err: any) => {
                if (!cancelled) {
                  setSubmitting(false);
                  setError(err?.message || 'Unable to process card payment.');
                }
              },
            });
            if (cardBtn.isEligible()) {
              cardBtn.render(inlineCardFallbackRef.current);
            }
          });
        }

        // 2. Mount Express PayPal Smart Button directly below the embedded card form
        if (typeof paypal.Buttons === 'function') {
          window.requestAnimationFrame(() => {
            if (cancelled || !paypalButtonRef.current) return;
            paypalButtonRef.current.innerHTML = '';
            const ppBtn = paypal.Buttons({
              fundingSource: paypal.FUNDING?.PAYPAL,
              style: { layout: 'vertical', color: 'blue', shape: 'rect', height: 40, label: 'pay' },
              createOrder: createServerOrder,
              onApprove: async (data: { orderID: string }) => {
                await captureServerOrder(data.orderID);
              },
              onCancel: () => {
                if (!cancelled) setSubmitting(false);
              },
              onError: (err: any) => {
                if (!cancelled) {
                  setSubmitting(false);
                  setError(err?.message || 'PayPal checkout encountered an error.');
                }
              },
            });
            if (ppBtn.isEligible()) {
              ppBtn.render(paypalButtonRef.current);
            }
          });
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError((err as Error).message);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [open, plan?.code, plan?.interval, clientId, theme]);

  const handleCardSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!cardFieldsInstanceRef.current || submitting) return;
    setSubmitting(true);
    setError(null);
    try {
      await cardFieldsInstanceRef.current.submit();
    } catch (err) {
      setSubmitting(false);
      setError((err as Error).message || 'Please check your card number, expiration date, and security code.');
    }
  };

  if (!plan) return null;

  const formattedAmount = formatUsd(plan.amountCents, { showCents: true });

  return (
    <Modal
      open={open}
      onClose={() => {
        if (!submitting) onClose();
      }}
      title={`Subscribe to CloudBase ${plan.name}`}
      description="Pay securely with your credit or debit card directly on CloudBase — powered by PayPal PCI-compliant hosted fields."
      maxWidthClassName="max-w-lg"
    >
      <div className="space-y-5">
        {/* Plan Summary Banner */}
        <div className="flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50 p-3.5 dark:border-[#24344B] dark:bg-[#08111F]">
          <div className="space-y-0.5">
            <div className="flex items-center gap-2">
              <span className="text-sm font-semibold text-slate-900 dark:text-white">
                CloudBase {plan.name}
              </span>
              <Badge tone="blue">{plan.interval === 'ANNUAL' ? 'Annual' : 'Monthly'}</Badge>
              {mode === 'sandbox' && <Badge tone="amber">Sandbox</Badge>}
            </div>
            <p className="text-[11px] text-slate-500 dark:text-[#A8B3C5]">
              Billed in USD · Instant activation after server verification
            </p>
          </div>
          <div className="text-right">
            <div className="text-lg font-semibold text-slate-900 dark:text-white">{formattedAmount}</div>
            <div className="text-[10px] uppercase tracking-wider text-slate-400">USD</div>
          </div>
        </div>

        {error && (
          <div className="flex items-start gap-2 rounded-md border border-red-300 bg-red-50 p-3 text-xs text-red-800 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-300">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {!sdkReady && !error && (
          <div className="flex items-center justify-center gap-2 rounded-lg border border-slate-200 py-8 text-xs text-slate-500 dark:border-[#24344B] dark:text-[#A8B3C5]">
            <Lock className="h-4 w-4 animate-pulse text-[#3978F6]" />
            <span>Loading encrypted card form…</span>
          </div>
        )}

        {/* Option 1: Embedded PCI-Compliant Card Form */}
        {sdkReady && cardFieldsEligible === true && (
          <form onSubmit={handleCardSubmit} className="space-y-3.5">
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-1.5 text-xs font-semibold text-slate-900 dark:text-white">
                <CreditCard className="h-3.5 w-3.5 text-[#3978F6]" />
                Debit or Credit Card
              </span>
              <span className="font-mono text-[10px] text-slate-400">VISA · MASTERCARD · AMEX · DISCOVER</span>
            </div>

            <div className="space-y-3">
              <div>
                <label className="mb-1 block text-[11px] font-medium text-slate-600 dark:text-[#A8B3C5]">
                  Name on Card
                </label>
                <div
                  ref={nameRef}
                  className="h-10 overflow-hidden rounded-md border border-slate-300 bg-white dark:border-[#24344B] dark:bg-[#08111F]"
                />
              </div>

              <div>
                <label className="mb-1 block text-[11px] font-medium text-slate-600 dark:text-[#A8B3C5]">
                  Card Number
                </label>
                <div
                  ref={numberRef}
                  className="h-10 overflow-hidden rounded-md border border-slate-300 bg-white dark:border-[#24344B] dark:bg-[#08111F]"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-[11px] font-medium text-slate-600 dark:text-[#A8B3C5]">
                    Expiration Date
                  </label>
                  <div
                    ref={expiryRef}
                    className="h-10 overflow-hidden rounded-md border border-slate-300 bg-white dark:border-[#24344B] dark:bg-[#08111F]"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-medium text-slate-600 dark:text-[#A8B3C5]">
                    Security Code (CVV)
                  </label>
                  <div
                    ref={cvvRef}
                    className="h-10 overflow-hidden rounded-md border border-slate-300 bg-white dark:border-[#24344B] dark:bg-[#08111F]"
                  />
                </div>
              </div>
            </div>

            <Button type="submit" className="w-full" loading={submitting}>
              <Lock className="h-3.5 w-3.5" />
              Pay {formattedAmount} USD
            </Button>
          </form>
        )}

        {/* Inline Card Drawer fallback when Advanced Card Fields isn't active on the PayPal account */}
        {sdkReady && cardFieldsEligible === false && (
          <div className="space-y-2">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-900 dark:text-white">
              <CreditCard className="h-3.5 w-3.5 text-[#3978F6]" />
              Debit or Credit Card
            </div>
            <div ref={inlineCardFallbackRef} className="min-h-[44px]" />
          </div>
        )}

        {/* Option 2: Express PayPal Button */}
        {sdkReady && (
          <div className="space-y-3">
            <div className="relative flex items-center py-1">
              <div className="flex-grow border-t border-slate-200 dark:border-[#24344B]" />
              <span className="mx-3 shrink-0 text-[10px] font-medium uppercase tracking-wider text-slate-400">
                Or express checkout
              </span>
              <div className="flex-grow border-t border-slate-200 dark:border-[#24344B]" />
            </div>
            <div ref={paypalButtonRef} className="min-h-[42px]" />
          </div>
        )}

        {/* Security Assurance */}
        <div className="flex items-center gap-2 rounded-md border border-slate-200 bg-slate-50/70 px-3 py-2 text-[11px] text-slate-500 dark:border-[#24344B] dark:bg-[#08111F]/70 dark:text-[#A8B3C5]">
          <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-500" />
          <span>
            Encrypted end-to-end by PayPal. CloudBase never sees or stores raw card numbers and verifies every charge server-side.
          </span>
        </div>
      </div>
    </Modal>
  );
}
