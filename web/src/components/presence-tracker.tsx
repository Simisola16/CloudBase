'use client';

import { useCallback, useEffect, useRef } from 'react';
import { usePathname } from 'next/navigation';
import { apiRequest } from '../lib/api-client';
import { useAuth } from './providers';

const VISITOR_ID_KEY = 'dbo_visitor_id_v1';
const GPS_PROMPTED_SESSION_KEY = 'dbo_gps_prompted_v1';

interface CachedGpsFix {
  latitude: number;
  longitude: number;
  accuracyMeters: number;
  capturedAt: number;
}

interface EdgeGeoSnapshot {
  countryCode?: string | null;
  region?: string | null;
  city?: string | null;
  postalCode?: string | null;
  latitude?: number | null;
  longitude?: number | null;
}

function getOrCreateVisitorId(): string {
  if (typeof window === 'undefined') return '';
  try {
    const existing = window.localStorage.getItem(VISITOR_ID_KEY);
    if (existing && existing.length >= 8) return existing;
    const rand =
      typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
        ? crypto.randomUUID().replace(/-/g, '')
        : `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 12)}`;
    const next = `vis_${rand.slice(0, 28)}`;
    window.localStorage.setItem(VISITOR_ID_KEY, next);
    return next;
  } catch {
    return `vis_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}`;
  }
}

/**
 * Real-time presence & high-precision geolocation tracker for BOTH:
 * 1) Logged-in clients -> POST /presence/heartbeat
 * 2) Anonymous public website visitors -> POST /presence/visitor-heartbeat
 *
 * Combines:
 * - High-accuracy Browser GPS (when granted — ±10m–50m with street/neighborhood reverse geocoding)
 * - Vercel Edge MaxMind Enterprise Geo headers (/api/geo)
 * - Multi-provider Server IP Geo + ISP fallback
 */
export function PresenceTracker() {
  const { user, impersonation } = useAuth();
  const pathname = usePathname();

  const pathRef = useRef(pathname || '/');
  const userRef = useRef(user);
  const impersonationRef = useRef(impersonation);
  const lastAuthSentRef = useRef<number>(0);
  const lastVisitorSentRef = useRef<number>(0);
  const gpsFixRef = useRef<CachedGpsFix | null>(null);
  const edgeGeoRef = useRef<EdgeGeoSnapshot | null>(null);
  const edgeGeoFetchedRef = useRef(false);
  const initialReferrerRef = useRef<string>('');

  pathRef.current = pathname || '/';
  userRef.current = user;
  impersonationRef.current = impersonation;

  const ensureEdgeGeo = useCallback(async () => {
    if (edgeGeoFetchedRef.current || typeof window === 'undefined') return;
    edgeGeoFetchedRef.current = true;
    try {
      const res = await fetch('/api/geo', { cache: 'no-store' });
      if (res.ok) {
        const json = (await res.json()) as EdgeGeoSnapshot;
        if (json && (json.city || json.countryCode || typeof json.latitude === 'number')) {
          edgeGeoRef.current = json;
        }
      }
    } catch {
      // Ignore transient edge geo errors
    }
  }, []);

  const buildLocationPayload = useCallback(() => {
    const timezone =
      typeof Intl !== 'undefined' ? Intl.DateTimeFormat().resolvedOptions().timeZone : undefined;
    const gps = gpsFixRef.current;
    const edgeGeo = edgeGeoRef.current ?? undefined;
    return {
      timezone,
      edgeGeo,
      ...(gps
        ? {
            latitude: gps.latitude,
            longitude: gps.longitude,
            accuracyMeters: gps.accuracyMeters,
            source: 'BROWSER_GPS' as const,
          }
        : {
            source: 'TIMEZONE_FALLBACK' as const,
          }),
    };
  }, []);

  const sendAuthenticatedHeartbeat = useCallback(
    async (force = false) => {
      const currentUser = userRef.current;
      if (!currentUser || impersonationRef.current) return;
      const now = Date.now();
      if (!force && now - lastAuthSentRef.current < 3500) return;
      lastAuthSentRef.current = now;

      await ensureEdgeGeo();
      try {
        await apiRequest('/presence/heartbeat', {
          method: 'POST',
          organizationId: null,
          body: {
            path: pathRef.current || '/',
            ...buildLocationPayload(),
          },
        });
      } catch {
        // Never disturb user flows
      }
    },
    [buildLocationPayload, ensureEdgeGeo],
  );

  const sendVisitorHeartbeat = useCallback(
    async (opts?: { force?: boolean; isNavigation?: boolean }) => {
      if (typeof window === 'undefined') return;
      const currentPath = pathRef.current || '/';
      // Do not track private admin panel browsing as public website visitors
      if (currentPath.startsWith('/admin') || impersonationRef.current) return;
      // Track anonymous visitors on public pages (and unauthenticated auth/signup flows)
      if (userRef.current) return;

      const now = Date.now();
      if (!opts?.force && !opts?.isNavigation && now - lastVisitorSentRef.current < 4000) return;
      lastVisitorSentRef.current = now;

      await ensureEdgeGeo();
      const visitorId = getOrCreateVisitorId();
      if (!visitorId) return;

      const screenSize =
        typeof window.screen !== 'undefined' ? `${window.screen.width}x${window.screen.height}` : undefined;
      const language = typeof navigator !== 'undefined' ? navigator.language : undefined;

      try {
        await apiRequest('/presence/visitor-heartbeat', {
          method: 'POST',
          skipAuthRetry: true,
          organizationId: null,
          body: {
            visitorId,
            path: currentPath,
            referrer: initialReferrerRef.current || undefined,
            screenSize,
            language,
            isNavigation: Boolean(opts?.isNavigation),
            ...buildLocationPayload(),
          },
        });
      } catch {
        // Silent telemetry failure
      }
    },
    [buildLocationPayload, ensureEdgeGeo],
  );

  const captureHighAccuracyGps = useCallback(
    (allowPrompt: boolean) => {
      if (typeof window === 'undefined' || !('geolocation' in navigator)) return;
      // Never prompt for GPS inside /admin/*
      if (!userRef.current && pathRef.current.startsWith('/admin')) return;
      if (impersonationRef.current) return;

      const runGeo = () => {
        navigator.geolocation.getCurrentPosition(
          (pos) => {
            gpsFixRef.current = {
              latitude: pos.coords.latitude,
              longitude: pos.coords.longitude,
              accuracyMeters: Math.round(pos.coords.accuracy || 0),
              capturedAt: Date.now(),
            };
            // Push exact GPS coordinates immediately to backend!
            if (userRef.current) {
              void sendAuthenticatedHeartbeat(true);
            } else {
              void sendVisitorHeartbeat({ force: true });
            }
          },
          () => {
            // Permission denied or GPS unavailable — silently continue with Vercel Edge + IP Geo
          },
          {
            enableHighAccuracy: true,
            timeout: 12_000,
            maximumAge: 60_000,
          },
        );
      };

      const maybeRequest = (state: PermissionState | 'unknown') => {
        if (state === 'granted') {
          runGeo();
          return;
        }
        if (state === 'denied' || !allowPrompt) return;
        try {
          if (window.sessionStorage.getItem(GPS_PROMPTED_SESSION_KEY) === '1') return;
          window.sessionStorage.setItem(GPS_PROMPTED_SESSION_KEY, '1');
        } catch {
          // Continue even if sessionStorage is restricted
        }
        runGeo();
      };

      if (navigator.permissions && typeof navigator.permissions.query === 'function') {
        navigator.permissions
          .query({ name: 'geolocation' as PermissionName })
          .then((status) => maybeRequest(status.state))
          .catch(() => maybeRequest(allowPrompt ? 'prompt' : 'unknown'));
      } else if (allowPrompt) {
        maybeRequest('prompt');
      }
    },
    [sendAuthenticatedHeartbeat, sendVisitorHeartbeat],
  );

  // Capture initial external referrer once + check already-granted GPS + listen for consent accept
  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (document.referrer) {
      initialReferrerRef.current = document.referrer;
    }

    // Silent GPS check if already granted previously
    captureHighAccuracyGps(false);

    // When a visitor clicks Accept on the privacy popup, request exact GPS once
    const onConsentAccepted = () => {
      captureHighAccuracyGps(true);
    };
    window.addEventListener('cb:consent-accepted', onConsentAccepted);

    // Refresh GPS every 90s silently when already granted
    const gpsRefresh = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        captureHighAccuracyGps(false);
      }
    }, 90_000);

    return () => {
      window.removeEventListener('cb:consent-accepted', onConsentAccepted);
      window.clearInterval(gpsRefresh);
    };
  }, [captureHighAccuracyGps]);

  // Authenticated client heartbeat loop + request precise GPS on signed-in dashboard
  useEffect(() => {
    if (!user || impersonation) return;

    void sendAuthenticatedHeartbeat(true);
    // Request high-accuracy GPS once per session for signed-in clients (not admin impersonation)
    if (!pathRef.current.startsWith('/admin')) {
      captureHighAccuracyGps(true);
    }

    const interval = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        void sendAuthenticatedHeartbeat(true);
      }
    }, 15_000);

    const onVisibility = () => {
      if (document.visibilityState === 'visible') {
        void sendAuthenticatedHeartbeat(true);
      }
    };
    document.addEventListener('visibilitychange', onVisibility);

    return () => {
      window.clearInterval(interval);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [user?.id, impersonation, sendAuthenticatedHeartbeat, captureHighAccuracyGps]);

  // Anonymous website visitor heartbeat loop (runs on all public pages while not signed in)
  useEffect(() => {
    if (user || impersonation) return;
    if (pathRef.current.startsWith('/admin')) return;

    void sendVisitorHeartbeat({ force: true });

    const interval = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        void sendVisitorHeartbeat({ force: true });
      }
    }, 15_000);

    const onVisibility = () => {
      if (document.visibilityState === 'visible') {
        void sendVisitorHeartbeat({ force: true });
      }
    };
    document.addEventListener('visibilitychange', onVisibility);

    return () => {
      window.clearInterval(interval);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [user?.id, impersonation, sendVisitorHeartbeat]);

  // Send immediate heartbeat on route changes
  useEffect(() => {
    if (impersonation) return;
    if (user) {
      void sendAuthenticatedHeartbeat(true);
    } else if (!pathname?.startsWith('/admin')) {
      void sendVisitorHeartbeat({ force: true, isNavigation: true });
    }
  }, [pathname, user?.id, impersonation, sendAuthenticatedHeartbeat, sendVisitorHeartbeat]);

  return null;
}
