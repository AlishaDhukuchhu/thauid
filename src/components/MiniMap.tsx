"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import maplibregl from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import { cellToBoundary } from "h3-js";
import { Box, Map as MapIcon, Satellite } from "lucide-react";
import {
  getStyleForMode,
  getStyleKey,
  type MapViewMode,
} from "@/lib/map-styles";

interface MiniMapProps {
  lat: number;
  lng: number;
  h3Index?: string;
}

const MINI_MODES: readonly { id: MapViewMode; label: string }[] = [
  { id: "street", label: "Street" },
  { id: "3d", label: "3D" },
  { id: "satellite", label: "Satellite" },
] as const;

export default function MiniMap({ lat, lng, h3Index }: MiniMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const currentStyleKeyRef = useRef<string>("street");
  const modeRef = useRef<MapViewMode>("street");
  const [mode, setMode] = useState<MapViewMode>("street");

  const ensureH3Layer = useCallback(
    (map: maplibregl.Map) => {
      if (!h3Index) return;
      try {
        const boundary = cellToBoundary(h3Index, true);
        if (boundary.length === 0) return;
        const closedRing = [...boundary, boundary[0]];
        const isSat = modeRef.current === "satellite";
        const color = isSat ? "#34d399" : "#4f46e5";

        if (!map.getSource("saved-h3-cell")) {
          map.addSource("saved-h3-cell", {
            type: "geojson",
            data: {
              type: "Feature",
              properties: {},
              geometry: {
                type: "Polygon",
                coordinates: [closedRing],
              },
            },
          });
        }
        if (!map.getLayer("saved-h3-fill")) {
          map.addLayer({
            id: "saved-h3-fill",
            type: "fill",
            source: "saved-h3-cell",
            paint: {
              "fill-color": color,
              "fill-opacity": 0.2,
            },
          });
        }
        if (!map.getLayer("saved-h3-line")) {
          map.addLayer({
            id: "saved-h3-line",
            type: "line",
            source: "saved-h3-cell",
            paint: {
              "line-color": color,
              "line-width": 2,
            },
          });
        }
      } catch {
        // Ignore invalid H3 index
      }
    },
    [h3Index]
  );

  useEffect(() => {
    if (!containerRef.current) return;

    const map = new maplibregl.Map({
      container: containerRef.current,
      style: getStyleForMode("street"),
      center: [lng, lat],
      zoom: 16.5,
      pitch: 0,
      maxPitch: 65,
      attributionControl: { compact: true },
    });

    map.addControl(
      new maplibregl.NavigationControl({ showCompass: false, showZoom: true }),
      "top-right"
    );

    const markerEl = document.createElement("div");
    markerEl.className = "flex flex-col items-center";
    markerEl.innerHTML = `
      <div style="width:36px;height:36px;border-radius:9999px;background:#4f46e5;border:3px solid #ffffff;box-shadow:0 8px 20px rgba(15,23,42,0.35);display:flex;align-items:center;justify-content:center;">
        <div style="width:10px;height:10px;border-radius:9999px;background:#10b981;"></div>
      </div>
      <div style="width:3px;height:10px;background:#4338ca;border-radius:0 0 9999px 9999px;margin-top:-2px;"></div>
    `;

    new maplibregl.Marker({ element: markerEl, anchor: "bottom" })
      .setLngLat([lng, lat])
      .addTo(map);

    map.on("style.load", () => {
      ensureH3Layer(map);
    });

    mapRef.current = map;

    return () => {
      map.remove();
      mapRef.current = null;
    };
  }, [lat, lng, ensureH3Layer]);

  const handleSelectMode = (nextMode: MapViewMode) => {
    setMode(nextMode);
    modeRef.current = nextMode;
    const map = mapRef.current;
    if (!map) return;

    const nextKey = getStyleKey(nextMode);
    if (nextKey !== currentStyleKeyRef.current) {
      currentStyleKeyRef.current = nextKey;
      map.setStyle(getStyleForMode(nextMode));
    }

    map.easeTo({
      pitch: nextMode === "3d" ? 58 : 0,
      bearing: nextMode === "3d" ? -16 : 0,
      duration: 600,
      essential: true,
    });
  };

  return (
    <div className="relative h-full w-full">
      <div
        ref={containerRef}
        className="h-full w-full"
        aria-label="Saved gate location map"
      />
      <div
        role="group"
        aria-label="Mini map style"
        className="glass-pill absolute bottom-2.5 left-2.5 z-10 flex items-center gap-0.5 rounded-xl p-0.5"
      >
        {MINI_MODES.map((item) => {
          const active = mode === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => handleSelectMode(item.id)}
              aria-pressed={active}
              className={`flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-semibold transition ${
                active
                  ? "bg-indigo-600 text-white"
                  : "text-slate-700 hover:bg-slate-900/5"
              }`}
            >
              {item.id === "3d" ? (
                <Box className="h-3 w-3" />
              ) : item.id === "satellite" ? (
                <Satellite className="h-3 w-3" />
              ) : (
                <MapIcon className="h-3 w-3" />
              )}
              <span>{item.label}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
