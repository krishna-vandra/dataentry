const axios = require("axios");
const config = require("./config");
const { logger } = require("./logger");
const { extractCoordsFromUrl } = require("./utils");

const http = axios.create({
  baseURL: config.BASE_URL,
  headers: {
    Authorization: `Bearer ${config.ACCESS_TOKEN}`,
    "Content-Type": "application/json",
  },
  timeout: 30000,
});

const geocode = axios.create({
  baseURL: config.GEOCODE_BASE_URL,
  headers: {
    Authorization: `Bearer ${config.ACCESS_TOKEN}`,
    "Content-Type": "application/json",
  },
  timeout: 30000,
});

// Log every non-2xx response body for debugging
http.interceptors.response.use(
  (res) => res,
  (err) => {
    const status = err.response?.status;
    const data = JSON.stringify(err.response?.data ?? err.message);
    logger.error(`HTTP ${status}: ${data}`);
    return Promise.reject(err);
  },
);

/**
 * Resolve a venue row to location data.
 *
 * Strategy:
 *   1. If gmapsSearch is a URL with embedded coordinates — use them directly.
 *   2. Search geocode API with: "<gmapsSearch> <place>" (best signal).
 *   3. Fall back to geocode with just <place>.
 *   4. Fall back to geocode with just <gmapsSearch>.
 *
 * Returns null if nothing resolves.
 */
async function resolveLocation(venue) {
  // console.log("🚀 ~ resolveLocation ~ venue:", venue);
  // 1. Try URL coordinate extraction
  // const coords = extractCoordsFromUrl(venue.gmapsSearch);
  // if (coords) {
  //   // We have lat/lng but no address — still call geocode with coords for address fields
  //   try {
  //     const q = `${coords.lat},${coords.lng}`;
  //     const res = await geocode.get(
  //       `/api/geocode/search?q=${encodeURIComponent(q)}`,
  //     );
  //     return parseGeocodeResponse(res.data);
  //   } catch (_) {
  //     // coords known, address fields unknown — return minimal object
  //     return {
  //       latitude: coords.lat,
  //       longitude: coords.lng,
  //       formattedAddress: venue.place || "",
  //       area: "",
  //       city: "",
  //       state: "",
  //       country: "India",
  //       pincode: "",
  //     };
  //   }
  // }

  // 2–4. Text-based geocode queries in priority order
  const queries = [
    [venue.gmapsSearch, venue.place].filter(Boolean).join(" "),
    venue.place,
    venue.gmapsSearch,
  ].filter(Boolean);

  for (const q of queries) {
    try {
      const res = await geocode.get(
        `/api/geocode/search?q=${encodeURIComponent(q)}`,
      );
      const location = parseGeocodeResponse(res.data);
      if (location) return location;
    } catch (_) {
      // try next query
    }
  }

  return null;
}

/**
 * Extract location fields from geocode API response.
 * Adjust field names here if your geocode API uses different keys.
 */
function parseGeocodeResponse(data) {
  // Handle both array and single-object responses
  const item = Array.isArray(data)
    ? data[0]
    : (data?.data ?? data?.results?.[0] ?? data);
  if (!item) return null;

  return {
    latitude: parseFloat(item.lat ?? item.latitude ?? 0),
    longitude: parseFloat(item.lon ?? item.longitude ?? item.lng ?? 0),
    formattedAddress:
      item.display_name ??
      item.formattedAddress ??
      item.formatted_address ??
      "",
    area: item.area ?? item.suburb ?? item.neighbourhood ?? "",
    city: item.city ?? item.town ?? item.village ?? item.address?.city ?? "",
    state: item.state ?? item.address?.state ?? "",
    country: item.country ?? item.address?.country ?? "India",
    pincode: item.postcode ?? item.pincode ?? item.address?.postcode ?? "",
  };
}

/**
 * Create an owner record. Returns the created owner object (with .id).
 */
async function createOwner(name, phone, email) {
  const payload = {
    name: name || 'Owner',
    phone: phone || '+919999999999',
    email: email || undefined,
  };
  // remove email key entirely if absent — backend may reject null
  if (!payload.email) delete payload.email;

  const res = await http.post('/api/v1/admin/owners', payload);
  return res.data?.data ?? res.data;
}

/**
 * Create a venue. Returns the created venue object (with .id).
 */
async function createVenue(venueRow, location, ownerId) {
  const payload = {
    name: `${config.PREFIX}-${venueRow.name}`,
    addressLine: location.formattedAddress || venueRow.place || venueRow.name,
    area: location.area || "",
    city: location.city || "",
    state: location.state || "",
    country: location.country || "India",
    pincode: String(location.pincode || ""),
    latitude: location.latitude,
    longitude: location.longitude,
    images: [],
    ...(ownerId ? { ownerId } : {}),
  };

  console.log("🚀 ~ createVenue ~ payload:", payload);
  const res = await http.post("/api/v1/venues", payload);
  return res.data?.data ?? res.data;
}

/**
 * Create one court for a venue. Returns the created court object (with .id).
 */
async function createCourt(venueId, courtNumber, pricePerSlot) {
  const payload = {
    name: `Court ${courtNumber}`,
    categoryIds: [config.BOX_CRICKET_CATEGORY_ID],
    capacity: String(config.DEFAULT_CAPACITY),
    pricePerSlot: String(pricePerSlot),
    slotDuration: config.DEFAULT_SLOT_DURATION,
  };

  const res = await http.post(`/api/v1/venues/${venueId}/courts`, payload);
  return res.data?.data ?? res.data;
}

/**
 * Bulk-create slots for a court.
 */
async function createBulkSlots(courtId, slots) {
  const res = await http.put(`/api/v1/courts/${courtId}/slots/bulk`, {
    slots,
  });
  return res.data;
}

module.exports = { resolveLocation, createOwner, createVenue, createCourt, createBulkSlots };
