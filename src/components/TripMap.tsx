"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { ExternalLink, MapPin, Navigation, Star } from "lucide-react";
import { buildGoogleMapsSearchUrl, formatMoney } from "@/lib/currency";
import type { CurrencyCode, MapMarkerPoint } from "@/types/trip";

interface GoogleLatLng {
  lat: number;
  lng: number;
}

interface GoogleMapsNamespace {
  maps: {
    Map: new (
      el: HTMLElement,
      opts: Record<string, unknown>
    ) => {
      fitBounds: (bounds: unknown, padding?: number) => void;
      panTo: (pos: GoogleLatLng) => void;
      setZoom: (zoom: number) => void;
    };
    Marker: new (opts: Record<string, unknown>) => {
      setMap: (map: unknown | null) => void;
      addListener: (event: string, cb: () => void) => void;
    };
    Polyline: new (opts: Record<string, unknown>) => {
      setMap: (map: unknown | null) => void;
    };
    InfoWindow: new (opts?: Record<string, unknown>) => {
      setContent: (html: string) => void;
      open: (map: unknown, anchor: unknown) => void;
    };
    LatLngBounds: new () => {
      extend: (pos: GoogleLatLng) => void;
    };
    SymbolPath: {
      CIRCLE: number;
    };
  };
}

declare global {
  interface Window {
    google?: GoogleMapsNamespace;
    gm_authFailure?: () => void;
  }
}

interface TripMapProps {
  center: { lat: number; lng: number };
  destination: string;
  currency: CurrencyCode;
  markers: MapMarkerPoint[];
  selectedMarkerId: string | null;
  onSelectMarker: (id: string) => void;
  showRouteLine?: boolean;
  googleMapsApiKey?: string;
}

let googleMapsScriptPromise: Promise<boolean> | null = null;

function loadGoogleMapsScript(apiKey: string): Promise<boolean> {
  if (typeof window === "undefined") return Promise.resolve(false);
  if (window.google?.maps) return Promise.resolve(true);
  if (googleMapsScriptPromise) return googleMapsScriptPromise;

  googleMapsScriptPromise = new Promise<boolean>((resolve) => {
    const script = document.createElement("script");
    script.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(
      apiKey
    )}&libraries=places`;
    script.async = true;
    script.defer = true;
    script.onload = () => resolve(Boolean(window.google?.maps));
    script.onerror = () => resolve(false);
    document.head.appendChild(script);
  });

  return googleMapsScriptPromise;
}

const CATEGORY_COLORS: Record<MapMarkerPoint["category"], string> = {
  attraction: "#0d9488",
  restaurant: "#ea580c",
  itinerary: "#2563eb",
};

function escapeHtml(text: string): string {
  return text
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function isPlaceholderMapsKey(key: string): boolean {
  const lower = key.toLowerCase();
  return !key || key.includes("...") || lower.includes("your_key") || lower.includes("your_google");
}

export function TripMap({
  center,
  destination,
  currency,
  markers,
  selectedMarkerId,
  onSelectMarker,
  showRouteLine = false,
  googleMapsApiKey,
}: TripMapProps) {
  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const [mapsReady, setMapsReady] = useState(false);
  const [mapsFailed, setMapsFailed] = useState(false);

  const rawApiKey =
    googleMapsApiKey?.trim() ||
    process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY?.trim() ||
    "";
  const apiKey = isPlaceholderMapsKey(rawApiKey) ? "" : rawApiKey;

  useEffect(() => {
    if (!apiKey) return;
    let cancelled = false;

    const prevAuthFailure = window.gm_authFailure;
    window.gm_authFailure = () => {
      if (!cancelled) {
        setMapsReady(false);
        setMapsFailed(true);
      }
      if (typeof prevAuthFailure === "function") {
        prevAuthFailure();
      }
    };

    loadGoogleMapsScript(apiKey).then((ok) => {
      if (cancelled) return;
      if (ok) {
        setMapsReady(true);
        setMapsFailed(false);
      } else {
        setMapsFailed(true);
      }
    });
    return () => {
      cancelled = true;
      window.gm_authFailure = prevAuthFailure;
    };
  }, [apiKey]);

  const activeMarker = useMemo(
    () => markers.find((m) => m.id === selectedMarkerId) ?? markers[0] ?? null,
    [markers, selectedMarkerId]
  );

  // Render live Google Map when API script is ready
  useEffect(() => {
    if (!mapsReady || !mapContainerRef.current || !window.google?.maps) return;
    const gmaps = window.google.maps;

    const map = new gmaps.Map(mapContainerRef.current, {
      center,
      zoom: 13,
      mapTypeControl: false,
      streetViewControl: false,
      fullscreenControl: true,
    });

    const infoWindow = new gmaps.InfoWindow();
    const bounds = new gmaps.LatLngBounds();
    const createdMarkers: Array<{ setMap: (m: unknown | null) => void }> = [];

    markers.forEach((point) => {
      const pos = { lat: point.lat, lng: point.lng };
      bounds.extend(pos);
      const isSelected = point.id === selectedMarkerId;
      const color = CATEGORY_COLORS[point.category];

      const marker = new gmaps.Marker({
        position: pos,
        map,
        title: point.title,
        label: {
          text: point.label,
          color: "#ffffff",
          fontSize: "11px",
          fontWeight: "700",
        },
        icon: {
          path: gmaps.SymbolPath.CIRCLE,
          scale: isSelected ? 14 : 11,
          fillColor: color,
          fillOpacity: 1,
          strokeColor: isSelected ? "#0f172a" : "#ffffff",
          strokeWeight: isSelected ? 3 : 2,
        },
        zIndex: isSelected ? 100 : 10,
      });

      const mapsHref =
        point.googleMapsUrl ??
        buildGoogleMapsSearchUrl(`${point.title} ${destination}`, point.lat, point.lng);

      const content = `<div style="font-family:system-ui,sans-serif;max-width:220px;padding:2px">
        <div style="font-weight:700;font-size:13px;color:#0f172a">${escapeHtml(point.title)}</div>
        ${
          point.subtitle
            ? `<div style="font-size:11px;color:#475569;margin-top:2px">${escapeHtml(point.subtitle)}</div>`
            : ""
        }
        ${
          point.address
            ? `<div style="font-size:11px;color:#64748b;margin-top:4px">${escapeHtml(point.address)}</div>`
            : ""
        }
        <a href="${escapeHtml(mapsHref)}" target="_blank" rel="noopener noreferrer" style="display:inline-block;margin-top:6px;font-size:11px;font-weight:600;color:#0d9488;text-decoration:none">Open in Google Maps →</a>
      </div>`;

      marker.addListener("click", () => {
        onSelectMarker(point.id);
        infoWindow.setContent(content);
        infoWindow.open(map, marker);
      });

      if (isSelected) {
        infoWindow.setContent(content);
        infoWindow.open(map, marker);
      }

      createdMarkers.push(marker);
    });

    let polyline: { setMap: (m: unknown | null) => void } | null = null;
    if (showRouteLine && markers.length > 1) {
      polyline = new gmaps.Polyline({
        path: markers.map((m) => ({ lat: m.lat, lng: m.lng })),
        geodesic: true,
        strokeColor: "#2563eb",
        strokeOpacity: 0.75,
        strokeWeight: 3,
        map,
      });
    }

    if (markers.length > 1) {
      map.fitBounds(bounds, 56);
    } else if (markers.length === 1) {
      map.panTo({ lat: markers[0].lat, lng: markers[0].lng });
      map.setZoom(14);
    }

    return () => {
      createdMarkers.forEach((m) => m.setMap(null));
      polyline?.setMap(null);
    };
  }, [mapsReady, center, destination, markers, selectedMarkerId, showRouteLine, onSelectMarker]);

  // Compute SVG fallback projection coordinates
  const projectedPoints = useMemo(() => {
    if (markers.length === 0) return [];
    const lats = markers.map((m) => m.lat);
    const lngs = markers.map((m) => m.lng);
    const minLat = Math.min(...lats);
    const maxLat = Math.max(...lats);
    const minLng = Math.min(...lngs);
    const maxLng = Math.max(...lngs);
    const latSpan = Math.max(0.012, maxLat - minLat);
    const lngSpan = Math.max(0.012, maxLng - minLng);

    return markers.map((m) => {
      const x = 14 + ((m.lng - minLng) / lngSpan) * 72;
      const y = 84 - ((m.lat - minLat) / latSpan) * 68;
      return { ...m, x, y };
    });
  }, [markers]);

  const useLiveGoogleMap = Boolean(apiKey && mapsReady && !mapsFailed);

  return (
    <div className="flex flex-col rounded-2xl border border-slate-200/90 bg-white shadow-sm overflow-hidden">
      {/* Map Header */}
      <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3 bg-slate-50/70">
        <div className="flex items-center gap-2">
          <Navigation className="h-4 w-4 text-teal-600" />
          <span className="text-sm font-semibold text-slate-800">
            {destination} Map
          </span>
          <span className="rounded-full bg-slate-200/80 px-2 py-0.5 text-[11px] font-medium text-slate-600">
            {markers.length} pins
          </span>
        </div>
        <span
          className={`rounded-full px-2.5 py-0.5 text-[11px] font-medium ${
            useLiveGoogleMap
              ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
              : "bg-amber-50 text-amber-700 border border-amber-200"
          }`}
        >
          {useLiveGoogleMap ? "Google Maps Live" : "Interactive Pin Map"}
        </span>
      </div>

      {/* Map Canvas */}
      <div className="relative h-[380px] lg:h-[440px] w-full bg-slate-100">
        {useLiveGoogleMap ? (
          <div ref={mapContainerRef} className="h-full w-full" />
        ) : (
          <div className="relative h-full w-full overflow-hidden bg-[radial-gradient(circle_at_top_left,_#ecfeff,_#f8fafc_55%,_#eff6ff)]">
            {/* Subtle cartographic grid */}
            <svg
              viewBox="0 0 100 100"
              preserveAspectRatio="none"
              className="absolute inset-0 h-full w-full"
            >
              {[20, 40, 60, 80].map((v) => (
                <g key={v}>
                  <line
                    x1={v}
                    y1={0}
                    x2={v}
                    y2={100}
                    stroke="#cbd5e1"
                    strokeOpacity="0.35"
                    strokeWidth="0.25"
                    strokeDasharray="1 1"
                  />
                  <line
                    x1={0}
                    y1={v}
                    x2={100}
                    y2={v}
                    stroke="#cbd5e1"
                    strokeOpacity="0.35"
                    strokeWidth="0.25"
                    strokeDasharray="1 1"
                  />
                </g>
              ))}

              {/* Route polyline for itinerary mode */}
              {showRouteLine && projectedPoints.length > 1 && (
                <polyline
                  fill="none"
                  stroke="#2563eb"
                  strokeWidth="0.65"
                  strokeDasharray="1.5 1.2"
                  strokeOpacity="0.7"
                  points={projectedPoints.map((p) => `${p.x},${p.y}`).join(" ")}
                />
              )}
            </svg>

            {/* Interactive SVG Pins */}
            {projectedPoints.map((pt) => {
              const isSelected = activeMarker?.id === pt.id;
              const bgClass =
                pt.category === "restaurant"
                  ? "bg-orange-600"
                  : pt.category === "itinerary"
                  ? "bg-blue-600"
                  : "bg-teal-600";

              return (
                <button
                  key={pt.id}
                  type="button"
                  onClick={() => onSelectMarker(pt.id)}
                  style={{ left: `${pt.x}%`, top: `${pt.y}%` }}
                  className={`group absolute -translate-x-1/2 -translate-y-1/2 transition-transform cursor-pointer ${
                    isSelected ? "z-30 scale-125" : "z-10 hover:z-20 hover:scale-110"
                  }`}
                  title={pt.title}
                >
                  <span
                    className={`flex h-7 min-w-7 items-center justify-center rounded-full px-1.5 text-[11px] font-bold text-white shadow-md ring-2 ${
                      isSelected ? "ring-slate-900" : "ring-white"
                    } ${bgClass}`}
                  >
                    {pt.label}
                  </span>
                  <span className="pointer-events-none absolute left-1/2 top-full mt-1 -translate-x-1/2 whitespace-nowrap rounded-md bg-slate-900/90 px-2 py-0.5 text-[10px] font-medium text-white opacity-0 shadow transition group-hover:opacity-100">
                    {pt.title}
                  </span>
                </button>
              );
            })}

            {(!apiKey || mapsFailed) && (
              <div className="absolute left-3 top-3 rounded-lg border border-slate-200/90 bg-white/90 px-2.5 py-1.5 text-[11px] text-slate-600 backdrop-blur-sm shadow-xs">
                {mapsFailed ? (
                  <>
                    Google Maps key rejected — showing pin map fallback. Check{" "}
                    <code className="font-mono font-semibold text-slate-800">
                      NEXT_PUBLIC_GOOGLE_MAPS_API_KEY
                    </code>
                    .
                  </>
                ) : (
                  <>
                    Add a valid{" "}
                    <code className="font-mono font-semibold text-slate-800">
                      NEXT_PUBLIC_GOOGLE_MAPS_API_KEY
                    </code>{" "}
                    for live Google Maps street tiles.
                  </>
                )}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Active Pin Inspector */}
      {activeMarker && (
        <div className="border-t border-slate-100 bg-white p-4">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-slate-900 px-1.5 text-[10px] font-bold text-white">
                  {activeMarker.label}
                </span>
                <h4 className="truncate text-sm font-semibold text-slate-900">
                  {activeMarker.title}
                </h4>
              </div>
              {activeMarker.subtitle && (
                <p className="mt-0.5 text-xs text-slate-500">
                  {activeMarker.subtitle}
                </p>
              )}
              {activeMarker.address && (
                <p className="mt-1 flex items-center gap-1 text-xs text-slate-600">
                  <MapPin className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                  <span className="truncate">{activeMarker.address}</span>
                </p>
              )}
              <div className="mt-2 flex flex-wrap items-center gap-3 text-xs text-slate-600">
                {typeof activeMarker.rating === "number" && (
                  <span className="inline-flex items-center gap-1 font-medium text-amber-600">
                    <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                    {activeMarker.rating.toFixed(1)}
                  </span>
                )}
                {typeof activeMarker.estimatedCost === "number" && (
                  <span className="font-medium text-slate-700">
                    {activeMarker.estimatedCost === 0
                      ? "Free entry"
                      : `Est. ${formatMoney(activeMarker.estimatedCost, currency)}`}
                  </span>
                )}
                <span className="font-mono text-[11px] text-slate-400">
                  {activeMarker.lat.toFixed(4)}, {activeMarker.lng.toFixed(4)}
                </span>
              </div>
            </div>

            <a
              href={
                activeMarker.googleMapsUrl ??
                buildGoogleMapsSearchUrl(
                  `${activeMarker.title} ${destination}`,
                  activeMarker.lat,
                  activeMarker.lng
                )
              }
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-teal-200 bg-teal-50 px-3 py-1.5 text-xs font-semibold text-teal-700 transition hover:bg-teal-100"
            >
              Google Maps
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
          </div>
        </div>
      )}
    </div>
  );
}
