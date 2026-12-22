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
      reject(new Error('Unable to load encrypted payment fields. Check your connection or ad-blocker.'));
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
  const onSuccessRef = useRef(onSuccess);
  onSuccessRef.current = onSuccess;

  // Effect 1: Load PayPal JS SDK & detect CardFields eligibility
  useEffect(() => {
    if (!open || !plan || !clientId) return;
    let cancelled = false;
    setError(null);
    setSdkReady(false);
    setCardFieldsEligible(null);
    setSubmitting(false);

    loadPayPalSdk(clientId)
      .then((paypal) => {
        if (cancelled) return;
        let eligible = false;
        try {
          if (typeof paypal.CardFields === 'function') {
            const probe = paypal.CardFields({
              createOrder: async () => '',
              onApprove: async () => {},
            });
            eligible = Boolean(probe && typeof probe.isEligible === 'function' && probe.isEligible());
          }
        } catch {
          eligible = false;
        }
        setCardFieldsEligible(eligible);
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
  }, [open, plan?.code, plan?.interval, clientId]);

  // Effect 2: Mount PayPal Card Fields & Smart Buttons AFTER React commits container DOM nodes
  useEffect(() => {
    if (!open || !plan || !sdkReady || cardFieldsEligible === null || !window.paypal) return;
    let cancelled = false;
    const paypal = window.paypal;
    const mountedComponents: Array<{ close?: () => Promise<void> | void }> = [];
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
          onSuccessRef.current(result);
        }
      } catch (err) {
        if (!cancelled) {
          setError((err as Error).message || 'Payment capture failed. Please check your card details and try again.');
        }
      } finally {
        if (!cancelled) setSubmitting(false);
      }
    };

    const isDark = theme === 'dark';
    const fieldStyle = {
      input: {
        'font-size': '14px',
        'font-family': 'Inter, -apple-system, BlinkMacSystemFont, sans-serif',
        'font-weight': '400',
        color: isDark ? '#F8FAFC' : '#0F172A',
        background: isDark ? '#08111F' : '#FFFFFF',
        border: 'none',
        'border-radius': '0px',
        'box-shadow': 'none',
        padding: '0px 12px',
        margin: '0px',
        height: '42px',
      },
      'input:focus': {
        border: 'none',
        'box-shadow': 'none',
        outline: 'none',
      },
      '::placeholder': {
        color: isDark ? '#64748B' : '#94A3B8',
      },
      '.invalid': {
        color: '#EF4444',
      },
    };

    const handleRenderError = (label: string) => (err: unknown) => {
      if (!cancelled) {
        setError(`Could not load ${label}: ${(err as Error)?.message || 'Secure field render error'}`);
      }
    };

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
            setError(err?.message || 'Card validation failed. Please verify your card details.');
          }
        },
      });
      cardFieldsInstanceRef.current = cardFields;

      const mountField = (
        container: HTMLDivElement | null,
        field: any,
        label: string,
      ) => {
        if (!container || !field) return;
        container.innerHTML = '';
        mountedComponents.push(field);
        Promise.resolve(field.render(container)).catch(handleRenderError(label));
      };

      mountField(nameRef.current, cardFields.NameField({ placeholder: 'Full name on card' }), 'name field');
      mountField(numberRef.current, cardFields.NumberField({ placeholder: '1234 5678 9012 3456' }), 'card number field');
      mountField(expiryRef.current, cardFields.ExpiryField({ placeholder: 'MM / YY' }), 'expiry field');
      mountField(cvvRef.current, cardFields.CVVField({ placeholder: 'CVV' }), 'CVV field');
    } else if (typeof paypal.Buttons === 'function' && inlineCardFallbackRef.current) {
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
        mountedComponents.push(cardBtn);
        Promise.resolve(cardBtn.render(inlineCardFallbackRef.current)).catch(handleRenderError('card checkout'));
      }
    }

    // Keep checkout 100% white-labeled as a native embedded card form; only fall back to standard inline button if card fields aren't eligible
    if (!cardFieldsEligible && typeof paypal.Buttons === 'function' && paypalButtonRef.current) {
      paypalButtonRef.current.innerHTML = '';
      const ppBtn = paypal.Buttons({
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
            setError(err?.message || 'Unable to process card checkout.');
          }
        },
      });
      if (ppBtn.isEligible()) {
        mountedComponents.push(ppBtn);
        Promise.resolve(ppBtn.render(paypalButtonRef.current)).catch(handleRenderError('card checkout'));
      }
    }

    return () => {
      cancelled = true;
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
      if (paypalButtonRef.current) paypalButtonRef.current.innerHTML = '';
    };
  }, [open, sdkReady, cardFieldsEligible, plan?.code, plan?.interval, theme]);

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
      description="Enter your debit or credit card details below to activate your CloudBase subscription immediately."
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
            </div>
            <p className="text-[11px] text-slate-500 dark:text-[#A8B3C5]">
              Billed in USD · PDF invoice emailed immediately upon confirmation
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
              <div className="flex items-center gap-1">
                {['VISA', 'MC', 'AMEX', 'DISCOVER'].map((brand) => (
                  <span
                    key={brand}
                    className="rounded border border-slate-200 bg-slate-100 px-1.5 py-0.5 font-mono text-[9px] font-semibold tracking-wide text-slate-500 dark:border-[#24344B] dark:bg-[#08111F] dark:text-[#A8B3C5]"
                  >
                    {brand}
                  </span>
                ))}
              </div>
            </div>

            <div className="space-y-3.5">
              <div>
                <div className="mb-1.5 text-[11px] font-medium text-slate-600 dark:text-[#A8B3C5]">
                  Name on Card
                </div>
                <div
                  ref={nameRef}
                  className="cb-card-field h-[44px] overflow-hidden rounded-lg border border-slate-300 bg-white transition-colors focus-within:border-[#3978F6] focus-within:ring-2 focus-within:ring-[#3978F6]/20 dark:border-[#24344B] dark:bg-[#08111F]"
                />
              </div>

              <div>
                <div className="mb-1.5 text-[11px] font-medium text-slate-600 dark:text-[#A8B3C5]">
                  Card Number
                </div>
                <div
                  ref={numberRef}
                  className="cb-card-field h-[44px] overflow-hidden rounded-lg border border-slate-300 bg-white transition-colors focus-within:border-[#3978F6] focus-within:ring-2 focus-within:ring-[#3978F6]/20 dark:border-[#24344B] dark:bg-[#08111F]"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <div className="mb-1.5 text-[11px] font-medium text-slate-600 dark:text-[#A8B3C5]">
                    Expiration Date
                  </div>
                  <div
                    ref={expiryRef}
                    className="cb-card-field h-[44px] overflow-hidden rounded-lg border border-slate-300 bg-white transition-colors focus-within:border-[#3978F6] focus-within:ring-2 focus-within:ring-[#3978F6]/20 dark:border-[#24344B] dark:bg-[#08111F]"
                  />
                </div>
                <div>
                  <div className="mb-1.5 text-[11px] font-medium text-slate-600 dark:text-[#A8B3C5]">
                    Security Code (CVV)
                  </div>
                  <div
                    ref={cvvRef}
                    className="cb-card-field h-[44px] overflow-hidden rounded-lg border border-slate-300 bg-white transition-colors focus-within:border-[#3978F6] focus-within:ring-2 focus-within:ring-[#3978F6]/20 dark:border-[#24344B] dark:bg-[#08111F]"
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

        {/* Inline Card Drawer fallback when hosted card fields are unavailable */}
        {sdkReady && cardFieldsEligible === false && (
          <div className="space-y-2">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-900 dark:text-white">
              <CreditCard className="h-3.5 w-3.5 text-[#3978F6]" />
              Debit or Credit Card
            </div>
            <div ref={inlineCardFallbackRef} className="min-h-[46px]" />
            <div ref={paypalButtonRef} className="min-h-[44px]" />
          </div>
        )}

        {/* Security Assurance */}
        <div className="flex items-center gap-2 rounded-md border border-slate-200 bg-slate-50/70 px-3 py-2 text-[11px] text-slate-500 dark:border-[#24344B] dark:bg-[#08111F]/70 dark:text-[#A8B3C5]">
          <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-500" />
          <span>
            256-bit TLS encrypted &amp; PCI-DSS compliant. CloudBase never sees or stores raw card numbers and verifies every charge server-side.
          </span>
        </div>
      </div>
    </Modal>
  );
}
