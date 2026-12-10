'use client';

import { useEffect, useRef } from 'react';
import { usePathname } from 'next/navigation';
import { apiRequest } from '../lib/api-client';
import { useAuth } from './providers';

interface GpsCoords {
  latitude: number;
  longitude: number;
  accuracyMeters: number;
}

/**
 * Sends authenticated real-time presence & location heartbeats every 15s and on route changes.
 * Uses browser Geolocation API when granted, cleanly falling back to server-side IP / edge geolocation.
 */
export function PresenceTracker() {
  const { user } = useAuth();
  const pathname = usePathname();
  const pathRef = useRef(pathname);
  const gpsRef = useRef<GpsCoords | null>(null);
  const lastSentAtRef = useRef<number>(0);

  pathRef.current = pathname;

  const sendHeartbeat = async (force = false) => {
    if (!user) return;
    const now = Date.now();
    if (!force && now - lastSentAtRef.current < 4000) return;
    lastSentAtRef.current = now;

    const timezone =
      typeof Intl !== 'undefined' ? Intl.DateTimeFormat().resolvedOptions().timeZone : undefined;
    const gps = gpsRef.current;

    try {
      await apiRequest('/presence/heartbeat', {
        method: 'POST',
        organizationId: null,
        body: {
          path: pathRef.current || '/',
          timezone,
          ...(gps
            ? {
                latitude: gps.latitude,
                longitude: gps.longitude,
                accuracyMeters: gps.accuracyMeters,
                source: 'BROWSER_GPS',
              }
            : { source: 'TIMEZONE_FALLBACK' }),
        },
      });
    } catch {
      // Never disturb user flows if a transient heartbeat fails
    }
  };

  useEffect(() => {
    if (!user) {
      gpsRef.current = null;
      return;
    }

    // Immediate heartbeat on sign-in
    void sendHeartbeat(true);

    // Optional browser high-accuracy geolocation watch
    let watchId: number | null = null;
    if (typeof navigator !== 'undefined' && 'geolocation' in navigator) {
      try {
        watchId = navigator.geolocation.watchPosition(
          (pos) => {
            gpsRef.current = {
              latitude: pos.coords.latitude,
              longitude: pos.coords.longitude,
              accuracyMeters: pos.coords.accuracy,
            };
            void sendHeartbeat(true);
          },
          () => {
            // Permission denied or unavailable — backend resolves via Edge headers / IP geolocation
          },
          { enableHighAccuracy: false, maximumAge: 60_000, timeout: 10_000 },
        );
      } catch {
        // Ignore geolocation initialization errors
      }
    }

    const interval = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        void sendHeartbeat(true);
      }
    }, 15_000);

    const onVisibility = () => {
      if (document.visibilityState === 'visible') {
        void sendHeartbeat(true);
      }
    };
    document.addEventListener('visibilitychange', onVisibility);

    return () => {
      window.clearInterval(interval);
      document.removeEventListener('visibilitychange', onVisibility);
      if (watchId !== null && typeof navigator !== 'undefined' && 'geolocation' in navigator) {
        navigator.geolocation.clearWatch(watchId);
      }
    };
  }, [user?.id]);

  // Send immediate heartbeat whenever the client navigates to a new page
  useEffect(() => {
    if (!user) return;
    void sendHeartbeat(true);
  }, [pathname, user?.id]);

  return null;
}
