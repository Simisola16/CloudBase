'use client';

import React, { useCallback, useEffect, useState } from 'react';
import {
  Bell,
  BellOff,
  BellRing,
  CheckCircle2,
  Download,
  Share,
  Smartphone,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { Badge, Button, Modal, useToast } from '@cloudbase/ui';
import { apiRequest } from '../lib/api-client';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

declare global {
  interface Window {
    __orbitInstallPrompt?: BeforeInstallPromptEvent | null;
  }
}

interface PushStatusResponse {
  configured: boolean;
  publicKey: string;
  deviceCount: number;
  devices: Array<{
    id: string;
    endpoint: string;
    deviceLabel: string;
    lastSuccessAt: string | null;
    lastError: string | null;
  }>;
}

function urlBase64ToUint8Array(base64String: string): Uint8Array<ArrayBuffer> {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = window.atob(base64);
  const buffer = new ArrayBuffer(rawData.length);
  const outputArray = new Uint8Array(buffer);
  for (let i = 0; i < rawData.length; i++) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

export function playSupportChime() {
  if (typeof window === 'undefined') return;
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;
    const playTone = (freq: number, start: number, duration: number) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.001, start);
      gain.gain.exponentialRampToValueAtTime(0.12, start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, start + duration);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + duration);
    };
    playTone(880, now, 0.14);
    playTone(1174.66, now + 0.12, 0.22);
    window.setTimeout(() => {
      ctx.close().catch(() => {});
    }, 500);
  } catch {
    // Ignore autoplay / audio context restrictions
  }
}

interface AdminSupportPwaBarProps {
  soundEnabled: boolean;
  onToggleSound: () => void;
  onPushMessageReceived?: (payload: { url?: string; title?: string; body?: string }) => void;
  onNotificationNavigate?: (url: string) => void;
}

export function AdminSupportPwaBar({
  soundEnabled,
  onToggleSound,
  onPushMessageReceived,
  onNotificationNavigate,
}: AdminSupportPwaBarProps) {
  const { notify } = useToast();
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isStandalone, setIsStandalone] = useState(false);
  const [isIos, setIsIos] = useState(false);
  const [installHelpOpen, setInstallHelpOpen] = useState(false);

  const [pushSupported, setPushSupported] = useState(false);
  const [permission, setPermission] = useState<NotificationPermission | 'unsupported'>('default');
  const [isDeviceSubscribed, setIsDeviceSubscribed] = useState(false);
  const [serverDeviceCount, setServerDeviceCount] = useState(0);
  const [publicKey, setPublicKey] = useState<string>('');
  const [togglingPush, setTogglingPush] = useState(false);
  const [testingPush, setTestingPush] = useState(false);
  const [bannerDismissed, setBannerDismissed] = useState(false);

  // Detect standalone mode, iOS, install prompt (including early pre-hydration capture), and register SW immediately
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const standalone =
      window.matchMedia?.('(display-mode: standalone)').matches ||
      (window.navigator as unknown as { standalone?: boolean }).standalone === true;
    setIsStandalone(standalone);
    setIsIos(/iPad|iPhone|iPod/.test(window.navigator.userAgent));

    const supported = 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
    setPushSupported(supported);
    if ('Notification' in window) {
      setPermission(Notification.permission);
    } else {
      setPermission('unsupported');
    }

    // Register Service Worker immediately on mount so Chrome installability evaluates without waiting for API calls
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('/sw-admin-support.js', { scope: '/' }).catch(() => {});
    }

    // Pick up any beforeinstallprompt captured by <head> before React hydrated
    if (window.__orbitInstallPrompt) {
      setDeferredPrompt(window.__orbitInstallPrompt);
    }

    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      const promptEvent = e as BeforeInstallPromptEvent;
      window.__orbitInstallPrompt = promptEvent;
      setDeferredPrompt(promptEvent);
    };
    const onEarlyPromptReady = () => {
      if (window.__orbitInstallPrompt) {
        setDeferredPrompt(window.__orbitInstallPrompt);
      }
    };
    const onAppInstalled = () => {
      window.__orbitInstallPrompt = null;
      setDeferredPrompt(null);
      setIsStandalone(true);
      notify({
        tone: 'success',
        title: 'Orbit installed!',
        description: 'Open Orbit from your Home Screen and tap Enable Push.',
      });
    };

    window.addEventListener('beforeinstallprompt', onBeforeInstall);
    window.addEventListener('orbit:install-prompt-ready', onEarlyPromptReady);
    window.addEventListener('appinstalled', onAppInstalled);
    window.addEventListener('orbit:app-installed', onAppInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', onBeforeInstall);
      window.removeEventListener('orbit:install-prompt-ready', onEarlyPromptReady);
      window.removeEventListener('appinstalled', onAppInstalled);
      window.removeEventListener('orbit:app-installed', onAppInstalled);
    };
  }, [notify]);

  // Register Service Worker, clear badge on focus, and listen for SW messages
  const syncPushStatus = useCallback(async () => {
    if (typeof window === 'undefined') return;
    try {
      const status = await apiRequest<PushStatusResponse>('/admin/push/status');
      setPublicKey(status.publicKey);
      setServerDeviceCount(status.deviceCount);

      if ('serviceWorker' in navigator && 'PushManager' in window) {
        const reg = await navigator.serviceWorker.register('/sw-admin-support.js', { scope: '/' });
        const existingSub = await reg.pushManager.getSubscription();
        if (existingSub) {
          const matchedOnServer = status.devices.some((d) => d.endpoint === existingSub.endpoint);
          if (!matchedOnServer) {
            // Re-register quietly on server if browser already holds a valid push subscription
            const json = existingSub.toJSON();
            if (json.endpoint && json.keys?.p256dh && json.keys?.auth) {
              await apiRequest('/admin/push/subscribe', {
                method: 'POST',
                body: { endpoint: json.endpoint, keys: json.keys },
              }).catch(() => {});
              setServerDeviceCount((c) => Math.max(1, c));
            }
          }
          setIsDeviceSubscribed(true);
        } else {
          setIsDeviceSubscribed(false);
        }
        reg.active?.postMessage({ type: 'CLEAR_BADGE' });
      }
    } catch {
      // Ignore transient load failures
    }
  }, []);

  useEffect(() => {
    void syncPushStatus();
  }, [syncPushStatus]);

  useEffect(() => {
    if (typeof window === 'undefined' || !('serviceWorker' in navigator)) return;
    const onSwMessage = (event: MessageEvent) => {
      const data = event.data;
      if (!data) return;
      if (data.type === 'ORBIT_PUSH_RECEIVED') {
        onPushMessageReceived?.(data.payload ?? {});
      } else if (data.type === 'ORBIT_OPEN_URL' && typeof data.url === 'string') {
        onNotificationNavigate?.(data.url);
      }
    };
    const onFocus = () => {
      navigator.serviceWorker.controller?.postMessage({ type: 'CLEAR_BADGE' });
      if (typeof navigator.clearAppBadge === 'function') {
        navigator.clearAppBadge().catch(() => {});
      }
    };
    navigator.serviceWorker.addEventListener('message', onSwMessage);
    window.addEventListener('focus', onFocus);
    return () => {
      navigator.serviceWorker.removeEventListener('message', onSwMessage);
      window.removeEventListener('focus', onFocus);
    };
  }, [onPushMessageReceived, onNotificationNavigate]);

  const handleInstallClick = async () => {
    const promptEvent = deferredPrompt || (typeof window !== 'undefined' ? window.__orbitInstallPrompt : null);
    if (promptEvent) {
      try {
        await promptEvent.prompt();
        const choice = await promptEvent.userChoice;
        if (choice.outcome === 'accepted') {
          window.__orbitInstallPrompt = null;
          setDeferredPrompt(null);
        }
        return;
      } catch {
        window.__orbitInstallPrompt = null;
        setDeferredPrompt(null);
      }
    }
    setInstallHelpOpen(true);
  };

  const handleTogglePush = async () => {
    if (togglingPush) return;
    if (isIos && !isStandalone) {
      setInstallHelpOpen(true);
      notify({
        tone: 'info',
        title: 'Add to Home Screen first on iPhone',
        description: 'Apple iOS requires adding Orbit to your Home Screen before enabling push alerts.',
      });
      return;
    }
    if (!pushSupported) {
      notify({
        tone: 'error',
        title: 'Push notifications not supported',
        description: 'Open Orbit in Chrome (Android/Desktop) or install to Home Screen on iOS 16.4+.',
      });
      return;
    }

    setTogglingPush(true);
    try {
      const reg = await navigator.serviceWorker.register('/sw-admin-support.js', { scope: '/' });
      await navigator.serviceWorker.ready;

      if (isDeviceSubscribed) {
        const existing = await reg.pushManager.getSubscription();
        if (existing) {
          const endpoint = existing.endpoint;
          await existing.unsubscribe().catch(() => {});
          await apiRequest('/admin/push/unsubscribe', { method: 'POST', body: { endpoint } }).catch(() => {});
        }
        setIsDeviceSubscribed(false);
        setServerDeviceCount((c) => Math.max(0, c - 1));
        notify({ tone: 'info', title: 'Push alerts turned off on this device' });
        return;
      }

      const perm = await Notification.requestPermission();
      setPermission(perm);
      if (perm !== 'granted') {
        notify({
          tone: 'error',
          title: 'Notification permission blocked',
          description: 'Please allow notifications for databaseorbit.com in your phone/browser settings.',
        });
        return;
      }

      let vapidPub = publicKey;
      if (!vapidPub) {
        const status = await apiRequest<PushStatusResponse>('/admin/push/status');
        vapidPub = status.publicKey;
        setPublicKey(vapidPub);
      }

      let sub = await reg.pushManager.getSubscription();
      if (!sub) {
        sub = await reg.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: urlBase64ToUint8Array(vapidPub),
        });
      }

      const json = sub.toJSON();
      await apiRequest('/admin/push/subscribe', {
        method: 'POST',
        body: {
          endpoint: json.endpoint,
          keys: json.keys,
        },
      });

      setIsDeviceSubscribed(true);
      await syncPushStatus();
      notify({
        tone: 'success',
        title: 'Phone push notifications enabled!',
        description: 'You will now receive instant alerts even when the app is closed or your screen is locked.',
      });
    } catch (err) {
      notify({
        tone: 'error',
        title: 'Could not enable push alerts',
        description: (err as Error).message,
      });
    } finally {
      setTogglingPush(false);
    }
  };

  const handleTestPush = async () => {
    setTestingPush(true);
    try {
      const res = await apiRequest<{ sent: number; failed: number; total: number }>('/admin/push/test', {
        method: 'POST',
      });
      if (res.sent > 0) {
        notify({
          tone: 'success',
          title: `Test push sent to ${res.sent} device${res.sent === 1 ? '' : 's'}`,
          description: 'Check your phone notification shade!',
        });
      } else {
        notify({
          tone: 'info',
          title: 'No subscribed devices yet',
          description: 'Tap Enable Push Alerts first to register this phone.',
        });
      }
    } catch (err) {
      notify({ tone: 'error', title: 'Test push failed', description: (err as Error).message });
    } finally {
      setTestingPush(false);
    }
  };

  return (
    <>
      {/* Compact Action Strip — always accessible on phone & desktop */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-xl border border-[#3978F6]/30 bg-gradient-to-r from-[#0B1526] via-[#0F1E36] to-[#0B1526] px-3.5 py-2.5 text-xs text-white shadow-sm">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#3978F6]/20 text-[#55A6FF]">
            <Smartphone className="h-4 w-4" />
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="font-semibold text-white">Orbit</span>
              {isStandalone ? (
                <Badge tone="green" className="text-[10px]">Installed</Badge>
              ) : (
                <Badge tone="blue" className="text-[10px]">PWA Ready</Badge>
              )}
              {isDeviceSubscribed && (
                <Badge tone="green" className="text-[10px]">
                  Push ON{serverDeviceCount > 1 ? ` · ${serverDeviceCount}` : ''}
                </Badge>
              )}
            </div>
            <p className="truncate text-[11px] text-[#A8B3C5]">
              {isDeviceSubscribed
                ? 'Instant background phone notifications active for all client chats & tickets.'
                : 'Install on your phone & enable push alerts for instant client replies.'}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {!isStandalone && (
            <Button
              size="sm"
              onClick={() => void handleInstallClick()}
              className="h-8 px-2.5 text-[11px]"
            >
              <Download className="h-3.5 w-3.5" /> Install App
            </Button>
          )}

          <Button
            size="sm"
            variant={isDeviceSubscribed ? 'outline' : 'primary'}
            loading={togglingPush}
            onClick={() => void handleTogglePush()}
            className={`h-8 px-2.5 text-[11px] ${
              isDeviceSubscribed
                ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300 hover:bg-emerald-500/20'
                : ''
            }`}
          >
            {isDeviceSubscribed ? (
              <>
                <BellRing className="h-3.5 w-3.5" /> Push ON
              </>
            ) : permission === 'denied' ? (
              <>
                <BellOff className="h-3.5 w-3.5" /> Blocked
              </>
            ) : (
              <>
                <Bell className="h-3.5 w-3.5" /> Enable Push
              </>
            )}
          </Button>

          {isDeviceSubscribed && (
            <Button
              size="sm"
              variant="outline"
              loading={testingPush}
              onClick={() => void handleTestPush()}
              className="h-8 border-[#24344B] bg-white/5 px-2.5 text-[11px] text-slate-200 hover:bg-white/10"
            >
              Test Alert
            </Button>
          )}

          <button
            type="button"
            onClick={onToggleSound}
            title={soundEnabled ? 'Mute live chime' : 'Unmute live chime'}
            aria-label={soundEnabled ? 'Mute live chime' : 'Unmute live chime'}
            className="flex h-8 w-8 items-center justify-center rounded-md border border-[#24344B] bg-white/5 text-slate-300 hover:bg-white/10 hover:text-white"
          >
            {soundEnabled ? <Volume2 className="h-3.5 w-3.5 text-emerald-400" /> : <VolumeX className="h-3.5 w-3.5 text-slate-400" />}
          </button>
        </div>
      </div>

      {/* Subtle iPhone Home Screen tip when on iOS Safari before installing */}
      {isIos && !isStandalone && !bannerDismissed && (
        <div className="flex items-center justify-between gap-2 rounded-lg border border-amber-400/35 bg-amber-500/10 px-3 py-2 text-[11px] text-amber-200">
          <div className="flex items-center gap-2">
            <Share className="h-3.5 w-3.5 shrink-0 text-amber-400" />
            <span>
              <strong>iPhone Tip:</strong> Tap <strong>Share</strong> &rarr; <strong>Add to Home Screen</strong> to install Orbit and unlock iOS Push Notifications.
            </span>
          </div>
          <button
            type="button"
            onClick={() => setBannerDismissed(true)}
            aria-label="Dismiss tip"
            className="p-1 text-amber-300 hover:text-white"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Install Instructions Modal (iOS Safari / Fallback browsers) */}
      <Modal
        open={installHelpOpen}
        onClose={() => setInstallHelpOpen(false)}
        title="Install Orbit on Your Phone"
        description="Add Orbit directly to your phone's Home Screen for 1-tap fast replies and real push notifications."
        maxWidthClassName="max-w-md"
      >
        <div className="space-y-4 text-xs text-slate-700 dark:text-slate-200">
          <div className="rounded-lg border border-slate-200 bg-slate-50 p-3.5 space-y-2 dark:border-[#24344B] dark:bg-[#08111F]">
            <div className="font-semibold text-slate-900 dark:text-white">Android (Chrome / Edge)</div>
            <ol className="list-decimal space-y-1 pl-4 text-slate-600 dark:text-[#A8B3C5]">
              <li>Open <strong className="font-mono">databaseorbit.com/admin/support</strong> in Chrome.</li>
              <li>Tap the <strong>⋮ menu</strong> at top-right &rarr; <strong>Add to Home screen</strong> / <strong>Install app</strong>.</li>
              <li>Open <strong>Orbit</strong> from your phone and tap <strong>Enable Push</strong>.</li>
            </ol>
          </div>

          <div className="rounded-lg border border-slate-200 bg-slate-50 p-3.5 space-y-2 dark:border-[#24344B] dark:bg-[#08111F]">
            <div className="font-semibold text-slate-900 dark:text-white">iPhone / iPad (Safari — iOS 16.4+)</div>
            <ol className="list-decimal space-y-1 pl-4 text-slate-600 dark:text-[#A8B3C5]">
              <li>Open <strong className="font-mono">databaseorbit.com/admin/support</strong> in Safari.</li>
              <li>Tap the <strong>Share</strong> button (<Share className="inline h-3 w-3" />) &rarr; <strong>Add to Home Screen</strong> &rarr; <strong>Add</strong>.</li>
              <li>Launch <strong>Orbit</strong> from your Home Screen and tap <strong>Enable Push</strong> to receive real iOS lock-screen alerts.</li>
            </ol>
          </div>

          <div className="flex items-start gap-2 rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-3 text-[11px] text-emerald-700 dark:text-emerald-300">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
            <span>
              Once installed and Push is enabled, tap <strong>Test Alert</strong> to verify notifications pop up immediately on your phone!
            </span>
          </div>

          <div className="flex justify-end">
            <Button size="sm" onClick={() => setInstallHelpOpen(false)}>
              Got it
            </Button>
          </div>
        </div>
      </Modal>
    </>
  );
}
