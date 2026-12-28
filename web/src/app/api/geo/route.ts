import { NextRequest, NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';

function safeDecode(raw: string | null): string | null {
  if (!raw) return null;
  try {
    return decodeURIComponent(raw);
  } catch {
    return raw;
  }
}

function parseNum(raw: string | null): number | null {
  if (!raw) return null;
  const n = Number(raw);
  return Number.isFinite(n) ? n : null;
}

/**
 * Returns Vercel / Cloudflare Edge MaxMind geolocation headers for the current visitor/client.
 * Zero external requests; gives enterprise city + postal + coordinates before browser GPS is granted.
 */
export function GET(req: NextRequest) {
  const h = req.headers;
  const countryCode = h.get('x-vercel-ip-country') || h.get('cf-ipcountry') || null;
  const region = safeDecode(h.get('x-vercel-ip-country-region') || h.get('cf-region'));
  const city = safeDecode(h.get('x-vercel-ip-city') || h.get('cf-ipcity'));
  const postalCode = h.get('x-vercel-ip-postal-code') || h.get('cf-postal-code') || null;
  const latitude = parseNum(h.get('x-vercel-ip-latitude') || h.get('cf-iplatitude'));
  const longitude = parseNum(h.get('x-vercel-ip-longitude') || h.get('cf-iplongitude'));

  return NextResponse.json(
    {
      countryCode,
      region,
      city,
      postalCode,
      latitude,
      longitude,
    },
    {
      headers: {
        'Cache-Control': 'no-store, no-cache, must-revalidate',
      },
    },
  );
}
