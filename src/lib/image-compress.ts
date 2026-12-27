export interface CompressedImageResult {
  blob: Blob;
  previewUrl: string;
  width: number;
  height: number;
  sizeBytes: number;
  mimeType: string;
}

const MAX_WIDTH = 800;
const TARGET_MAX_BYTES = 105 * 1024; // ~100KB target

function canvasToBlob(
  canvas: HTMLCanvasElement,
  type: string,
  quality: number
): Promise<Blob | null> {
  return new Promise((resolve) => {
    canvas.toBlob((blob) => resolve(blob), type, quality);
  });
}

function loadImageFromFile(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error("Could not decode image file."));
    };
    img.src = objectUrl;
  });
}

/**
 * Resizes an image to max width 800px via HTML5 Canvas and converts to WebP (~100KB).
 * Falls back to JPEG only if the browser does not support WebP canvas encoding.
 */
export async function compressGatePhoto(file: File): Promise<CompressedImageResult> {
  const img = await loadImageFromFile(file);

  const scale = img.naturalWidth > MAX_WIDTH ? MAX_WIDTH / img.naturalWidth : 1;
  const width = Math.max(1, Math.round(img.naturalWidth * scale));
  const height = Math.max(1, Math.round(img.naturalHeight * scale));

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;

  const ctx = canvas.getContext("2d");
  if (!ctx) {
    throw new Error("Canvas 2D context unavailable.");
  }

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(img, 0, 0, width, height);

  // Try WebP first with iterative quality steps to stay near ~100KB
  const qualities = [0.82, 0.72, 0.62, 0.52, 0.42];
  let bestBlob: Blob | null = null;

  for (const q of qualities) {
    const candidate = await canvasToBlob(canvas, "image/webp", q);
    if (!candidate) break;
    bestBlob = candidate;
    if (candidate.size <= TARGET_MAX_BYTES) {
      break;
    }
  }

  // Fallback for older browsers without WebP encoding support
  if (!bestBlob || bestBlob.type !== "image/webp") {
    for (const q of qualities) {
      const candidate = await canvasToBlob(canvas, "image/jpeg", q);
      if (!candidate) break;
      bestBlob = candidate;
      if (candidate.size <= TARGET_MAX_BYTES) {
        break;
      }
    }
  }

  if (!bestBlob) {
    throw new Error("Failed to compress image.");
  }

  return {
    blob: bestBlob,
    previewUrl: URL.createObjectURL(bestBlob),
    width,
    height,
    sizeBytes: bestBlob.size,
    mimeType: bestBlob.type || "image/webp",
  };
}

export function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      if (typeof reader.result === "string") {
        resolve(reader.result);
      } else {
        reject(new Error("Failed to encode media."));
      }
    };
    reader.onerror = () => reject(new Error("Failed to read media."));
    reader.readAsDataURL(blob);
  });
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  return `${Math.round(bytes / 1024)} KB`;
}
