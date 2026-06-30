/**
 * Extract lat/lng from a Google Maps URL when possible.
 * Handles formats:
 *   /@23.1234,72.5678,15z
 *   !3d23.1234!4d72.5678
 *   ll=23.1234,72.5678
 *   q=23.1234,72.5678
 */
function extractCoordsFromUrl(url) {
  if (!url || !url.startsWith('http')) return null;

  // /@lat,lng,zoom
  let m = url.match(/@(-?\d+\.\d+),(-?\d+\.\d+)/);
  if (m) return { lat: parseFloat(m[1]), lng: parseFloat(m[2]) };

  // !3d<lat>!4d<lng>
  m = url.match(/!3d(-?\d+\.\d+)!4d(-?\d+\.\d+)/);
  if (m) return { lat: parseFloat(m[1]), lng: parseFloat(m[2]) };

  // ll=lat,lng
  m = url.match(/[?&]ll=(-?\d+\.\d+),(-?\d+\.\d+)/);
  if (m) return { lat: parseFloat(m[1]), lng: parseFloat(m[2]) };

  // q=lat,lng
  m = url.match(/[?&]q=(-?\d+\.\d+),(-?\d+\.\d+)/);
  if (m) return { lat: parseFloat(m[1]), lng: parseFloat(m[2]) };

  return null;
}

/**
 * Parse court count from strings like:
 *   'B-1', 'B-2 ', 'B-2 , P-3', 'B-2 (Biggest Box in ahmedabad)', 'B-1\n...'
 * Returns the numeric box cricket court count, or null if unparseable.
 */
function parseCourtCount(value) {
  if (!value) return null;
  const str = String(value).trim();
  const m = str.match(/B-?(\d+)/i);
  if (m) return parseInt(m[1], 10);
  // plain number fallback
  const n = parseInt(str, 10);
  return isNaN(n) ? null : n;
}

/**
 * Normalize Excel cell value to a clean string, or null.
 */
function cell(value) {
  if (value === null || value === undefined) return null;
  const s = String(value).trim();
  return s === '' ? null : s;
}

/**
 * Pad a number to 2 digits.
 */
function pad2(n) {
  return String(n).padStart(2, '0');
}

/**
 * Normalize a raw phone string to E.164 (+91XXXXXXXXXX).
 * Handles multiple numbers separated by / or ,  — takes the first one.
 */
function normalizePhone(raw) {
  if (!raw) return null;
  const first = String(raw).split(/[/,&\n]/)[0].trim();
  // already has +91 prefix — return as-is (strip spaces only)
  if (first.startsWith('+91')) return '+91' + first.slice(3).replace(/\D/g, '');
  const digits = first.replace(/\D/g, '');
  if (!digits || digits.length < 7) return null;
  if (digits.length === 10) return `+91${digits}`;
  if (digits.length === 11 && digits.startsWith('0')) return `+91${digits.slice(1)}`;
  if (digits.length === 12 && digits.startsWith('91')) return `+91${digits.slice(2)}`;
  return `+91${digits.slice(-10)}`;
}

/**
 * Take the first name when owner field contains "Name1 / Name2".
 */
function normalizeOwnerName(raw) {
  if (!raw) return null;
  const first = String(raw).split(/[/,]/)[0].trim();
  return first || null;
}

module.exports = { extractCoordsFromUrl, parseCourtCount, cell, pad2, normalizePhone, normalizeOwnerName };
