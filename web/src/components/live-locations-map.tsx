'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import 'leaflet/dist/leaflet.css';
import type * as LeafletNS from 'leaflet';
import { Crosshair, Layers, Maximize2, Minus, Plus } from 'lucide-react';
import { useTheme } from './providers';

export interface LiveMapClient {
  userId: string;
  name: string;
  email: string;
  presenceStatus: 'ONLINE' | 'IDLE' | 'OFFLINE';
  city: string | null;
  region: string | null;
  country: string | null;
  countryCode: string | null;
  latitude: number | null;
  longitude: number | null;
  locationSource: string | null;
  currentPath: string | null;
}

type MapTileMode = 'auto' | 'dark' | 'light' | 'satellite';

const TILE_CONFIGS: Record<
  Exclude<MapTileMode, 'auto'>,
  {
    url: string;
    overlayUrl?: string;
    attribution: string;
    subdomains?: string;
    maxZoom: number;
    maxNativeZoom?: number;
    bg: string;
  }
> = {
  dark: {
    url: 'https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Base/MapServer/tile/{z}/{y}/{x}',
    overlayUrl:
      'https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Reference/MapServer/tile/{z}/{y}/{x}',
    attribution: '&copy; Esri &mdash; Dark Gray Canvas',
    maxZoom: 18,
    maxNativeZoom: 16,
    bg: '#1D2228',
  },
  light: {
    url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}',
    attribution: '&copy; Esri &mdash; World Street Map',
    maxZoom: 18,
    maxNativeZoom: 18,
    bg: '#E8EFF7',
  },
  satellite: {
    url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
    attribution: '&copy; Esri &mdash; World Imagery',
    maxZoom: 18,
    maxNativeZoom: 18,
    bg: '#081324',
  },
};

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function pinColor(status: LiveMapClient['presenceStatus']): string {
  if (status === 'ONLINE') return '#10B981';
  if (status === 'IDLE') return '#F59E0B';
  return '#64748B';
}

function statusPillLabel(status: LiveMapClient['presenceStatus']): string {
  if (status === 'ONLINE') return 'Online';
  if (status === 'IDLE') return 'Idle';
  return 'Offline';
}

export function LiveLocationsMap({
  clients,
  selectedId,
  focusTrigger,
  onSelect,
}: {
  clients: LiveMapClient[];
  selectedId: string | null;
  focusTrigger: number;
  onSelect: (userId: string) => void;
}) {
  const { theme } = useTheme();
  const [tileMode, setTileMode] = useState<MapTileMode>('auto');
  const [mapReady, setMapReady] = useState(false);

  const containerRef = useRef<HTMLDivElement | null>(null);
  const leafletRef = useRef<typeof LeafletNS | null>(null);
  const mapRef = useRef<LeafletNS.Map | null>(null);
  const tileLayerRef = useRef<LeafletNS.TileLayer | null>(null);
  const overlayTileLayerRef = useRef<LeafletNS.TileLayer | null>(null);
  const markersLayerRef = useRef<LeafletNS.LayerGroup | null>(null);
  const hasAutoFittedRef = useRef(false);
  const onSelectRef = useRef(onSelect);
  onSelectRef.current = onSelect;

  const effectiveStyle: Exclude<MapTileMode, 'auto'> =
    tileMode === 'auto' ? (theme === 'dark' ? 'dark' : 'light') : tileMode;

  const mappable = useMemo(
    () =>
      clients.filter(
        (c): c is LiveMapClient & { latitude: number; longitude: number } =>
          typeof c.latitude === 'number' &&
          Number.isFinite(c.latitude) &&
          typeof c.longitude === 'number' &&
          Number.isFinite(c.longitude),
      ),
    [clients],
  );

  // Slight spiral offset when multiple clients share identical coordinates so pins stay individually clickable
  const positionedClients = useMemo(() => {
    const groups = new Map<string, number>();
    return mappable.map((c) => {
      const key = `${c.latitude.toFixed(3)},${c.longitude.toFixed(3)}`;
      const idx = groups.get(key) ?? 0;
      groups.set(key, idx + 1);
      if (idx === 0) {
        return { client: c, lat: c.latitude, lon: c.longitude };
      }
      const angle = (idx * 2.39996) % (Math.PI * 2);
      const radius = 0.08 * Math.min(idx, 6);
      return {
        client: c,
        lat: Math.max(-82, Math.min(82, c.latitude + Math.sin(angle) * radius)),
        lon: Math.max(-178, Math.min(178, c.longitude + Math.cos(angle) * radius)),
      };
    });
  }, [mappable]);

  // Initialize Leaflet once on client mount
  useEffect(() => {
    let cancelled = false;
    const container = containerRef.current;
    if (!container) return;

    void import('leaflet').then((mod) => {
      if (cancelled || !containerRef.current) return;
      const L = (mod.default ?? mod) as typeof LeafletNS;
      leafletRef.current = L;

      // Guard against React StrictMode remount remnants
      const existing = (containerRef.current as unknown as { _leaflet_id?: number })._leaflet_id;
      if (existing) {
        delete (containerRef.current as unknown as { _leaflet_id?: number })._leaflet_id;
      }

      const map = L.map(containerRef.current, {
        center: [22, 12],
        zoom: 2,
        minZoom: 2,
        maxZoom: 18,
        zoomControl: false,
        worldCopyJump: true,
        attributionControl: true,
      });

      const layerGroup = L.layerGroup().addTo(map);
      mapRef.current = map;
      markersLayerRef.current = layerGroup;
      setMapReady(true);
    });

    return () => {
      cancelled = true;
      setMapReady(false);
      hasAutoFittedRef.current = false;
      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
      }
      tileLayerRef.current = null;
      overlayTileLayerRef.current = null;
      markersLayerRef.current = null;
    };
  }, []);

  // Swap map tile layer cleanly whenever theme or tileMode changes
  useEffect(() => {
    if (!mapReady || !mapRef.current || !leafletRef.current) return;
    const L = leafletRef.current;
    const map = mapRef.current;
    const cfg = TILE_CONFIGS[effectiveStyle];

    if (tileLayerRef.current) {
      map.removeLayer(tileLayerRef.current);
      tileLayerRef.current = null;
    }
    if (overlayTileLayerRef.current) {
      map.removeLayer(overlayTileLayerRef.current);
      overlayTileLayerRef.current = null;
    }

    const layer = L.tileLayer(cfg.url, {
      attribution: cfg.attribution,
      maxZoom: cfg.maxZoom,
      ...(cfg.maxNativeZoom ? { maxNativeZoom: cfg.maxNativeZoom } : {}),
      ...(cfg.subdomains ? { subdomains: cfg.subdomains } : {}),
    });
    layer.addTo(map);
    tileLayerRef.current = layer;

    if (cfg.overlayUrl) {
      const overlay = L.tileLayer(cfg.overlayUrl, {
        maxZoom: cfg.maxZoom,
        ...(cfg.maxNativeZoom ? { maxNativeZoom: cfg.maxNativeZoom } : {}),
      });
      overlay.addTo(map);
      overlayTileLayerRef.current = overlay;
    }
  }, [mapReady, effectiveStyle]);

  // Render & update client pins whenever snapshot or selection updates
  useEffect(() => {
    if (!mapReady || !mapRef.current || !leafletRef.current || !markersLayerRef.current) return;
    const L = leafletRef.current;
    const map = mapRef.current;
    const group = markersLayerRef.current;

    group.clearLayers();

    positionedClients.forEach(({ client, lat, lon }) => {
      const isSelected = client.userId === selectedId;
      const color = pinColor(client.presenceStatus);
      const place = [client.city, client.country].filter(Boolean).join(', ') || 'Active Session';

      const iconHtml = `
        <div class="cb-map-pin-wrap">
          ${client.presenceStatus === 'ONLINE' ? `<span class="cb-map-pin-pulse" style="background:${color};"></span>` : ''}
          ${isSelected ? `<span class="cb-map-pin-ring"></span>` : ''}
          <span class="cb-map-pin-dot" style="background:${color};${isSelected ? 'width:14px;height:14px;' : ''}"></span>
        </div>
      `;

      const icon = L.divIcon({
        className: 'cb-leaflet-div-icon',
        html: iconHtml,
        iconSize: [28, 28],
        iconAnchor: [14, 14],
      });

      const marker = L.marker([lat, lon], {
        icon,
        zIndexOffset: isSelected ? 1000 : client.presenceStatus === 'ONLINE' ? 500 : 100,
      });

      const tooltipHtml = `
        <div style="min-width:130px;">
          <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;font-weight:600;">
            <span>${escapeHtml(client.name)}</span>
            <span style="display:inline-flex;align-items:center;gap:4px;font-size:10px;color:${color};">
              <span style="width:6px;height:6px;border-radius:9999px;background:${color};display:inline-block;"></span>
              ${statusPillLabel(client.presenceStatus)}
            </span>
          </div>
          <div style="opacity:0.8;margin-top:2px;">${escapeHtml(place)}</div>
          ${client.currentPath ? `<div style="font-family:monospace;font-size:10px;color:#55A6FF;margin-top:2px;">${escapeHtml(client.currentPath)}</div>` : ''}
        </div>
      `;

      marker.bindTooltip(tooltipHtml, {
        direction: 'top',
        offset: [0, -12],
        opacity: 1,
        className: 'cb-map-tooltip',
      });

      marker.on('click', () => {
        onSelectRef.current(client.userId);
      });

      marker.addTo(group);
    });

    // Auto-fit once on initial coordinate load
    if (!hasAutoFittedRef.current && positionedClients.length > 0) {
      hasAutoFittedRef.current = true;
      if (positionedClients.length === 1) {
        const only = positionedClients[0];
        map.setView([only.lat, only.lon], 5, { animate: false });
      } else {
        const bounds = L.latLngBounds(positionedClients.map((p) => [p.lat, p.lon] as [number, number]));
        map.fitBounds(bounds, { padding: [56, 56], maxZoom: 6, animate: false });
      }
    }
  }, [mapReady, positionedClients, selectedId]);

  // Smooth flyTo whenever the user explicitly focuses a client (or clicks Locate)
  useEffect(() => {
    if (!mapReady || !mapRef.current || focusTrigger === 0) return;
    const hit = positionedClients.find((p) => p.client.userId === selectedId);
    if (!hit) return;
    mapRef.current.flyTo([hit.lat, hit.lon], Math.max(mapRef.current.getZoom(), 9), {
      duration: 0.9,
      easeLinearity: 0.25,
    });
  }, [focusTrigger, mapReady, positionedClients, selectedId]);

  const handleZoomIn = () => mapRef.current?.zoomIn();
  const handleZoomOut = () => mapRef.current?.zoomOut();

  const handleFitAll = () => {
    const map = mapRef.current;
    const L = leafletRef.current;
    if (!map || !L) return;
    if (positionedClients.length === 0) {
      map.flyTo([22, 12], 2, { duration: 0.7 });
      return;
    }
    if (positionedClients.length === 1) {
      map.flyTo([positionedClients[0].lat, positionedClients[0].lon], 5, { duration: 0.8 });
      return;
    }
    const bounds = L.latLngBounds(positionedClients.map((p) => [p.lat, p.lon] as [number, number]));
    map.flyToBounds(bounds, { padding: [56, 56], maxZoom: 6, duration: 0.8 });
  };

  const handleFocusSelected = () => {
    const map = mapRef.current;
    if (!map) return;
    const hit = positionedClients.find((p) => p.client.userId === selectedId);
    if (!hit) {
      handleFitAll();
      return;
    }
    map.flyTo([hit.lat, hit.lon], 11, { duration: 0.9 });
  };

  const selectedHasCoords = positionedClients.some((p) => p.client.userId === selectedId);

  return (
    <div
      className="relative h-[400px] w-full overflow-hidden rounded-b-xl sm:h-[490px] lg:h-[540px]"
      style={{ backgroundColor: TILE_CONFIGS[effectiveStyle].bg }}
    >
      <div ref={containerRef} className="cb-leaflet-container h-full w-full" />

      {/* Floating Legend Pill (Top-Left) */}
      <div className="pointer-events-none absolute left-3 top-3 z-[400] flex flex-wrap items-center gap-2">
        <div className="pointer-events-auto inline-flex items-center gap-3 rounded-lg border border-slate-200/80 bg-white/88 px-3 py-1.5 text-[11px] font-medium text-slate-700 shadow-sm backdrop-blur-md dark:border-[#24344B] dark:bg-[#0B1526]/88 dark:text-slate-200">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-emerald-500 shadow-[0_0_8px_#10B981]" />
            Online
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-amber-500" />
            Idle
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-slate-400" />
            Offline
          </span>
        </div>
      </div>

      {/* Floating Map Controls (Top-Right) */}
      <div className="absolute right-3 top-3 z-[400] flex flex-col items-end gap-2">
        {/* Map Layer Switcher */}
        <div className="inline-flex items-center gap-0.5 rounded-lg border border-slate-200/80 bg-white/90 p-1 text-[11px] shadow-sm backdrop-blur-md dark:border-[#24344B] dark:bg-[#0B1526]/90">
          <Layers className="mx-1.5 h-3.5 w-3.5 text-slate-400" />
          {(
            [
              { id: 'dark', label: 'Dark' },
              { id: 'light', label: 'Light' },
              { id: 'satellite', label: 'Satellite' },
            ] as const
          ).map((mode) => {
            const active = effectiveStyle === mode.id;
            return (
              <button
                key={mode.id}
                type="button"
                onClick={() => setTileMode(mode.id)}
                className={`rounded-md px-2 py-1 font-medium transition-colors ${
                  active
                    ? 'bg-[#3978F6] text-white shadow-xs'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-[#A8B3C5] dark:hover:bg-[#16263E] dark:hover:text-white'
                }`}
              >
                {mode.label}
              </button>
            );
          })}
        </div>

        {/* Zoom & Focus Buttons */}
        <div className="flex flex-col overflow-hidden rounded-lg border border-slate-200/80 bg-white/90 shadow-sm backdrop-blur-md dark:border-[#24344B] dark:bg-[#0B1526]/90">
          <button
            type="button"
            onClick={handleZoomIn}
            title="Zoom in"
            aria-label="Zoom in"
            className="flex h-8 w-8 items-center justify-center border-b border-slate-200/80 text-slate-700 transition-colors hover:bg-slate-100 dark:border-[#24344B] dark:text-slate-200 dark:hover:bg-[#16263E]"
          >
            <Plus className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={handleZoomOut}
            title="Zoom out"
            aria-label="Zoom out"
            className="flex h-8 w-8 items-center justify-center border-b border-slate-200/80 text-slate-700 transition-colors hover:bg-slate-100 dark:border-[#24344B] dark:text-slate-200 dark:hover:bg-[#16263E]"
          >
            <Minus className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={handleFitAll}
            title="Fit all active pins"
            aria-label="Fit all active pins"
            className="flex h-8 w-8 items-center justify-center border-b border-slate-200/80 text-slate-700 transition-colors hover:bg-slate-100 dark:border-[#24344B] dark:text-slate-200 dark:hover:bg-[#16263E]"
          >
            <Maximize2 className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={handleFocusSelected}
            disabled={!selectedHasCoords}
            title={selectedHasCoords ? 'Zoom to selected client' : 'Selected client has no coordinates'}
            aria-label="Zoom to selected client"
            className="flex h-8 w-8 items-center justify-center text-[#3978F6] transition-colors hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-40 dark:text-[#55A6FF] dark:hover:bg-[#16263E]"
          >
            <Crosshair className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Empty Coordinate State Overlay */}
      {mapReady && positionedClients.length === 0 && (
        <div className="pointer-events-none absolute inset-x-0 bottom-5 z-[400] flex justify-center px-4">
          <div className="rounded-lg border border-slate-200/80 bg-white/92 px-4 py-2 text-center text-xs text-slate-600 shadow-lg backdrop-blur-md dark:border-[#24344B] dark:bg-[#0B1526]/92 dark:text-[#A8B3C5]">
            No client coordinates reported yet — pins appear automatically as clients sign in.
          </div>
        </div>
      )}
    </div>
  );
}
