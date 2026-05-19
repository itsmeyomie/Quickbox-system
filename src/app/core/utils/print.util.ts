/** Build absolute tracking URL for QR codes on waybills */
export function trackingUrl(trackingToken: string): string {
  if (typeof window !== 'undefined' && window.location?.origin) {
    return `${window.location.origin}/track/${trackingToken}`;
  }
  return `/track/${trackingToken}`;
}

/** QR image URL (no npm dependency) */
export function qrCodeImageUrl(data: string, size = 120): string {
  return `https://api.qrserver.com/v1/create-qr-code/?size=${size}x${size}&data=${encodeURIComponent(data)}`;
}

/** Code 39–style barcode as inline SVG bars from order number */
export function barcodeSvg(value: string, width = 220, height = 48): string {
  const normalized = value.replace(/[^0-9A-Z\-.]/gi, '').toUpperCase() || '0';
  let hash = 0;
  for (let i = 0; i < normalized.length; i++) {
    hash = (hash * 31 + normalized.charCodeAt(i)) >>> 0;
  }
  const bits: number[] = [];
  for (let i = 0; i < 60; i++) {
    hash = (hash * 1103515245 + 12345) >>> 0;
    bits.push(hash & 1);
  }
  const barWidth = width / bits.length;
  let bars = '';
  bits.forEach((bit, i) => {
    if (bit) {
      const x = i * barWidth;
      bars += `<rect x="${x.toFixed(2)}" y="0" width="${(barWidth * 0.85).toFixed(2)}" height="${height}" fill="#111"/>`;
    }
  });
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-label="Barcode">${bars}</svg>`;
}
