'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import 'leaflet/dist/leaflet.css';
import type * as LeafletNS from 'leaflet';
import { Crosshair, Layers, Maximize2, Minus, Plus } from 'lucide-react';
import { useTheme } from './providers';

export interface LiveMapPin {
  id: string;
  kind: 'client' | 'visitor';
  name: string;
  subtitle: string;
  presenceStatus: 'ONLINE' | 'IDLE' | 'OFFLINE';
  district: string | null;
  city: string | null;
  region: string | null;
  country: string | null;
  countryCode: string | null;
  latitude: number | null;
  longitude: number | null;
  locationSource: string | null;
  accuracyMeters: number | null;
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

function pinColor(kind: 'client' | 'visitor', status: LiveMapPin['presenceStatus']): string {
  if (kind === 'visitor') {
    if (status === 'ONLINE') return '#8B5CF6';
    if (status === 'IDLE') return '#06B6D4';
    return '#6366F1';
  }
  if (status === 'ONLINE') return '#10B981';
  if (status === 'IDLE') return '#F59E0B';
  return '#64748B';
}

function statusPillLabel(kind: 'client' | 'visitor', status: LiveMapPin['presenceStatus']): string {
  const prefix = kind === 'visitor' ? 'Visitor · ' : '';
  if (status === 'ONLINE') return `${prefix}Online`;
  if (status === 'IDLE') return `${prefix}Idle`;
  return `${prefix}Recent`;
}

function sourceTag(src: string | null, accuracyMeters: number | null): string {
  if (src === 'BROWSER_GPS') return accuracyMeters ? `GPS ±${Math.round(accuracyMeters)}m` : 'Exact GPS';
  if (src === 'EDGE_HEADER') return 'Edge Geo';
  if (src === 'IP_GEO') return 'IP Approx';
  return '';
}

export function LiveLocationsMap({
  pins,
  selectedId,
  focusTrigger,
  onSelect,
}: {
  pins: LiveMapPin[];
  selectedId: string | null;
  focusTrigger: number;
  onSelect: (id: string) => void;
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
  const accuracyCircleRef = useRef<LeafletNS.Circle | null>(null);
  const hasAutoFittedRef = useRef(false);
  const onSelectRef = useRef(onSelect);
  onSelectRef.current = onSelect;

  const effectiveStyle: Exclude<MapTileMode, 'auto'> =
    tileMode === 'auto' ? (theme === 'dark' ? 'dark' : 'light') : tileMode;

  const mappable = useMemo(
    () =>
      pins.filter(
        (c): c is LiveMapPin & { latitude: number; longitude: number } =>
          typeof c.latitude === 'number' &&
          Number.isFinite(c.latitude) &&
          typeof c.longitude === 'number' &&
          Number.isFinite(c.longitude),
      ),
    [pins],
  );

  // Slight spiral offset ONLY for overlapping IP-level pins (never offset exact GPS pins!)
  const positionedPins = useMemo(() => {
    const groups = new Map<string, number>();
    return mappable.map((pin) => {
      if (pin.locationSource === 'BROWSER_GPS') {
        return { pin, lat: pin.latitude, lon: pin.longitude };
      }
      const key = `${pin.latitude.toFixed(3)},${pin.longitude.toFixed(3)}`;
      const idx = groups.get(key) ?? 0;
      groups.set(key, idx + 1);
      if (idx === 0) {
        return { pin, lat: pin.latitude, lon: pin.longitude };
      }
      const angle = (idx * 2.39996) % (Math.PI * 2);
      const radius = 0.04 * Math.min(idx, 6);
      return {
        pin,
        lat: Math.max(-82, Math.min(82, pin.latitude + Math.sin(angle) * radius)),
        lon: Math.max(-178, Math.min(178, pin.longitude + Math.cos(angle) * radius)),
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
      accuracyCircleRef.current = null;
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

  // Render & update client + visitor pins and GPS accuracy ring
  useEffect(() => {
    if (!mapReady || !mapRef.current || !leafletRef.current || !markersLayerRef.current) return;
    const L = leafletRef.current;
    const map = mapRef.current;
    const group = markersLayerRef.current;

    group.clearLayers();
    if (accuracyCircleRef.current) {
      map.removeLayer(accuracyCircleRef.current);
      accuracyCircleRef.current = null;
    }

    positionedPins.forEach(({ pin, lat, lon }) => {
      const isSelected = pin.id === selectedId;
      const color = pinColor(pin.kind, pin.presenceStatus);
      const place =
        [pin.district, pin.city, pin.country].filter(Boolean).join(', ') || 'Active Session';
      const src = sourceTag(pin.locationSource, pin.accuracyMeters);

      const iconHtml = `
        <div class="cb-map-pin-wrap">
          ${pin.presenceStatus === 'ONLINE' ? `<span class="cb-map-pin-pulse" style="background:${color};"></span>` : ''}
          ${isSelected ? `<span class="cb-map-pin-ring" style="border-color:${color};"></span>` : ''}
          <span class="cb-map-pin-dot" style="background:${color};${isSelected ? 'width:14px;height:14px;' : ''}${pin.kind === 'visitor' ? 'border-radius:4px;transform:translate(-50%,-50%) rotate(45deg);' : ''}"></span>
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
        zIndexOffset: isSelected
          ? 1000
          : pin.presenceStatus === 'ONLINE'
            ? pin.kind === 'visitor'
              ? 600
              : 500
            : 100,
      });

      const tooltipHtml = `
        <div style="min-width:155px;">
          <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;font-weight:600;">
            <span>${escapeHtml(pin.name)}</span>
            <span style="display:inline-flex;align-items:center;gap:4px;font-size:10px;color:${color};">
              <span style="width:6px;height:6px;border-radius:9999px;background:${color};display:inline-block;"></span>
              ${statusPillLabel(pin.kind, pin.presenceStatus)}
            </span>
          </div>
          <div style="opacity:0.85;margin-top:2px;">${escapeHtml(place)}</div>
          <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-top:3px;">
            ${pin.currentPath ? `<span style="font-family:monospace;font-size:10px;color:#55A6FF;">${escapeHtml(pin.currentPath)}</span>` : '<span></span>'}
            ${src ? `<span style="font-size:9px;padding:1px 5px;border-radius:4px;background:rgba(57,120,246,0.2);color:${pin.locationSource === 'BROWSER_GPS' ? '#34D399' : '#93C5FD'};">${escapeHtml(src)}</span>` : ''}
          </div>
        </div>
      `;

      marker.bindTooltip(tooltipHtml, {
        direction: 'top',
        offset: [0, -12],
        opacity: 1,
        className: 'cb-map-tooltip',
      });

      marker.on('click', () => {
        onSelectRef.current(pin.id);
      });

      marker.addTo(group);

      // Draw true GPS accuracy radius circle around the selected GPS-pinned user
      if (isSelected && pin.locationSource === 'BROWSER_GPS' && pin.accuracyMeters && pin.accuracyMeters > 0) {
        const radius = Math.min(Math.max(pin.accuracyMeters, 15), 2500);
        accuracyCircleRef.current = L.circle([lat, lon], {
          radius,
          color,
          fillColor: color,
          fillOpacity: 0.14,
          weight: 1.5,
          dashArray: '4 4',
        }).addTo(map);
      }
    });

    if (!hasAutoFittedRef.current && positionedPins.length > 0) {
      hasAutoFittedRef.current = true;
      if (positionedPins.length === 1) {
        const only = positionedPins[0];
        map.setView([only.lat, only.lon], only.pin.locationSource === 'BROWSER_GPS' ? 13 : 6, { animate: false });
      } else {
        const bounds = L.latLngBounds(positionedPins.map((p) => [p.lat, p.lon] as [number, number]));
        map.fitBounds(bounds, { padding: [56, 56], maxZoom: 11, animate: false });
      }
    }
  }, [mapReady, positionedPins, selectedId]);

  // Smooth flyTo whenever the admin explicitly focuses a client or visitor
  useEffect(() => {
    if (!mapReady || !mapRef.current || focusTrigger === 0) return;
    const hit = positionedPins.find((p) => p.pin.id === selectedId);
    if (!hit) return;
    const targetZoom = hit.pin.locationSource === 'BROWSER_GPS' ? 15 : 10;
    mapRef.current.flyTo([hit.lat, hit.lon], Math.max(mapRef.current.getZoom(), targetZoom), {
      duration: 0.9,
      easeLinearity: 0.25,
    });
  }, [focusTrigger, mapReady, positionedPins, selectedId]);

  const handleZoomIn = () => mapRef.current?.zoomIn();
  const handleZoomOut = () => mapRef.current?.zoomOut();

  const handleFitAll = () => {
    const map = mapRef.current;
    const L = leafletRef.current;
    if (!map || !L) return;
    if (positionedPins.length === 0) {
      map.flyTo([22, 12], 2, { duration: 0.7 });
      return;
    }
    if (positionedPins.length === 1) {
      const only = positionedPins[0];
      map.flyTo([only.lat, only.lon], only.pin.locationSource === 'BROWSER_GPS' ? 14 : 6, { duration: 0.8 });
      return;
    }
    const bounds = L.latLngBounds(positionedPins.map((p) => [p.lat, p.lon] as [number, number]));
    map.flyToBounds(bounds, { padding: [56, 56], maxZoom: 11, duration: 0.8 });
  };

  const handleFocusSelected = () => {
    const map = mapRef.current;
    if (!map) return;
    const hit = positionedPins.find((p) => p.pin.id === selectedId);
    if (!hit) {
      handleFitAll();
      return;
    }
    map.flyTo([hit.lat, hit.lon], hit.pin.locationSource === 'BROWSER_GPS' ? 15 : 11, { duration: 0.9 });
  };

  const selectedHasCoords = positionedPins.some((p) => p.pin.id === selectedId);

  return (
    <div
      className="relative h-[400px] w-full overflow-hidden rounded-b-xl sm:h-[490px] lg:h-[540px]"
      style={{ backgroundColor: TILE_CONFIGS[effectiveStyle].bg }}
    >
      <div ref={containerRef} className="cb-leaflet-container h-full w-full" />

      {/* Floating Legend Pill (Top-Left) */}
      <div className="pointer-events-none absolute left-3 top-3 z-[400] flex flex-wrap items-center gap-2">
        <div className="pointer-events-auto inline-flex flex-wrap items-center gap-3 rounded-lg border border-slate-200/80 bg-white/88 px-3 py-1.5 text-[11px] font-medium text-slate-700 shadow-sm backdrop-blur-md dark:border-[#24344B] dark:bg-[#0B1526]/88 dark:text-slate-200">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-emerald-500 shadow-[0_0_8px_#10B981]" />
            Client
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rotate-45 rounded-[2px] bg-violet-500 shadow-[0_0_8px_#8B5CF6]" />
            Visitor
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
            title={selectedHasCoords ? 'Zoom to selected pin' : 'Selected item has no coordinates'}
            aria-label="Zoom to selected pin"
            className="flex h-8 w-8 items-center justify-center text-[#3978F6] transition-colors hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-40 dark:text-[#55A6FF] dark:hover:bg-[#16263E]"
          >
            <Crosshair className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {mapReady && positionedPins.length === 0 && (
        <div className="pointer-events-none absolute inset-x-0 bottom-5 z-[400] flex justify-center px-4">
          <div className="rounded-lg border border-slate-200/80 bg-white/92 px-4 py-2 text-center text-xs text-slate-600 shadow-lg backdrop-blur-md dark:border-[#24344B] dark:bg-[#0B1526]/92 dark:text-[#A8B3C5]">
            No coordinates reported yet — pins appear automatically as visitors browse or clients sign in.
          </div>
        </div>
      )}
    </div>
  );
}
