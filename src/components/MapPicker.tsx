"use client";

import { useEffect, useRef, useState, useCallback } from "react";
import maplibregl from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import { cellToBoundary } from "h3-js";
import {
  Box,
  Crosshair,
  Layers,
  Loader2,
  LocateFixed,
  Map as MapIcon,
  Satellite,
} from "lucide-react";
import { DEFAULT_CENTER, DEFAULT_ZOOM } from "@/lib/municipalities";
import { computeH3Index } from "@/lib/thauid";
import {
  MAP_MODE_OPTIONS,
  getStyleForMode,
  getStyleKey,
  type MapViewMode,
} from "@/lib/map-styles";

const H3_SOURCE_ID = "thauid-h3-cell";

export interface FlyToTarget {
  lng: number;
  lat: number;
  zoom?: number;
  nonce: number;
}

interface MapPickerProps {
  onCenterChange: (coords: { lat: number; lng: number }) => void;
  flyToTarget: FlyToTarget | null;
  sheetExpanded: boolean;
}

function buildH3GeoJson(lat: number, lng: number): GeoJSON.FeatureCollection {
  try {
    const cell = computeH3Index(lat, lng);
    const boundary = cellToBoundary(cell, true); // [lng, lat] pairs
    if (boundary.length > 0) {
      const closedRing = [...boundary, boundary[0]];
      return {
        type: "FeatureCollection",
        features: [
          {
            type: "Feature",
            properties: { h3: cell },
            geometry: {
              type: "Polygon",
              coordinates: [closedRing],
            },
          },
        ],
      };
    }
  } catch {
    // Ignore boundary errors at extreme coordinates
  }
  return { type: "FeatureCollection", features: [] };
}

function renderModeIcon(mode: MapViewMode) {
  switch (mode) {
    case "3d":
      return <Box className="h-3.5 w-3.5" />;
    case "satellite":
      return <Satellite className="h-3.5 w-3.5" />;
    case "minimal":
      return <Layers className="h-3.5 w-3.5" />;
    case "street":
    default:
      return <MapIcon className="h-3.5 w-3.5" />;
  }
}

export default function MapPicker({
  onCenterChange,
  flyToTarget,
  sheetExpanded,
}: MapPickerProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const currentStyleKeyRef = useRef<string>("street");
  const modeRef = useRef<MapViewMode>("street");
  const onCenterChangeRef = useRef(onCenterChange);
  onCenterChangeRef.current = onCenterChange;

  const [mapMode, setMapMode] = useState<MapViewMode>("street");
  const [isMoving, setIsMoving] = useState(false);
  const [mapReady, setMapReady] = useState(false);
  const [locating, setLocating] = useState(false);
  const [geoError, setGeoError] = useState<string | null>(null);

  const ensureH3Overlay = useCallback((map: maplibregl.Map) => {
    const center = map.getCenter();
    const isSat = modeRef.current === "satellite";
    const strokeColor = isSat ? "#34d399" : "#4f46e5";
    const fillColor = isSat ? "#10b981" : "#4f46e5";

    if (!map.getSource(H3_SOURCE_ID)) {
      map.addSource(H3_SOURCE_ID, {
        type: "geojson",
        data: buildH3GeoJson(center.lat, center.lng),
      });
    }

    if (!map.getLayer("thauid-h3-fill")) {
      map.addLayer({
        id: "thauid-h3-fill",
        type: "fill",
        source: H3_SOURCE_ID,
        paint: {
          "fill-color": fillColor,
          "fill-opacity": isSat ? 0.22 : 0.16,
        },
      });
    }

    if (!map.getLayer("thauid-h3-outline")) {
      map.addLayer({
        id: "thauid-h3-outline",
        type: "line",
        source: H3_SOURCE_ID,
        paint: {
          "line-color": strokeColor,
          "line-width": 2.2,
          "line-opacity": 0.9,
        },
      });
    }
  }, []);

  const updateH3Overlay = useCallback((map: maplibregl.Map, lat: number, lng: number) => {
    const source = map.getSource(H3_SOURCE_ID) as maplibregl.GeoJSONSource | undefined;
    if (source) {
      source.setData(buildH3GeoJson(lat, lng));
    }
  }, []);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = new maplibregl.Map({
      container: containerRef.current,
      style: getStyleForMode("street"),
      center: DEFAULT_CENTER,
      zoom: DEFAULT_ZOOM,
      pitch: 0,
      maxPitch: 70,
      attributionControl: { compact: true },
    });

    map.addControl(
      new maplibregl.NavigationControl({ showCompass: true, showZoom: true }),
      "top-right"
    );

    map.on("style.load", () => {
      ensureH3Overlay(map);
      const center = map.getCenter();
      setMapReady(true);
      onCenterChangeRef.current({ lat: center.lat, lng: center.lng });
    });

    map.on("movestart", () => {
      setIsMoving(true);
    });

    map.on("move", () => {
      const center = map.getCenter();
      onCenterChangeRef.current({ lat: center.lat, lng: center.lng });
      updateH3Overlay(map, center.lat, center.lng);
    });

    map.on("moveend", () => {
      setIsMoving(false);
      const center = map.getCenter();
      onCenterChangeRef.current({ lat: center.lat, lng: center.lng });
      updateH3Overlay(map, center.lat, center.lng);
    });

    mapRef.current = map;

    return () => {
      map.remove();
      mapRef.current = null;
    };
  }, [ensureH3Overlay, updateH3Overlay]);

  // Handle map view mode changes (Street / 3D / Satellite / Clean)
  const handleSelectMode = useCallback((nextMode: MapViewMode) => {
    setMapMode(nextMode);
    modeRef.current = nextMode;

    const map = mapRef.current;
    if (!map) return;

    const nextStyleKey = getStyleKey(nextMode);
    if (nextStyleKey !== currentStyleKeyRef.current) {
      currentStyleKeyRef.current = nextStyleKey;
      map.setStyle(getStyleForMode(nextMode));
    }

    if (nextMode === "3d") {
      map.easeTo({
        pitch: 60,
        bearing: -18,
        zoom: Math.max(map.getZoom(), 16),
        duration: 700,
        essential: true,
      });
    } else {
      map.easeTo({
        pitch: 0,
        bearing: 0,
        duration: 500,
        essential: true,
      });
    }
  }, []);

  // Smoothly fly when municipality changes or external target is requested
  useEffect(() => {
    if (!flyToTarget || !mapRef.current) return;
    mapRef.current.flyTo({
      center: [flyToTarget.lng, flyToTarget.lat],
      zoom: flyToTarget.zoom ?? DEFAULT_ZOOM,
      duration: 900,
      essential: true,
    });
  }, [flyToTarget]);

  const handleLocateMe = useCallback(() => {
    setGeoError(null);
    if (typeof navigator === "undefined" || !("geolocation" in navigator)) {
      setGeoError("Geolocation is not supported by this browser.");
      return;
    }

    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (position) => {
        setLocating(false);
        const { latitude, longitude } = position.coords;
        mapRef.current?.flyTo({
          center: [longitude, latitude],
          zoom: 17.5,
          duration: 1000,
          essential: true,
        });
      },
      (err) => {
        setLocating(false);
        if (err.code === err.PERMISSION_DENIED) {
          setGeoError("Location permission denied. Pan the map to pin manually.");
        } else {
          setGeoError("Unable to get GPS lock. Try again or pan the map.");
        }
      },
      {
        enableHighAccuracy: true,
        timeout: 10000,
        maximumAge: 0,
      }
    );
  }, []);

  return (
    <div className="relative h-full w-full overflow-hidden bg-slate-200">
      {/* MapLibre Canvas Container */}
      <div ref={containerRef} className="h-full w-full" aria-label="Interactive Nepal map" />

      {/* Subtle loading veil until vector style is ready */}
      {!mapReady ? (
        <div className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center bg-slate-950/15 backdrop-blur-[2px]">
          <div className="glass-pill flex items-center gap-2 rounded-full px-4 py-2 text-xs font-semibold text-slate-700">
            <Loader2 className="h-3.5 w-3.5 animate-spin text-indigo-600" />
            Loading OpenFreeMap tiles…
          </div>
        </div>
      ) : null}

      {/* Fixed Center Crosshair Pin */}
      <div
        className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center"
        aria-hidden="true"
      >
        <div className="relative flex flex-col items-center">
          {/* Pin Head — lifts slightly while panning */}
          <div
            className={`transition-transform duration-150 ease-out will-change-transform ${
              isMoving ? "-translate-y-3 scale-105" : "-translate-y-1.5 scale-100"
            }`}
          >
            <div className="relative flex h-11 w-11 items-center justify-center rounded-full bg-indigo-600 text-white shadow-lg ring-4 ring-white/90">
              <Crosshair className="h-5 w-5" strokeWidth={2.4} />
            </div>
            {/* Pin stem */}
            <div className="mx-auto -mt-0.5 h-3.5 w-1 rounded-b-full bg-indigo-700" />
          </div>

          {/* Exact Ground Anchor Dot */}
          <div className="relative -mt-1 flex items-center justify-center">
            <span
              className={`absolute h-5 w-5 rounded-full bg-emerald-500/30 transition-opacity duration-150 ${
                isMoving ? "opacity-100 scale-125" : "opacity-60 scale-100"
              }`}
            />
            <span className="h-2.5 w-2.5 rounded-full bg-emerald-500 ring-2 ring-white shadow-sm" />
          </div>
        </div>
      </div>

      {/* Responsive Bottom Map Controls Bar (mobile/tablet above sheet; desktop docked bottom-right) */}
      <div
        className={`pointer-events-none absolute inset-x-3 z-20 mx-auto flex max-w-xl items-end justify-between gap-2 transition-all duration-300 sm:inset-x-4 lg:inset-x-auto lg:right-4 lg:bottom-4 lg:mx-0 lg:max-w-none lg:justify-end lg:gap-2.5 lg:opacity-100 ${
          sheetExpanded
            ? "bottom-24 opacity-0 lg:bottom-4"
            : "bottom-[calc(6.5rem+env(safe-area-inset-bottom,0px))] opacity-100 sm:bottom-28 lg:bottom-4"
        }`}
      >
        {/* Map Mode Switcher (Street / 3D / Satellite / Clean) */}
        <div
          role="group"
          aria-label="Map view style"
          className={`glass-pill no-scrollbar flex min-w-0 max-w-full items-center gap-0.5 overflow-x-auto rounded-2xl p-1 sm:gap-1 ${
            sheetExpanded ? "pointer-events-none lg:pointer-events-auto" : "pointer-events-auto"
          }`}
        >
          {MAP_MODE_OPTIONS.map((option) => {
            const active = mapMode === option.id;
            return (
              <button
                key={option.id}
                type="button"
                onClick={() => handleSelectMode(option.id)}
                aria-pressed={active}
                className={`flex shrink-0 items-center gap-1 rounded-xl px-2 py-1.5 text-[11px] font-semibold transition active:scale-95 sm:gap-1.5 sm:px-2.5 sm:py-2 sm:text-xs ${
                  active
                    ? "bg-indigo-600 text-white shadow-sm"
                    : "text-slate-700 hover:bg-slate-900/5 hover:text-slate-900"
                }`}
              >
                {renderModeIcon(option.id)}
                <span>{option.label}</span>
              </button>
            );
          })}
        </div>

        {/* GPS "Locate Me" Button */}
        <div
          className={`flex shrink-0 flex-col items-end gap-2 ${
            sheetExpanded ? "pointer-events-none lg:pointer-events-auto" : "pointer-events-auto"
          }`}
        >
          {geoError ? (
            <div className="glass-dark max-w-[220px] rounded-xl px-3 py-2 text-[11px] font-medium leading-snug text-slate-100 sm:max-w-[240px]">
              {geoError}
            </div>
          ) : null}

          <button
            type="button"
            onClick={handleLocateMe}
            disabled={locating}
            title="Locate Me via GPS"
            aria-label="Locate Me via GPS"
            className="glass-pill group flex h-10 w-10 items-center justify-center gap-2 rounded-2xl text-xs font-semibold text-slate-800 transition hover:bg-white active:scale-95 disabled:opacity-70 sm:h-11 sm:w-auto sm:px-3.5"
          >
            {locating ? (
              <Loader2 className="h-4 w-4 animate-spin text-indigo-600" />
            ) : (
              <LocateFixed className="h-4 w-4 text-indigo-600 transition-transform group-hover:scale-110" />
            )}
            <span className="hidden sm:inline">Locate Me</span>
          </button>
        </div>
      </div>
    </div>
  );
}
