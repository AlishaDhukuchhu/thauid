import type { StyleSpecification } from "maplibre-gl";

export type MapViewMode = "street" | "3d" | "satellite" | "minimal";

export interface MapModeOption {
  id: MapViewMode;
  label: string;
}

export const MAP_MODE_OPTIONS: readonly MapModeOption[] = [
  { id: "street", label: "Street" },
  { id: "3d", label: "3D" },
  { id: "satellite", label: "Satellite" },
  { id: "minimal", label: "Clean" },
] as const;

export const OPENFREEMAP_LIBERTY_URL =
  "https://tiles.openfreemap.org/styles/liberty";
export const OPENFREEMAP_POSITRON_URL =
  "https://tiles.openfreemap.org/styles/positron";

/**
 * Keyless high-resolution Esri World Imagery + Place/Road Labels overlay.
 * Ideal for spotting exact gates, courtyards, and alleys in Nepal.
 */
export const SATELLITE_STYLE: StyleSpecification = {
  version: 8,
  name: "ThauID Satellite Hybrid",
  sources: {
    "esri-satellite": {
      type: "raster",
      tiles: [
        "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",
      ],
      tileSize: 256,
      maxzoom: 19,
      attribution: "Tiles &copy; Esri &mdash; Maxar, Earthstar Geographics",
    },
    "esri-labels": {
      type: "raster",
      tiles: [
        "https://services.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}",
      ],
      tileSize: 256,
      maxzoom: 19,
    },
  },
  layers: [
    {
      id: "satellite-imagery",
      type: "raster",
      source: "esri-satellite",
      minzoom: 0,
      maxzoom: 22,
    },
    {
      id: "satellite-labels",
      type: "raster",
      source: "esri-labels",
      minzoom: 0,
      maxzoom: 22,
      paint: {
        "raster-opacity": 0.9,
      },
    },
  ],
};

export function getStyleForMode(
  mode: MapViewMode
): string | StyleSpecification {
  switch (mode) {
    case "satellite":
      return SATELLITE_STYLE;
    case "minimal":
      return OPENFREEMAP_POSITRON_URL;
    case "3d":
    case "street":
    default:
      return OPENFREEMAP_LIBERTY_URL;
  }
}

export function getStyleKey(mode: MapViewMode): string {
  // Street and 3D share the same vector style; only pitch/bearing changes
  return mode === "3d" ? "street" : mode;
}
