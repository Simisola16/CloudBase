'use client';

import React, { useEffect, useRef, useState } from 'react';
import { AlertCircle, CreditCard, Lock, ShieldCheck, X } from 'lucide-react';
import { Button, CloudbaseLogo } from '@cloudbase/ui';
import { apiRequest } from '../lib/api-client';
import { preloadPayPalCheckout, type PayPalSdkIntent } from './paypal-card-checkout';

export interface SavedPaymentMethodItem {
  id: string;
  type: string;
  brand: string;
  last4: string;
  cardholderName: string | null;
  expiryMonth: number | null;
  expiryYear: number | null;
  billingCountry: string | null;
  isDefault: boolean;
  autoChargeReady: boolean;
  status: string;
  verifiedAt: string;
  createdAt: string;
}

interface AddPaymentMethodModalProps {
  open: boolean;
  onClose: () => void;
  clientId: string;
  mode: 'sandbox' | 'live';
  onSaved: (pm: SavedPaymentMethodItem) => void;
}

export function AddPaymentMethodModal({
  open,
  onClose,
  clientId,
  mode,
  onSaved,
}: AddPaymentMethodModalProps) {
  const [sdkReady, setSdkReady] = useState(false);
  const [sessionMode, setSessionMode] = useState<'VAULT_V3' | 'AUTH_VOID' | null>(null);
  const [useInlineCardDrawer, setUseInlineCardDrawer] = useState(false);
  const [fieldsMounted, setFieldsMounted] = useState(false);
  const [setAsDefault, setSetAsDefault] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [phase, setPhase] = useState('');
  const [verificationNotice, setVerificationNotice] = useState(
    'Your card is bank-verified with $0.00 settled. Database Orbit never stores raw card numbers or CVV.',
  );
  const [error, setError] = useState<string | null>(null);

  const nameRef = useRef<HTMLDivElement>(null);
  const numberRef = useRef<HTMLDivElement>(null);
  const expiryRef = useRef<HTMLDivElement>(null);
  const cvvRef = useRef<HTMLDivElement>(null);
  const inlineCardDrawerRef = useRef<HTMLDivElement>(null);
  const cardFieldsRef = useRef<any>(null);
  const prefetchedInitRef = useRef<{ mode: 'VAULT_V3' | 'AUTH_VOID'; setupTokenId: string | null; orderId: string | null } | null>(null);
  const initSessionRef = useRef<{ mode: 'VAULT_V3' | 'AUTH_VOID'; setupTokenId: string | null; orderId: string | null } | null>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;
  const onSavedRef = useRef(onSaved);
  onSavedRef.current = onSaved;
  const setAsDefaultRef = useRef(setAsDefault);
  setAsDefaultRef.current = setAsDefault;

  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !submitting) onCloseRef.current();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKey);
    };
  }, [open, submitting]);

  // Step 1: Detect backend verification mode (VAULT_V3 setup token vs AUTH_VOID order) on open
  useEffect(() => {
    if (!open || !clientId) return;
    let cancelled = false;
    setError(null);
    setSubmitting(false);
    setPhase('');
    const knownIneligible = Boolean(window.__cbPayPalCardFieldsIneligible?.[clientId]);
    setUseInlineCardDrawer(knownIneligible);
    setFieldsMounted(false);
    setSessionMode(null);
    prefetchedInitRef.current = null;
    initSessionRef.current = null;

    if (knownIneligible) {
      // Branded buyer-region fallback uses paypal.Buttons with AUTH_VOID Orders v2
      setSessionMode('AUTH_VOID');
      return;
    }

    apiRequest<{
      mode: 'VAULT_V3' | 'AUTH_VOID';
      setupTokenId: string | null;
      orderId: string | null;
      verificationNotice: string;
    }>('/billing/payment-methods/init', {
      method: 'POST',
      body: { forButtons: false },
    })
      .then((init) => {
        if (cancelled) return;
        prefetchedInitRef.current = {
          mode: init.mode,
          setupTokenId: init.setupTokenId,
          orderId: init.orderId,
        };
        if (init.verificationNotice) {
          setVerificationNotice(init.verificationNotice);
        }
        setSessionMode(init.mode);
      })
      .catch((err) => {
        if (!cancelled) {
          setFieldsMounted(true);
          setError((err as Error).message || 'Could not initialize card verification session.');
        }
      });

    return () => {
      cancelled = true;
    };
  }, [open, clientId]);

  // Step 2: Load PayPal SDK with the exact intent required by the active flow (vault vs authorize)
  useEffect(() => {
    if (!open || !clientId || !sessionMode) return;
    let cancelled = false;
    const targetIntent: PayPalSdkIntent =
      !useInlineCardDrawer && sessionMode === 'VAULT_V3' ? 'vault' : 'authorize';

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
  }, [open, clientId, mode, sessionMode, useInlineCardDrawer]);

  // Step 3: Mount PCI-hosted CardFields (createVaultSetupToken for VAULT_V3, createOrder for AUTH_VOID)
  // OR inline Debit/Credit Card verification button drawer cleanly after container commits
  useEffect(() => {
    if (!open || !sdkReady || !sessionMode || !window.paypal) return;
    const expectedIntent: PayPalSdkIntent =
      !useInlineCardDrawer && sessionMode === 'VAULT_V3' ? 'vault' : 'authorize';
    if (window.__cbPayPalScriptCache?.intent !== expectedIntent) return;

    let cancelled = false;
    const paypal = window.paypal;
    const mounted: Array<{ close?: () => Promise<void> | void }> = [];
    cardFieldsRef.current = null;
    setFieldsMounted(false);

    const createVerificationSession = async (forButtons = false): Promise<string> => {
      setError(null);
      setPhase('Initializing encrypted bank check…');

      // Reuse the freshly prefetched token/order on the first attempt for zero extra latency
      if (!forButtons && prefetchedInitRef.current) {
        const prefetched = prefetchedInitRef.current;
        prefetchedInitRef.current = null;
        initSessionRef.current = prefetched;
        setPhase('Verifying card with issuing bank…');
        const id = prefetched.mode === 'VAULT_V3' ? prefetched.setupTokenId : prefetched.orderId;
        if (id) return id;
      }

      const init = await apiRequest<{
        mode: 'VAULT_V3' | 'AUTH_VOID';
        setupTokenId: string | null;
        orderId: string | null;
        verificationNotice: string;
      }>('/billing/payment-methods/init', {
        method: 'POST',
        body: { forButtons },
      });

      initSessionRef.current = {
        mode: init.mode,
        setupTokenId: init.setupTokenId,
        orderId: init.orderId,
      };
      if (!cancelled && init.verificationNotice) {
        setVerificationNotice(init.verificationNotice);
      }
      setPhase('Verifying card with issuing bank…');
      const tokenOrOrder = init.mode === 'VAULT_V3' ? init.setupTokenId : init.orderId;
      if (!tokenOrOrder) {
        throw new Error('Could not initialize card verification session.');
      }
      return tokenOrOrder;
    };

    const confirmCard = async (data: { orderID?: string; vaultSetupToken?: string }) => {
      setSubmitting(true);
      setPhase(data.vaultSetupToken ? 'Saving verified card…' : 'Releasing temporary hold & saving card…');
      setError(null);
      try {
        const sess = initSessionRef.current;
        const resolvedMode = data.vaultSetupToken || sess?.mode === 'VAULT_V3' ? 'VAULT_V3' : 'AUTH_VOID';
        const res = await apiRequest<{ paymentMethod: SavedPaymentMethodItem }>('/billing/payment-methods/confirm', {
          method: 'POST',
          body: {
            mode: resolvedMode,
            setupTokenId: data.vaultSetupToken ?? sess?.setupTokenId ?? undefined,
            orderId: data.orderID ?? sess?.orderId ?? undefined,
            setAsDefault: setAsDefaultRef.current,
          },
        });
        if (!cancelled) {
          onSavedRef.current(res.paymentMethod);
        }
      } catch (err) {
        if (!cancelled) {
          setError((err as Error).message || 'Unable to verify card. Please check your card details and try again.');
        }
      } finally {
        if (!cancelled) {
          setSubmitting(false);
          setPhase('');
        }
      }
    };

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

    const safetyTimer = window.setTimeout(() => {
      if (!cancelled) setFieldsMounted(true);
    }, 3000);

    if (!useInlineCardDrawer) {
      const cardFieldsConfig =
        sessionMode === 'VAULT_V3'
          ? {
              style: fieldStyle,
              createVaultSetupToken: () => createVerificationSession(false),
              onApprove: (data: { vaultSetupToken?: string }) => confirmCard(data),
              onError: (err: any) => {
                if (!cancelled) {
                  setSubmitting(false);
                  setPhase('');
                  setError(err?.message || 'Card verification failed. Please double-check your card details.');
                }
              },
            }
          : {
              style: fieldStyle,
              createOrder: () => createVerificationSession(false),
              onApprove: (data: { orderID?: string }) => confirmCard(data),
              onError: (err: any) => {
                if (!cancelled) {
                  setSubmitting(false);
                  setPhase('');
                  setError(err?.message || 'Card verification failed. Please double-check your card details.');
                }
              },
            };

      const cardFields = typeof paypal.CardFields === 'function' ? paypal.CardFields(cardFieldsConfig) : null;

      if (cardFields && typeof cardFields.isEligible === 'function' && cardFields.isEligible()) {
        cardFieldsRef.current = cardFields;
        const mount = (el: HTMLDivElement | null, comp: any) => {
          if (!el || !comp) return Promise.resolve();
          el.innerHTML = '';
          mounted.push(comp);
          return Promise.resolve(comp.render(el)).then(() => undefined);
        };

        Promise.all([
          mount(nameRef.current, cardFields.NameField({ placeholder: 'Full name on card' })),
          mount(numberRef.current, cardFields.NumberField({ placeholder: '1234 5678 9012 3456' })),
          mount(expiryRef.current, cardFields.ExpiryField({ placeholder: 'MM / YY' })),
          mount(cvvRef.current, cardFields.CVVField({ placeholder: 'CVV' })),
        ])
          .then(() => {
            window.clearTimeout(safetyTimer);
            if (!cancelled) setFieldsMounted(true);
          })
          .catch((err) => {
            window.clearTimeout(safetyTimer);
            if (!cancelled) {
              setFieldsMounted(true);
              setError((err as Error)?.message || 'Failed to mount encrypted card inputs.');
            }
          });
      } else if (typeof paypal.Buttons === 'function') {
        // Flip state so Step 2 loads intent=authorize and inlineCardDrawerRef commits before mounting Buttons
        window.__cbPayPalCardFieldsIneligible = { ...(window.__cbPayPalCardFieldsIneligible ?? {}), [clientId]: true };
        window.clearTimeout(safetyTimer);
        prefetchedInitRef.current = null;
        setSessionMode('AUTH_VOID');
        setUseInlineCardDrawer(true);
      } else {
        window.clearTimeout(safetyTimer);
        setFieldsMounted(true);
        setError('Encrypted card verification is currently unavailable in this browser session.');
      }
    } else if (typeof paypal.Buttons === 'function' && inlineCardDrawerRef.current) {
      // Container is guaranteed mounted in the DOM and SDK is loaded with intent=authorize
      inlineCardDrawerRef.current.innerHTML = '';
      const baseOpts = {
        style: { layout: 'vertical', color: 'black', shape: 'rect', height: 46 },
        createOrder: () => createVerificationSession(true),
        onApprove: confirmCard,
        onCancel: () => {
          if (!cancelled) {
            setSubmitting(false);
            setPhase('');
          }
        },
        onError: (err: any) => {
          if (!cancelled) {
            setSubmitting(false);
            setPhase('');
            setError(err?.message || 'Card verification failed. Please try again.');
          }
        },
      };
      const cardBtn = paypal.Buttons({ ...baseOpts, fundingSource: paypal.FUNDING?.CARD });
      const targetBtn = cardBtn.isEligible() ? cardBtn : paypal.Buttons(baseOpts);
      if (targetBtn.isEligible()) {
        mounted.push(targetBtn);
        Promise.resolve(targetBtn.render(inlineCardDrawerRef.current))
          .then(() => {
            window.clearTimeout(safetyTimer);
            if (!cancelled) setFieldsMounted(true);
          })
          .catch(() => {
            window.clearTimeout(safetyTimer);
            if (!cancelled) setFieldsMounted(true);
          });
      } else {
        window.clearTimeout(safetyTimer);
        setFieldsMounted(true);
        setError('Card verification is currently unavailable for this browser/region.');
      }
    } else {
      window.clearTimeout(safetyTimer);
      setFieldsMounted(true);
    }

    return () => {
      cancelled = true;
      window.clearTimeout(safetyTimer);
      cardFieldsRef.current = null;
      for (const comp of mounted) {
        try {
          if (typeof comp?.close === 'function') Promise.resolve(comp.close()).catch(() => {});
        } catch {
          // Ignore teardown errors
        }
      }
      if (nameRef.current) nameRef.current.innerHTML = '';
      if (numberRef.current) numberRef.current.innerHTML = '';
      if (expiryRef.current) expiryRef.current.innerHTML = '';
      if (cvvRef.current) cvvRef.current.innerHTML = '';
      if (inlineCardDrawerRef.current) inlineCardDrawerRef.current.innerHTML = '';
    };
  }, [open, sdkReady, sessionMode, useInlineCardDrawer, clientId]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!cardFieldsRef.current || submitting || !fieldsMounted) return;
    setSubmitting(true);
    setPhase('Validating card details…');
    setError(null);
    try {
      await cardFieldsRef.current.submit();
    } catch (err) {
      setSubmitting(false);
      setPhase('');
      setError((err as Error).message || 'Please check your card number, expiration date, and security code.');
    }
  };

  if (!open) return null;
  const showShimmer = !sdkReady || !fieldsMounted;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-3 sm:p-5 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label="Add payment card"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget && !submitting) onCloseRef.current();
      }}
    >
      <div className="my-auto w-full max-w-lg overflow-hidden rounded-2xl border border-slate-200/80 bg-white text-slate-900 shadow-2xl dark:border-[#24344B]">
        {/* Dark Navy Branded Top Bar */}
        <div className="flex items-center justify-between border-b border-[#1D2D44] bg-[#08111F] px-6 py-4 text-white">
          <div className="flex items-center gap-3">
            <CloudbaseLogo size="sm" variant="mark" />
            <div>
              <h3 className="text-sm font-semibold text-white">Add Payment Method</h3>
              <p className="text-[11px] text-[#A8B3C5]">Encrypted debit or credit card verification ($0.00 settled)</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              if (!submitting) onCloseRef.current();
            }}
            aria-label="Close add card dialog"
            className="rounded-lg p-1.5 text-[#A8B3C5] hover:bg-[#16263E] hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3.5 p-6">
          {error && (
            <div className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-700">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {!useInlineCardDrawer ? (
            <>
              <div>
                <div className="mb-0.5 text-xs font-medium text-slate-700">Name on card</div>
                <div className="relative min-h-[54px]">
                  {showShimmer && (
                    <div className="pointer-events-none absolute inset-x-0 top-1.5 z-10 flex h-11 items-center rounded-lg border border-slate-200 bg-slate-50 px-3">
                      <div className="h-3 w-36 animate-pulse rounded bg-slate-200" />
                    </div>
                  )}
                  <div ref={nameRef} className="cb-card-field w-full" />
                </div>
              </div>

              <div>
                <div className="mb-0.5 flex items-center justify-between">
                  <span className="text-xs font-medium text-slate-700">Card number</span>
                  <div className="flex items-center gap-1.5">
                    <span className="inline-flex h-5 items-center rounded border border-slate-200 bg-slate-50 px-1.5 text-[9px] font-extrabold text-[#1A1F71]">VISA</span>
                    <span className="inline-flex h-5 items-center gap-0.5 rounded border border-slate-200 bg-slate-50 px-1.5">
                      <span className="h-2.5 w-2.5 rounded-full bg-[#EB001B]" />
                      <span className="-ml-1.5 h-2.5 w-2.5 rounded-full bg-[#F79E1B]/90" />
                    </span>
                    <span className="inline-flex h-5 items-center rounded border border-slate-200 bg-[#016FD0] px-1.5 text-[8px] font-bold text-white">AMEX</span>
                    <span className="inline-flex h-5 items-center rounded border border-slate-200 bg-slate-50 px-1.5 text-[8px] font-bold text-slate-700">DISC</span>
                  </div>
                </div>
                <div className="relative min-h-[54px]">
                  {showShimmer && (
                    <div className="pointer-events-none absolute inset-x-0 top-1.5 z-10 flex h-11 items-center rounded-lg border border-slate-200 bg-slate-50 px-3">
                      <div className="h-3 w-48 animate-pulse rounded bg-slate-200" />
                    </div>
                  )}
                  <div ref={numberRef} className="cb-card-field w-full" />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <div className="mb-0.5 text-xs font-medium text-slate-700">Expiration date</div>
                  <div className="relative min-h-[54px]">
                    {showShimmer && (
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
                    {showShimmer && (
                      <div className="pointer-events-none absolute inset-x-0 top-1.5 z-10 flex h-11 items-center rounded-lg border border-slate-200 bg-slate-50 px-3">
                        <div className="h-3 w-12 animate-pulse rounded bg-slate-200" />
                      </div>
                    )}
                    <div ref={cvvRef} className="cb-card-field w-full" />
                  </div>
                </div>
              </div>
            </>
          ) : (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-800">Enter Debit or Credit Card</span>
                <div className="flex items-center gap-1.5">
                  <span className="inline-flex h-5 items-center rounded border border-slate-200 bg-slate-50 px-1.5 text-[9px] font-extrabold text-[#1A1F71]">VISA</span>
                  <span className="inline-flex h-5 items-center gap-0.5 rounded border border-slate-200 bg-slate-50 px-1.5">
                    <span className="h-2.5 w-2.5 rounded-full bg-[#EB001B]" />
                    <span className="-ml-1.5 h-2.5 w-2.5 rounded-full bg-[#F79E1B]/90" />
                  </span>
                  <span className="inline-flex h-5 items-center rounded border border-slate-200 bg-[#016FD0] px-1.5 text-[8px] font-bold text-white">AMEX</span>
                  <span className="inline-flex h-5 items-center rounded border border-slate-200 bg-slate-50 px-1.5 text-[8px] font-bold text-slate-700">DISC</span>
                </div>
              </div>
              {showShimmer && (
                <div className="flex h-12 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-xs text-slate-500">
                  Loading encrypted card verification…
                </div>
              )}
              <div ref={inlineCardDrawerRef} className="min-h-[48px]" />
            </div>
          )}

          <label className="flex items-center gap-2.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5 text-xs text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={setAsDefault}
              onChange={(e) => setSetAsDefault(e.target.checked)}
              className="h-4 w-4 accent-[#3978F6]"
            />
            <span>Set as default payment method</span>
          </label>

          <div className="flex items-center gap-2 pt-1">
            <Button
              type="button"
              variant="outline"
              className="border-slate-300 text-slate-700 hover:bg-slate-100 dark:border-slate-300 dark:text-slate-700 dark:hover:bg-slate-100"
              disabled={submitting}
              onClick={() => onCloseRef.current()}
            >
              Cancel
            </Button>
            {!useInlineCardDrawer && (
              <Button
                type="submit"
                className="flex-1 h-10 bg-[#3978F6] text-white hover:bg-[#2A66DE]"
                loading={submitting}
                disabled={showShimmer}
              >
                {submitting ? (
                  <>
                    <Lock className="h-3.5 w-3.5" /> {phase || 'Verifying card…'}
                  </>
                ) : (
                  <>
                    <CreditCard className="h-3.5 w-3.5" /> Verify &amp; Save Card
                  </>
                )}
              </Button>
            )}
          </div>

          <div className="flex items-start gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5 text-[11px] text-slate-500">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
            <span>{verificationNotice}</span>
          </div>
        </form>
      </div>
    </div>
  );
}
