'use client';

import { useEffect, useRef } from 'react';
import { usePathname } from 'next/navigation';
import { apiRequest } from '../lib/api-client';
import { useAuth } from './providers';

/**
 * Sends authenticated real-time presence heartbeats every 15s and on route changes.
 * Uses server-side IP / edge headers and browser timezone silently without requesting any browser permissions.
 */
export function PresenceTracker() {
  const { user, impersonation } = useAuth();
  const pathname = usePathname();
  const pathRef = useRef(pathname);
  const lastSentAtRef = useRef<number>(0);

  pathRef.current = pathname;

  const sendHeartbeat = async (force = false) => {
    if (!user || impersonation) return;
    const now = Date.now();
    if (!force && now - lastSentAtRef.current < 4000) return;
    lastSentAtRef.current = now;

    const timezone =
      typeof Intl !== 'undefined' ? Intl.DateTimeFormat().resolvedOptions().timeZone : undefined;

    try {
      await apiRequest('/presence/heartbeat', {
        method: 'POST',
        organizationId: null,
        body: {
          path: pathRef.current || '/',
          timezone,
          source: 'TIMEZONE_FALLBACK',
        },
      });
    } catch {
      // Never disturb user flows if a transient heartbeat fails
    }
  };

  useEffect(() => {
    if (!user || impersonation) return;

    // Immediate heartbeat on sign-in
    void sendHeartbeat(true);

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
    };
  }, [user?.id, impersonation]);

  // Send immediate heartbeat whenever the client navigates to a new page
  useEffect(() => {
    if (!user || impersonation) return;
    void sendHeartbeat(true);
  }, [pathname, user?.id, impersonation]);

  return null;
}
