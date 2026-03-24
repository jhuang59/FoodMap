const axios = require('axios');

const NOMINATIM_BASE = 'https://nominatim.openstreetmap.org/search';
const REQUEST_INTERVAL = 1100; // Nominatim ToS: max 1 req/sec

let lastRequestTime = 0;

async function rateLimitedWait() {
  const now = Date.now();
  const elapsed = now - lastRequestTime;
  if (elapsed < REQUEST_INTERVAL) {
    await new Promise(r => setTimeout(r, REQUEST_INTERVAL - elapsed));
  }
  lastRequestTime = Date.now();
}

/**
 * Geocode a restaurant using its name and city.
 * Returns { lat, lng } or null if not found.
 */
async function geocode({ restaurant_name, city, country }) {
  await rateLimitedWait();

  const q = [restaurant_name, city, country].filter(Boolean).join(', ');

  try {
    const res = await axios.get(NOMINATIM_BASE, {
      params: {
        q,
        format: 'json',
        limit: 1,
        'accept-language': 'zh,en',
      },
      headers: {
        'User-Agent': 'FoodMap/1.0 (food vlogger map tracker)',
      },
      timeout: 8000,
    });

    const results = res.data;
    if (!results || results.length === 0) return null;

    return {
      lat: parseFloat(results[0].lat),
      lng: parseFloat(results[0].lon),
    };
  } catch (err) {
    console.error(`[geocoding] Failed for "${q}":`, err.message);
    return null;
  }
}

module.exports = { geocode };
