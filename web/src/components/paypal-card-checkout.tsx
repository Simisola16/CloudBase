'use client';

import React, { useEffect, useRef, useState } from 'react';
import { AlertCircle, Check, CreditCard, Lock, Mail, RefreshCw, ShieldCheck, X } from 'lucide-react';
import { Badge, Button, CloudbaseLogo } from '@cloudbase/ui';
import { formatUsd } from '@cloudbase/shared';
import { apiRequest } from '../lib/api-client';
import type { VpsCheckoutResultDto, VpsInstanceDto } from '../lib/vps-types';

export type PayPalSdkIntent = 'capture' | 'authorize' | 'subscription' | 'vault';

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
  vps?: { id: string };
  vpsBackup?: { vpsId: string; vpsLabel: string };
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
    vps?: VpsInstanceDto;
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
 * Tears down PayPal's Zoid / Post-Robot global registries cleanly when switching SDK intents
 * inside a Single Page Application so the newly injected script never hits
 * "Can not register multiple components with the same tag: paypal-buttons" or
 * "Request listener already exists for zoid_allow_delegate_*".
 */
function teardownPayPalSdkGlobals() {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  try {
    window.paypal?.destroyAll?.();
  } catch {
    // Ignore teardown errors on already-closed components
  }
  try {
    window.paypal?.__cleanup__?.();
  } catch {
    // Ignore
  }

  document.querySelectorAll('script[src*="paypal.com/sdk/js"], #cloudbase-paypal-sdk').forEach((el) => {
    el.remove();
  });
  document
    .querySelectorAll('iframe[name^="__zoid__"], iframe[name^="xcomponent__"]')
    .forEach((el) => el.remove());

  const win = window as unknown as Record<string, unknown>;
  try {
    delete win.paypal;
  } catch {
    win.paypal = undefined;
  }

  for (const key of Object.keys(win)) {
    if (/^__(post_robot|zoid|paypal|belter|beaver|zalgo|xcomponent)/i.test(key)) {
      try {
        delete win[key];
      } catch {
        win[key] = undefined;
      }
    }
  }
}

/**
 * Preloads or loads the encrypted payment SDK script.
 * - Pass `backgroundPreload: true` when warming up on page mount so an existing SDK loaded with
 *   a different intent (e.g. authorize vs capture) is never torn down unnecessarily in the background.
 * - Does NOT instantiate CardFields until the checkout modal opens.
 */
export function preloadPayPalCheckout(
  clientId: string,
  mode: 'sandbox' | 'live' = 'sandbox',
  intent: PayPalSdkIntent = 'capture',
  opts?: { backgroundPreload?: boolean },
): Promise<any> {
  if (typeof window === 'undefined') return Promise.reject(new Error('Browser required'));

  addPreconnect('https://www.paypal.com');
  addPreconnect(mode === 'live' ? 'https://api-m.paypal.com' : 'https://www.sandbox.paypal.com');

  const cached = window.__cbPayPalScriptCache;
  if (cached && cached.clientId === clientId && cached.intent === intent) {
    return cached.promise;
  }

  // Never hot-swap a conflicting SDK intent silently in the background on page mount;
  // only tear down & reload when the user actually opens a modal requiring the new intent.
  if (opts?.backgroundPreload && cached) {
    return Promise.resolve(null);
  }

  if (cached || document.querySelector('script[src*="paypal.com/sdk/js"]')) {
    teardownPayPalSdkGlobals();
  }

  const isSub = intent === 'subscription';
  const isVault = intent === 'vault';
  const query = isSub
    ? `client-id=${encodeURIComponent(clientId)}&components=buttons&currency=USD&intent=subscription&vault=true&enable-funding=card`
    : isVault
      ? `client-id=${encodeURIComponent(clientId)}&components=card-fields,buttons&currency=USD&vault=true&enable-funding=card`
      : `client-id=${encodeURIComponent(clientId)}&components=card-fields,buttons&currency=USD&intent=${intent}&enable-funding=card`;

  const promise = new Promise<any>((resolve, reject) => {
    const script = document.createElement('script');
    script.id = 'cloudbase-paypal-sdk';
    script.src = `https://www.paypal.com/sdk/js?${query}`;
    script.async = true;
    script.onload = () => {
      if (window.paypal && (window.paypal.CardFields || window.paypal.Buttons)) {
        if (window.__cbPayPalScriptCache?.clientId === clientId && window.__cbPayPalScriptCache?.intent === intent) {
          window.__cbPayPalScriptCache.loaded = true;
        }
        resolve(window.paypal);
      } else {
        window.__cbPayPalScriptCache = undefined;
        reject(new Error('Secure payment fields failed to initialize. Please refresh the page and try again.'));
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
  }, [open, plan?.code, plan?.interval, plan?.vps?.id, plan?.vpsBackup?.vpsId, defaultPaymentMethod?.autoChargeReady]);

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
  }, [open, plan?.code, plan?.interval, plan?.vps?.id, plan?.vpsBackup?.vpsId, clientId]);

  // Effect 1: Ensure preloaded SDK script is ready for the active intent (capture vs subscription)
  useEffect(() => {
    if (!open || !plan || !clientId) return;
    let cancelled = false;
    const isStandaloneOrder = Boolean(plan.vps?.id || plan.vpsBackup?.vpsId);
    const targetIntent: PayPalSdkIntent =
      !isStandaloneOrder && (useFallbackCardBtn || window.__cbPayPalCardFieldsIneligible?.[clientId])
        ? 'subscription'
        : 'capture';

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
  }, [open, plan?.code, plan?.interval, plan?.vps?.id, plan?.vpsBackup?.vpsId, clientId, mode, useFallbackCardBtn]);

  // Effect 2: Mount CardFields OR native Recurring Card Subscription button cleanly after container commits
  useEffect(() => {
    if (!open || !plan || !sdkReady || !window.paypal || useSavedCard) return;
    let cancelled = false;
    const paypal = window.paypal;
    const mountedComponents: Array<{ close?: () => Promise<void> | void }> = [];
    cardFieldsInstanceRef.current = null;
    setFieldsMounted(false);

    const isVpsOrder = Boolean(plan.vps?.id);
    const isBackupOrder = Boolean(plan.vpsBackup?.vpsId);
    const isStandaloneOrder = isVpsOrder || isBackupOrder;
    const vpsId = plan.vps?.id;
    const backupVpsId = plan.vpsBackup?.vpsId;

    const createServerOrder = async (): Promise<string> => {
      setError(null);
      setSubmitPhase('Securing payment session…');
      const res =
        isBackupOrder && backupVpsId
          ? await apiRequest<{ orderId: string }>(`/vps/${encodeURIComponent(backupVpsId)}/backup-addon/paypal-order`, {
              method: 'POST',
            })
          : isVpsOrder && vpsId
            ? await apiRequest<{ orderId: string }>(`/vps/${encodeURIComponent(vpsId)}/paypal-order`, {
                method: 'POST',
              })
            : await apiRequest<{ orderId: string }>('/billing/paypal/orders', {
                method: 'POST',
                body: { planCode: plan.code, interval: plan.interval },
              });
      setSubmitPhase('Authorizing card…');
      return res.orderId;
    };

    const captureServerOrder = async (orderId: string) => {
      setSubmitting(true);
      setSubmitPhase(
        isBackupOrder
          ? 'Confirming payment & activating backups…'
          : isVpsOrder
            ? 'Confirming payment & deploying server…'
            : 'Confirming & issuing PDF invoice…',
      );
      setError(null);
      try {
        if (isBackupOrder) {
          const result = await apiRequest<VpsCheckoutResultDto>(
            `/vps/backup-addon/paypal/orders/${encodeURIComponent(orderId)}/capture`,
            { method: 'POST' },
          );
          if (!cancelled) {
            onSuccessRef.current({
              orderId: result.orderId,
              captureId: result.captureId ?? result.orderId,
              amountCents: result.amountCents,
              cardBrand: result.cardBrand,
              cardLastDigits: result.cardLastDigits,
              autoRenew: result.autoRenew,
              vps: result.vps,
            });
          }
        } else if (isVpsOrder) {
          const result = await apiRequest<VpsCheckoutResultDto>(
            `/vps/paypal/orders/${encodeURIComponent(orderId)}/capture`,
            { method: 'POST' },
          );
          if (!cancelled) {
            onSuccessRef.current({
              orderId: result.orderId,
              captureId: result.captureId ?? result.orderId,
              amountCents: result.amountCents,
              cardBrand: result.cardBrand,
              cardLastDigits: result.cardLastDigits,
              autoRenew: result.autoRenew,
              vps: result.vps,
            });
          }
        } else {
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
        // loads the fallback intent and inlineCardFallbackRef commits before mounting Buttons
        window.__cbPayPalCardFieldsIneligible = { ...(window.__cbPayPalCardFieldsIneligible ?? {}), [clientId]: true };
        window.clearTimeout(revealSafetyTimer);
        if (!isStandaloneOrder) {
          setSdkReady(false);
        }
        setUseFallbackCardBtn(true);
      }
    } else if (
      isStandaloneOrder &&
      window.__cbPayPalScriptCache?.intent === 'capture' &&
      typeof paypal.Buttons === 'function' &&
      inlineCardFallbackRef.current
    ) {
      inlineCardFallbackRef.current.innerHTML = '';

      const opts = {
        style: { layout: 'vertical', color: 'black', shape: 'rect', height: 48 },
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
            setError(err?.message || 'Unable to initialize card checkout.');
          }
        },
      };

      const cardBtn = paypal.Buttons({ ...opts, fundingSource: paypal.FUNDING?.CARD });
      const targetBtn = cardBtn.isEligible() ? cardBtn : paypal.Buttons(opts);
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
    } else if (
      !isStandaloneOrder &&
      window.__cbPayPalScriptCache?.intent === 'subscription' &&
      typeof paypal.Buttons === 'function' &&
      inlineCardFallbackRef.current
    ) {
      // Both SDK (intent=subscription&vault=true) AND inlineCardFallbackRef DOM container are guaranteed ready
      inlineCardFallbackRef.current.innerHTML = '';

      const createRecurringSub = async (_data: unknown, actions: any) => {
        setError(null);
        setSubmitPhase('Securing payment session…');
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
        setSubmitPhase('Confirming & issuing PDF invoice…');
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
            setError((err as Error).message || 'Could not confirm card payment.');
          }
        } finally {
          if (!cancelled) {
            setSubmitting(false);
            setSubmitPhase('');
          }
        }
      };

      const opts = {
        style: { layout: 'vertical', color: 'black', shape: 'rect', height: 48 },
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
            setError(err?.message || 'Unable to initialize card checkout.');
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
    } else if (
      useFallbackCardBtn &&
      ((isStandaloneOrder && window.__cbPayPalScriptCache?.intent !== 'capture') ||
        (!isStandaloneOrder && window.__cbPayPalScriptCache?.intent !== 'subscription'))
    ) {
      // Waiting for Effect 1 to finish loading the fallback SDK intent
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
  }, [open, sdkReady, useSavedCard, useFallbackCardBtn, clientId, mode, plan?.code, plan?.interval, plan?.vps?.id, plan?.vpsBackup?.vpsId]);

  const handleSavedCardAutoPay = async () => {
    if (!plan || submitting || !defaultPaymentMethod?.autoChargeReady) return;
    setSubmitting(true);
    setSubmitPhase('Processing card payment…');
    setError(null);
    try {
      const res = plan.vpsBackup?.vpsId
        ? await apiRequest<VpsCheckoutResultDto>(
            `/vps/${encodeURIComponent(plan.vpsBackup.vpsId)}/backup-addon/charge-saved-card`,
            {
              method: 'POST',
              body: { paymentMethodId: defaultPaymentMethod.id },
            },
          )
        : plan.vps?.id
          ? await apiRequest<VpsCheckoutResultDto>(
              `/vps/${encodeURIComponent(plan.vps.id)}/charge-saved-card`,
              {
                method: 'POST',
                body: { paymentMethodId: defaultPaymentMethod.id },
              },
            )
          : await apiRequest<{
              verified?: boolean;
              requiresAction?: boolean;
              payerActionUrl?: string;
              orderId: string;
              captureId?: string;
              amountCents: number;
              cardBrand?: string | null;
              cardLastDigits?: string | null;
              autoRenew?: boolean;
              vps?: VpsInstanceDto;
            }>('/billing/charge-saved-card', {
              method: 'POST',
              body: { planCode: plan.code, interval: plan.interval, paymentMethodId: defaultPaymentMethod.id },
            });
      if (res.requiresAction && res.payerActionUrl) {
        setSubmitPhase('Redirecting to bank 3D Secure verification…');
        window.location.href = res.payerActionUrl;
        return;
      }
      onSuccessRef.current({
        orderId: res.orderId,
        captureId: res.captureId ?? res.orderId,
        amountCents: res.amountCents,
        cardBrand: res.cardBrand,
        cardLastDigits: res.cardLastDigits,
        autoRenew: res.autoRenew,
        vps: res.vps,
      });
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
  const cleanPlanName = plan.name.replace(/\s*Auto-Pay\b/gi, '').trim() || plan.name;
  const intervalBadge =
    plan.interval === 'DAILY'
      ? 'Daily'
      : plan.interval === 'WEEKLY'
        ? 'Weekly'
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
  const isVps = Boolean(plan.vps?.id);
  const isBackupAddon = Boolean(plan.vpsBackup?.vpsId);
  const showFieldShimmer = !useSavedCard && (!sdkReady || !fieldsMounted);
  const rawFeatures =
    plan.features && plan.features.length > 0
      ? isVps || isBackupAddon
        ? plan.features.slice(0, 6)
        : plan.features
            .filter((f) => !/auto-?pay|auto-?renew|billed automatically/i.test(f))
            .map((f) => f.replace(/^Automatic\s+(daily|weekly)\s+/i, 'Instant '))
            .slice(0, 5)
      : [];
  const displayFeatures =
    rawFeatures.length > 0
      ? rawFeatures
      : isBackupAddon
        ? [
            'Daily automated full-disk VPS backups',
            'Off-site encrypted backup storage',
            'Listed in Active Subscriptions & Billing',
            'Instant PDF invoice & ledger receipt',
          ]
        : isVps
          ? [
              'Dedicated cloud virtual server',
              'Automated provisioning within minutes',
              'Full root / Administrator access',
              'Instant PDF invoice & ledger receipt',
            ]
          : [
              'Dedicated Cloud VPS infrastructure & billing',
              'Automated provisioning & snapshot backups',
              'Instant PDF invoice & ledger receipt',
              'Cancel or switch plans anytime',
            ];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-3 sm:p-5 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label={
        isBackupAddon
          ? `Activate Backup Protection for ${cleanPlanName}`
          : isVps
            ? `Deploy ${cleanPlanName}`
            : `Subscribe to Database Orbit ${plan.name}`
      }
      onMouseDown={(e) => {
        if (e.target === e.currentTarget && !submitting) onClose();
      }}
    >
      <div className="my-auto grid w-full max-w-3xl overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-2xl md:grid-cols-12 dark:border-[#24344B]">
        {/* ───────── LEFT PANEL: Executive Database Orbit Order Summary ───────── */}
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
                <span className="text-xs font-medium text-[#A8B3C5]">
                  {isBackupAddon ? 'Backup Add-on' : isVps ? 'Order' : 'Subscribe to'}
                </span>
                <Badge tone="blue">{intervalBadge}</Badge>
              </div>
              <h2 className="text-xl font-semibold tracking-tight text-white">
                {isBackupAddon
                  ? `Backup — ${cleanPlanName}`
                  : isVps
                    ? `Deploy ${cleanPlanName}`
                    : `Database Orbit ${cleanPlanName}`}
              </h2>
              <div className="flex items-baseline gap-1.5 pt-1">
                <span className="text-3xl font-bold tracking-tight text-white">{formattedAmount}</span>
                <span className="text-xs text-[#A8B3C5]">/ {intervalUnitText}</span>
              </div>
              {!isVps && !isBackupAddon && plan.interval === 'ANNUAL' && plan.annualDiscountPercent ? (
                <p className="text-[11px] font-medium text-emerald-400">
                  Includes {plan.annualDiscountPercent}% annual savings
                </p>
              ) : null}
            </div>

            {/* Included Plan Highlights */}
            <div className="space-y-2.5 border-t border-[#1D2D44] pt-5">
              <div className="text-[10px] font-semibold uppercase tracking-wider text-[#6E819C]">
                {isVps || isBackupAddon ? 'Order summary' : `Included in ${cleanPlanName}`}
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

            {/* OPTION A: Saved Card Payment */}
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
                      <div className="text-[11px] text-slate-500">Default payment card</div>
                    </div>
                  </div>
                  <Badge tone="green">Saved Card</Badge>
                </div>

                <Button
                  type="button"
                  className="h-11 w-full rounded-lg bg-[#3978F6] text-sm font-semibold text-white shadow-sm hover:bg-[#2A66DE]"
                  loading={submitting}
                  onClick={handleSavedCardAutoPay}
                >
                  <Lock className="h-3.5 w-3.5" />
                  {submitting ? submitPhase || 'Processing payment…' : `Pay ${formattedAmount} USD`}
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

                {/* Primary Pay Button */}
                <div className="pt-1.5">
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

            {/* Inline Debit / Credit Card Checkout Button (used when merchant account has branded card checkout) */}
            {!useSavedCard && useFallbackCardBtn && (
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-slate-700">Card information</span>
                  <CardNetworkBadges />
                </div>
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
              256-bit TLS encrypted &amp; PCI-DSS compliant. Database Orbit never stores raw card numbers.
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
