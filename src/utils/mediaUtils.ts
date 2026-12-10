import { useEffect, useState } from 'react';

export interface CompressImageOptions {
  maxSide?: number;
  quality?: number;
}

function loadImageFromBlob(file: File | Blob): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();

    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(img);
    };

    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('Falha ao carregar imagem para compressão.'));
    };

    img.src = objectUrl;
  });
}

function canvasToBlob(
  canvas: HTMLCanvasElement,
  mimeType: string,
  quality: number,
): Promise<Blob | null> {
  return new Promise((resolve) => {
    canvas.toBlob((blob) => resolve(blob), mimeType, quality);
  });
}

/**
 * Scales an image down proportionally so max(width, height) <= maxSide (default 800)
 * and exports it as image/webp (default quality 0.82) with automatic fallback to image/jpeg.
 */
export async function compressImageToBlob(
  file: File | Blob,
  options?: CompressImageOptions,
): Promise<Blob> {
  const maxSide = options?.maxSide ?? 800;
  const quality = options?.quality ?? 0.82;

  const img = await loadImageFromBlob(file);

  const naturalWidth = img.naturalWidth || img.width;
  const naturalHeight = img.naturalHeight || img.height;

  const largestSide = Math.max(naturalWidth, naturalHeight);
  const scale = largestSide > maxSide ? maxSide / largestSide : 1;

  const targetWidth = Math.max(1, Math.round(naturalWidth * scale));
  const targetHeight = Math.max(1, Math.round(naturalHeight * scale));

  const canvas = document.createElement('canvas');
  canvas.width = targetWidth;
  canvas.height = targetHeight;

  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Contexto 2D indisponível para compressão de imagem.');
  }

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, 0, 0, targetWidth, targetHeight);

  const webpBlob = await canvasToBlob(canvas, 'image/webp', quality);
  if (webpBlob && webpBlob.type === 'image/webp') {
    return webpBlob;
  }

  const jpegBlob = await canvasToBlob(canvas, 'image/jpeg', quality);
  if (jpegBlob) {
    return jpegBlob;
  }

  throw new Error('Não foi possível exportar a imagem comprimida.');
}

interface BlobUrlEntry {
  source: Blob;
  url: string;
}

/**
 * Returns `source` directly when it is a string, or manages an ObjectURL
 * lifecycle for a Blob with automatic revocation on change/unmount.
 */
export function useObjectUrl(
  source: string | Blob | null | undefined,
): string | null {
  const [entry, setEntry] = useState<BlobUrlEntry | null>(null);

  useEffect(() => {
    if (!(source instanceof Blob)) {
      return;
    }

    const objectUrl = URL.createObjectURL(source);
    setEntry({ source, url: objectUrl });

    return () => {
      URL.revokeObjectURL(objectUrl);
    };
  }, [source]);

  if (typeof source === 'string') {
    return source;
  }

  if (source instanceof Blob) {
    return entry && entry.source === source ? entry.url : null;
  }

  return null;
}
