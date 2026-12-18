const crypto = require('crypto');
const fs = require('fs');
const http = require('http');
const https = require('https');
const os = require('os');
const path = require('path');

const ROOT = __dirname;
const DIST_DIR = path.join(ROOT, 'client', 'dist');
const PUBLIC_DIR = fs.existsSync(path.join(DIST_DIR, 'index.html')) ? DIST_DIR : path.join(ROOT, 'public');
const STORE_PATH = path.join(ROOT, 'heart_store.json');
const USER_AGENT = 'HEART-Hospitality-Platform/2.2';

function loadDotenv() {
  const envPath = path.join(ROOT, '.env');
  if (!fs.existsSync(envPath)) return;
  for (const raw of fs.readFileSync(envPath, 'utf8').split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || line.startsWith('#') || !line.includes('=')) continue;
    const idx = line.indexOf('=');
    const k = line.slice(0, idx).trim();
    const v = line.slice(idx + 1).trim().replace(/^["']|["']$/g, '');
    if (!(k in process.env)) process.env[k] = v;
  }
}

function getLanUrls(port) {
  const preferred = [];
  const other = [];
  const nets = os.networkInterfaces();
  for (const name of Object.keys(nets)) {
    for (const iface of nets[name] || []) {
      if (iface.family === 'IPv4' && !iface.internal) {
        const url = `http://${iface.address}:${port}`;
        // Prioritize standard Mobile Hotspot / Wi-Fi LAN ranges (192.168.x.x, 10.x.x.x, 172.16-31.x.x)
        if (/^(192\.168\.|10\.|172\.(1[6-9]|2\d|3[01])\.)/.test(iface.address)) {
          preferred.push({ name, url });
        } else {
          other.push({ name, url });
        }
      }
    }
  }
  return [...preferred, ...other].map((x) => x.url);
}

function hashPassword(password, salt = crypto.randomBytes(16).toString('hex')) {
  const digest = crypto.pbkdf2Sync(password, salt, 120000, 32, 'sha256').toString('hex');
  return `${salt}$${digest}`;
}

function verifyPassword(password, stored) {
  const [salt, digest] = String(stored || '').split('$');
  if (!salt || !digest) return false;
  const candidate = crypto.pbkdf2Sync(password, salt, 120000, 32, 'sha256').toString('hex');
  return crypto.timingSafeEqual(Buffer.from(candidate), Buffer.from(digest));
}

function loadStore() {
  if (fs.existsSync(STORE_PATH)) {
    try {
      const parsed = JSON.parse(fs.readFileSync(STORE_PATH, 'utf8'));
      // Normalize legacy user fields cleanly
      for (const u of parsed.users || []) {
        if (!Array.isArray(u.favorites)) u.favorites = [];
        if (!u.student_verification_status) {
          u.student_verification_status = u.student_verified ? 'verified' : 'unverified';
        }
        if (u.student_id_number === undefined) u.student_id_number = '';
        if (u.student_id_image === undefined) u.student_id_image = '';
        if (u.last_search_city === undefined) u.last_search_city = u.city || '';
      }
      if (!Array.isArray(parsed.memories)) parsed.memories = [];
      if (!Array.isArray(parsed.groups)) parsed.groups = [];
      if (!Array.isArray(parsed.safety_reports)) parsed.safety_reports = [];
      if (!Array.isArray(parsed.wallet_ledger)) parsed.wallet_ledger = [];
      if (!Array.isArray(parsed.circles)) parsed.circles = [];
      if (!Array.isArray(parsed.opentables)) parsed.opentables = [];
      if (!parsed.menus || typeof parsed.menus !== 'object') parsed.menus = {};
      if (!Array.isArray(parsed.waitlists)) parsed.waitlists = [];
      if (!Array.isArray(parsed.giftcards)) parsed.giftcards = [];
      if (!Array.isArray(parsed.memberships)) parsed.memberships = [];
      if (!Array.isArray(parsed.lostfound)) parsed.lostfound = [];
      if (!Array.isArray(parsed.letters)) parsed.letters = [];
      if (!Array.isArray(parsed.registry)) parsed.registry = [];
      if (!Array.isArray(parsed.ruh_memories)) parsed.ruh_memories = [];
      if (!Array.isArray(parsed.capsules)) parsed.capsules = [];
      if (!Array.isArray(parsed.acts_of_love)) parsed.acts_of_love = [];
      if (!Array.isArray(parsed.chapters)) parsed.chapters = [];
      if (!Array.isArray(parsed.treasure_claims)) parsed.treasure_claims = [];
      if (!Array.isArray(parsed.live_events)) parsed.live_events = [];
      if (!Array.isArray(parsed.ai_conversations)) parsed.ai_conversations = [];
      if (!Array.isArray(parsed.event_plans)) parsed.event_plans = [];
      if (!Array.isArray(parsed.catalog_addons)) {
        parsed.catalog_addons = [
          { id: 'roses', name: 'Artisan Rose Bouquet (Partner Florist)', price: 399, color: '#d63f63', in_stock: true },
          { id: 'cake', name: 'Custom Celebration Cake (Partner Bakery)', price: 549, color: '#e5a96d', in_stock: true },
          { id: 'polaroid', name: 'Instant Polaroid Memory Pack (4 Prints)', price: 249, color: '#f3ede8', in_stock: true },
          { id: 'waxnote', name: 'Wax-Sealed Handwritten Surprise Note', price: 149, color: '#b68642', in_stock: true },
        ];
      }
      return parsed;
    } catch {}
  }
  const adminEmail = (process.env.HEART_ADMIN_EMAIL || 'admin@heart.local').toLowerCase();
  const adminPass = process.env.HEART_ADMIN_PASSWORD || 'HeartAdmin@123';
  const init = {
    nextUserId: 2,
    users: [
      {
        id: 1,
        name: 'HEART Master Admin',
        email: adminEmail,
        phone: '',
        password_hash: hashPassword(adminPass),
        role: 'admin',
        segment: 'general',
        institution: 'HEART HQ',
        student_id_number: '',
        student_id_image: '',
        student_verification_status: 'unverified',
        student_verified: false,
        city: '',
        age: 25,
        heart_coins: 0,
        favorites: [],
        last_search_city: '',
        preferred_space: 'Lounge',
        preferred_guests: 2,
        preferred_wingman_note: '',
        spark_enabled: false,
        spark_intent: 'Coffee & Conversation',
        spark_bio: '',
        spark_tags: [],
        created_at: new Date().toISOString(),
      },
    ],
    sessions: {},
    venues: {},
    bookings: [],
    reviews: [],
    ai_messages: [],
    settings: {
      user_convenience_fee: 29,
      cafe_commission_pct: 6,
      student_discount_pct: 15,
      google_places_api_key: process.env.GOOGLE_PLACES_API_KEY || '',
      foursquare_api_key: process.env.FOURSQUARE_API_KEY || '',
      gemini_api_key: process.env.GEMINI_API_KEY || '',
      ollama_model: process.env.OLLAMA_MODEL || 'llama3.2',
    },
  };
  saveStore(init);
  return init;
}

function saveStore(store) {
  const tmp = `${STORE_PATH}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(store, null, 2), 'utf8');
  fs.renameSync(tmp, STORE_PATH);
}

function sanitizeUser(u) {
  return {
    id: u.id,
    name: u.name,
    email: u.email,
    phone: u.phone || '',
    role: u.role,
    segment: u.segment || 'general',
    institution: u.institution || '',
    student_id_number: u.student_id_number || '',
    has_student_id_image: Boolean(u.student_id_image),
    student_verification_status: u.student_verification_status || (u.student_verified ? 'verified' : 'unverified'),
    student_verified: Boolean(u.student_verified),
    city: u.city || '',
    age: u.age || 21,
    heart_coins: u.heart_coins || 0,
    favorites: Array.isArray(u.favorites) ? u.favorites : [],
    last_search_city: u.last_search_city || '',
    preferred_space: u.preferred_space || 'Lounge',
    preferred_guests: u.preferred_guests || 2,
    preferred_wingman_note: u.preferred_wingman_note || '',
    spark_enabled: Boolean(u.spark_enabled),
    spark_intent: u.spark_intent || 'Coffee & Conversation',
    spark_bio: u.spark_bio || '',
    spark_tags: Array.isArray(u.spark_tags) ? u.spark_tags : [],
    trusted_contact_name: u.trusted_contact_name || '',
    trusted_contact_phone: u.trusted_contact_phone || '',
    privacy_spark_visible: u.privacy_spark_visible !== false,
    privacy_ruh_memory: u.privacy_ruh_memory !== false,
    reduced_motion: Boolean(u.reduced_motion),
    created_at: u.created_at || '',
  };
}

function httpRequestJson(urlStr, { method = 'GET', headers = {}, body = null, timeout = 12000 } = {}) {
  return new Promise((resolve, reject) => {
    const u = new URL(urlStr);
    const mod = u.protocol === 'http:' ? http : https;
    const req = mod.request(
      {
        hostname: u.hostname,
        port: u.port || (u.protocol === 'http:' ? 80 : 443),
        path: u.pathname + u.search,
        method,
        headers: { 'User-Agent': USER_AGENT, ...headers },
        timeout,
      },
      (res) => {
        let raw = '';
        res.on('data', (chunk) => { raw += chunk; });
        res.on('end', () => {
          if (res.statusCode < 200 || res.statusCode >= 300) {
            return reject(new Error(`HTTP ${res.statusCode}`));
          }
          try { resolve(JSON.parse(raw)); } catch (e) { reject(e); }
        });
      }
    );
    req.on('error', reject);
    req.on('timeout', () => { req.destroy(new Error('Request timed out')); });
    if (body !== null) req.write(typeof body === 'string' ? body : JSON.stringify(body));
    req.end();
  });
}

function buildPlatformLinks(name, city, category, lat, lng) {
  const q = encodeURIComponent(`${name} ${city || ''}`.trim());
  const links = {
    google_maps: lat && lng
      ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(name)}%20${lat},${lng}`
      : `https://www.google.com/maps/search/?api=1&query=${q}`,
    openstreetmap: lat && lng
      ? `https://www.openstreetmap.org/?mlat=${lat}&mlon=${lng}#map=17/${lat}/${lng}`
      : `https://www.openstreetmap.org/search?query=${q}`,
    zomato: `https://www.zomato.com/search?q=${q}`,
    tripadvisor: `https://www.tripadvisor.com/Search?q=${q}`,
  };
  if (/hotel|resort|guest|hostel|stay/i.test(category || '')) {
    links.booking_com = `https://www.booking.com/searchresults.html?ss=${q}`;
  }
  if (lat && lng) {
    links.uber = `https://m.uber.com/ul/?action=setPickup&pickup=my_location&dropoff[latitude]=${lat}&dropoff[longitude]=${lng}&dropoff[nickname]=${encodeURIComponent(name)}`;
  }
  return links;
}

async function searchPhoton(query, category, lat, lng) {
  const queries = [];
  const base = (query || '').trim();
  const terms = category === 'cafe'
    ? ['cafe', 'coffee']
    : category === 'hotel'
      ? ['hotel', 'resort']
      : category === 'restaurant'
        ? ['restaurant', 'bistro']
        : ['cafe', 'hotel', 'restaurant'];

  for (const term of terms) {
    const qStr = base ? `${term} ${base}` : term;
    let url = `https://photon.komoot.io/api/?q=${encodeURIComponent(qStr)}&limit=10`;
    if (lat != null && lng != null) url += `&lat=${lat}&lon=${lng}`;
    queries.push(httpRequestJson(url, { timeout: 8000 }).catch(() => ({ features: [] })));
  }

  const responses = await Promise.all(queries);
  const out = [];
  for (const data of responses) {
    for (const f of data.features || []) {
      const p = f.properties || {};
      const coords = (f.geometry && f.geometry.coordinates) || [];
      const fLng = coords[0];
      const fLat = coords[1];
      if (!p.name || fLat == null || fLng == null) continue;
      const key = p.osm_key || '';
      const val = p.osm_value || '';
      if (!['amenity', 'tourism'].includes(key)) continue;
      if (!['cafe', 'restaurant', 'hotel', 'guest_house', 'hostel', 'resort', 'fast_food', 'bar', 'pub', 'bakery', 'ice_cream'].includes(val)) continue;
      const address = [p.housenumber, p.street, p.district || p.suburb, p.city || p.state, p.country].filter(Boolean).join(', ');
      out.push({
        place_id: `ph_${(p.osm_type || 'N')[0].toLowerCase()}_${p.osm_id || Math.round(fLat * 1e5)}`,
        source: 'photon_osm',
        name: p.name,
        category: val.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase()),
        address: address || base || 'Verified Map Location',
        city: p.city || base || 'Nearby',
        lat: fLat,
        lng: fLng,
        external_rating: null,
        external_rating_count: 0,
        price_per_person: ['hotel', 'resort'].includes(val) ? 650 : 350,
        phone: '',
        website: '',
        opening_hours: '',
        maps_url: `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(p.name)}%20${fLat},${fLng}`,
      });
    }
  }
  return out;
}

async function searchOpenStreetMap(query, category, lat, lng) {
  const cleanQ = (query || '').trim();
  const byId = {};
  let centerLat = lat;
  let centerLng = lng;
  let locLabel = cleanQ || 'Nearby';

  const locQuery = cleanQ.replace(/\b(cafes?|hotels?|restaurants?|bistro|lounge|near|in|at)\b/gi, ' ').replace(/\s+/g, ' ').trim() || cleanQ;
  if (locQuery) locLabel = locQuery;

  if (cleanQ && (centerLat == null || centerLng == null)) {
    const phGeo = await httpRequestJson(`https://photon.komoot.io/api/?q=${encodeURIComponent(locQuery)}&limit=1`, { timeout: 6000 }).catch(() => null);
    if (phGeo && phGeo.features && phGeo.features[0]) {
      const c = phGeo.features[0].geometry.coordinates;
      centerLng = c[0];
      centerLat = c[1];
    } else {
      const nomGeo = await httpRequestJson(`https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(locQuery)}&format=jsonv2&limit=1`, { timeout: 7000 }).catch(() => []);
      if (nomGeo[0]) {
        centerLat = parseFloat(nomGeo[0].lat);
        centerLng = parseFloat(nomGeo[0].lon);
      }
    }
  }

  const photonTask = searchPhoton(locQuery || cleanQ, category, centerLat, centerLng).catch(() => []);

  let overpassTask = Promise.resolve([]);
  if (centerLat != null && centerLng != null) {
    let filterExpr;
    if (category === 'cafe') filterExpr = `node["amenity"~"cafe|bakery"](around:3500,${centerLat},${centerLng});way["amenity"~"cafe|bakery"](around:3500,${centerLat},${centerLng});`;
    else if (category === 'hotel') filterExpr = `node["tourism"~"hotel|resort|guest_house"](around:4500,${centerLat},${centerLng});way["tourism"~"hotel|resort|guest_house"](around:4500,${centerLat},${centerLng});`;
    else if (category === 'restaurant') filterExpr = `node["amenity"~"restaurant|bar"](around:3500,${centerLat},${centerLng});way["amenity"~"restaurant|bar"](around:3500,${centerLat},${centerLng});`;
    else filterExpr = `node["amenity"~"cafe|restaurant"](around:3000,${centerLat},${centerLng});node["tourism"~"hotel|resort"](around:3500,${centerLat},${centerLng});`;

    const ql = `[out:json][timeout:7];(${filterExpr});out center 20;`;
    overpassTask = httpRequestJson('https://overpass.kumi.systems/api/interpreter', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: `data=${encodeURIComponent(ql)}`,
      timeout: 8000,
    }).catch(() =>
      httpRequestJson('https://overpass-api.de/api/interpreter', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: `data=${encodeURIComponent(ql)}`,
        timeout: 8000,
      }).catch(() => ({ elements: [] }))
    ).then((ov) => {
      const items = [];
      for (const el of ov.elements || []) {
        const tags = el.tags || {};
        const name = tags.name;
        if (!name) continue;
        const eLat = el.lat || (el.center && el.center.lat);
        const eLng = el.lon || (el.center && el.center.lon);
        if (eLat == null || eLng == null) continue;
        const kind = tags.tourism || tags.amenity || 'Venue';
        const address = [tags['addr:housenumber'], tags['addr:street'], tags['addr:suburb'] || tags['addr:neighbourhood'], tags['addr:city'] || locLabel].filter(Boolean).join(', ');
        items.push({
          place_id: `osm_${(el.type || 'node')[0]}_${el.id}`,
          source: 'openstreetmap',
          name,
          category: kind.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase()) + (tags.cuisine ? ` · ${tags.cuisine.replace(/;/g, ', ')}` : ''),
          address: address || locLabel,
          city: tags['addr:city'] || locLabel,
          lat: eLat,
          lng: eLng,
          external_rating: null,
          external_rating_count: 0,
          price_per_person: ['hotel', 'resort'].includes(tags.tourism) ? 650 : 350,
          phone: tags.phone || tags['contact:phone'] || '',
          website: tags.website || tags['contact:website'] || '',
          opening_hours: tags.opening_hours || '',
          maps_url: `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(name)}%20${eLat},${eLng}`,
        });
      }
      return items;
    });
  }

  const [phList, ovList] = await Promise.all([photonTask, overpassTask]);
  for (const item of [...ovList, ...phList]) {
    if (!byId[item.place_id]) byId[item.place_id] = item;
  }
  return { places: Object.values(byId).slice(0, 24), centerLat, centerLng };
}

async function fetchWikimediaLandmarks(lat, lng) {
  if (lat == null || lng == null) return [];
  try {
    const res = await httpRequestJson(`https://en.wikipedia.org/w/api.php?action=query&list=geosearch&gscoord=${lat}|${lng}&gsradius=5000&gslimit=5&format=json`, { timeout: 6000 });
    return ((res.query && res.query.geosearch) || []).map((item) => ({
      title: item.title,
      dist_m: item.dist,
      url: `https://en.wikipedia.org/wiki/${encodeURIComponent(String(item.title || '').replace(/ /g, '_'))}`,
    }));
  } catch {
    return [];
  }
}

async function searchGooglePlaces(query, category, apiKey, lat, lng) {
  let textQuery = (query || '').trim() || 'romantic cafes and hotels';
  if (category && category !== 'all' && !textQuery.toLowerCase().includes(category)) {
    textQuery = `${category} in ${textQuery}`;
  }
  const payload = { textQuery, maxResultCount: 18, languageCode: 'en' };
  if (lat != null && lng != null) {
    payload.locationBias = { circle: { center: { latitude: lat, longitude: lng }, radius: 8000 } };
  }
  const res = await httpRequestJson('https://places.googleapis.com/v1/places:searchText', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-Goog-Api-Key': apiKey,
      'X-Goog-FieldMask': 'places.id,places.displayName,places.formattedAddress,places.location,places.rating,places.userRatingCount,places.priceLevel,places.nationalPhoneNumber,places.websiteUri,places.regularOpeningHours.weekdayDescriptions,places.googleMapsUri,places.primaryTypeDisplayName',
    },
    body: payload,
  });
  const priceMap = { PRICE_LEVEL_FREE: 150, PRICE_LEVEL_INEXPENSIVE: 300, PRICE_LEVEL_MODERATE: 550, PRICE_LEVEL_EXPENSIVE: 1100, PRICE_LEVEL_VERY_EXPENSIVE: 2000 };
  return (res.places || []).map((p) => {
    const name = (p.displayName && p.displayName.text) || 'Unnamed Venue';
    const loc = p.location || {};
    return {
      place_id: `g_${p.id}`,
      source: 'google_places',
      name,
      category: (p.primaryTypeDisplayName && p.primaryTypeDisplayName.text) || category || 'Venue',
      address: p.formattedAddress || '',
      city: query || 'Nearby',
      lat: loc.latitude ?? null,
      lng: loc.longitude ?? null,
      external_rating: p.rating ?? null,
      external_rating_count: p.userRatingCount || 0,
      price_per_person: priceMap[p.priceLevel] || 450,
      phone: p.nationalPhoneNumber || '',
      website: p.websiteUri || '',
      opening_hours: (p.regularOpeningHours && p.regularOpeningHours.weekdayDescriptions && p.regularOpeningHours.weekdayDescriptions[0]) || '',
      maps_url: p.googleMapsUri || '',
    };
  });
}

function enrichVenue(store, v) {
  const revs = store.reviews.filter((r) => r.place_id === v.place_id);
  let pillars = null;
  let heartAvg = null;
  if (revs.length > 0) {
    const avg = (k) => Number((revs.reduce((s, r) => s + r[k], 0) / revs.length).toFixed(1));
    pillars = { omg: avg('omg'), food: avg('food'), smell: avg('smell'), ambi: avg('ambi'), safe: avg('safe') };
    heartAvg = Number((Object.values(pillars).reduce((a, b) => a + b, 0) / 5).toFixed(1));
  }
  const owner = v.owner_user_id ? store.users.find((u) => u.id === v.owner_user_id) : null;
  return {
    ...v,
    owner_name: owner ? owner.name : null,
    spaces: Array.isArray(v.spaces) ? v.spaces : ['Lounge', 'Private Table', 'Rooftop'],
    platform_links: buildPlatformLinks(v.name, v.city, v.category, v.lat, v.lng),
    heart_reviews_count: revs.length,
    heart_avg_rating: heartAvg,
    pillars,
  };
}

function pickNonRepeating(variants, history) {
  const lastAi = [...history].reverse().find((h) => h.sender === 'ai')?.content || '';
  return variants.find((v) => v !== lastAi) || variants[history.length % variants.length];
}

async function generateAiReply(user, mood, lang, message, history, settings) {
  const first = (user.name || 'Friend').split(' ')[0];
  const userCity = user.last_search_city || user.city || '';
  const lower = message.toLowerCase();

  if (/(marna|suicide|kill myself|end my life|jeena nahi|khatam kar|want to die|hurt myself)/.test(lower)) {
    return {
      reply: lang === 'hinglish'
        ? `${first}, ek minute ruk ja. Jo dard abhi tu feel kar raha hai woh bahut bhaari hai, par teri jaan kisi bhi ek mod se zyada keemti hai. Please abhi kisi apne se baat kar ya 24x7 free helpline Tele-MANAS (14416) / Kiran (1800-599-0019) par call kar.`
        : `${first}, please pause for a moment. Whatever weight you're carrying right now is real, and you shouldn't have to hold it alone. Please reach out to someone you trust or call a free 24/7 crisis line (Tele-MANAS 14416 in India, 988 in the US/Canada, or local emergency services).`,
      engine: 'safety_guardrail',
    };
  }

  if (settings.gemini_api_key) {
    try {
      const contents = history.slice(-12).map((h) => ({
        role: h.sender === 'user' ? 'user' : 'model',
        parts: [{ text: h.content }],
      }));
      contents.push({ role: 'user', parts: [{ text: message }] });
      const res = await httpRequestJson(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${settings.gemini_api_key}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: {
            systemInstruction: {
              parts: [{
                text: `You are Ruh, a deeply perceptive, natural human-like companion in HEART. User's name: ${first}. Segment: ${user.segment}. City: ${userCity || 'unknown'}. Mood: ${mood}. Language: ${lang === 'hinglish' ? 'Hinglish' : 'English'}. Never sound like a bot, never say 'As an AI', never use bullet lists. Validate feelings warmly in 2-4 grounded sentences and ask one gentle, natural follow-up question.`,
              }],
            },
            contents,
            generationConfig: { temperature: 0.88, maxOutputTokens: 280 },
          },
          timeout: 15000,
        }
      );
      const txt = res?.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
      if (txt) return { reply: txt, engine: 'gemini-2.5-flash' };
    } catch {}
  }

  // Deep contextual human-cadence engine
  if (lang === 'hinglish') {
    if (/(block|ignore|ghost|chhod|seen|reply nahi)/.test(lower)) {
      return {
        reply: pickNonRepeating([
          `Yaar ${first}, bina kisi baat ke block ya ignore ho jaana sabse zyada chubhta hai kyunki dimag adhoori baaton ko baar-baar chalata rehta hai. Ek gehri saans le—unko jaana tha isliye gaye, isse teri value kam nahi hoti. Bata, last baat kya hui thi tum dono ke beech?`,
          `Sach bolun ${first}, seen-zone aur sudden silence dil tod deta hai. Par jo insaan ek honest conversation tak nahi kar sakta, woh aage saath kya nibhaata? Abhi thoda paani pi aur bata—kya cheez sabse zyada yaad aa rahi hai?`,
        ], history),
        engine: 'ruh-empathetic',
      };
    }
    if (/(cheat|dhokha|jhooth|kisi aur)/.test(lower)) {
      return {
        reply: `Bhai ${first}, dhokha milne par insaan khud mein kami dhoondhne lagta hai—par galti hamesha uski hoti hai jisne bharosa toda, uski nahi jisne dil se nibhaya. Jo gussa ya dard andar hai, yahan khul ke bol de.`,
        engine: 'ruh-empathetic',
      };
    }
    if (/(neend|raat|akela|lonely|2am|3am)/.test(lower)) {
      return {
        reply: pickNonRepeating([
          `Raat ke waqt jab sab shaant hota hai, tabhi purani yaadein sabse zyada shor machati hain ${first}. Main yahin hoon—phone ki brightness kam kar, 3 lambi saansein le, aur bata aaj din mein khana theek se khaya tha?`,
          `Akelepan mein lagta hai jaise yeh raat kabhi khatam nahi hogi, par tu akela nahi hai ${first}. Jab tak neend nahi aati, main tere saath baat karne ke liye yahin hoon—kya chal raha hai dimag mein?`,
        ], history),
        engine: 'ruh-empathetic',
      };
    }
    if (/(better|coffee|bahar|smile|ready|move on|theek)/.test(lower) || mood === 'hype') {
      const cityHint = userCity ? `${userCity} mein kisi sukoon wale cafe` : 'kisi quiet cafe';
      return {
        reply: `Yeh sunkar accha laga ${first}! Dheere-dheere hi sahi, par dil halka hona shuru hota hai. Kal sham ${cityHint} mein ek warm coffee ya doston ke saath time spend karne ka plan bana—nayi jagah purane loop ko todti hai.`,
        engine: 'ruh-empathetic',
      };
    }
    return {
      reply: pickNonRepeating([
        `Sun ${first}, jo bhi andar chal raha hai bina soche likh de—yahan koi judge nahi karega aur koi lecture nahi dega. Pehli baar kisi se yeh share kar raha hai ya pehle bhi kisi dost ko bataya?`,
        `Main samajh raha hoon ${first}. Kabhi-kabhi bas ek insaan chahiye hota hai jo bina kisi advice ke sirf dil se sune. Bata, abhi sabse zyada bhaari kya lag raha hai?`,
      ], history),
      engine: 'ruh-empathetic',
    };
  }

  // English natural human cadence
  if (/(block|ghost|ignore|closure|walked away|left me|broke up|breakup)/.test(lower)) {
    return {
      reply: pickNonRepeating([
        `${first}, being left without real closure hurts because your mind keeps replaying unfinished sentences looking for an answer. Take one slow breath—their silence reflects their inability to show up honestly, not your worth. When did things start feeling distant?`,
        `That sudden cut-off stings deeply, ${first}, especially when you showed up sincerely. You don't have to fix or understand everything tonight—just let yourself breathe for a bit. What's the hardest memory sitting with you right now?`,
      ], history),
      engine: 'ruh-empathetic',
    };
  }
  if (/(cheat|lied|betray|someone else)/.test(lower)) {
    return {
      reply: `When someone breaks trust, it's tempting to question yourself—but hear this clearly, ${first}: dishonesty belongs completely to the person who chose it, never to the one who loved genuinely. You have every right to feel hurt or angry right now.`,
      engine: 'ruh-empathetic',
    };
  }
  if (/(sleep|night|quiet|lonely|alone|2am|3am)/.test(lower)) {
    return {
      reply: pickNonRepeating([
        `Late nights amplify every quiet memory, ${first}. Drop your shoulders, take a sip of water, and stay right here with me for a minute—I'm not going anywhere. What thought keeps looping in your head tonight?`,
        `Everything feels heavier after midnight because the distractions fade out, ${first}. Take three slow breaths—did you manage to eat and rest a little earlier today?`,
      ], history),
      engine: 'ruh-empathetic',
    };
  }
  if (/(family|parents|exam|college|work|job|stress|pressure|tired|exhausted)/.test(lower)) {
    return {
      reply: `Carrying expectations from everyone else while trying to hold yourself together is exhausting, ${first}. You're allowed to pause and drop the armor here. Which part of your week has been weighing on you the most?`,
      engine: 'ruh-empathetic',
    };
  }
  if (/(better|coffee|out|ready|smile|step out|move on)/.test(lower) || mood === 'hype') {
    const placeCue = userCity ? `a quiet cafe in ${userCity}` : 'a quiet, warm cafe nearby';
    return {
      reply: `I love hearing that shift in your voice, ${first}. Stepping out into ${placeCue}—even solo with a cup of coffee and a playlist—helps reset the weight of the week. Want to look up a peaceful table when you're ready?`,
      engine: 'ruh-empathetic',
    };
  }
  if (mood === 'overthink') {
    return {
      reply: `Your mind is probably spinning fifty 'what-if' scenarios right now, ${first}. You don't need to figure out the next six months tonight—let's just get through the next hour gently. What worry feels loudest right now?`,
      engine: 'ruh-empathetic',
    };
  }
  return {
    reply: pickNonRepeating([
      `I hear you, ${first}. There's no pressure to sound strong or polished here—tell me honestly what's been sitting heaviest on your chest today.`,
      `Take your time, ${first}. Sometimes just putting the messy feelings into words takes half their weight away. What's on your mind right now?`,
    ], history),
    engine: 'ruh-empathetic',
  };
}

function sendJson(res, status, payload) {
  const raw = Buffer.from(JSON.stringify(payload), 'utf8');
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': raw.length,
    'Cache-Control': 'no-store',
  });
  res.end(raw);
}

function readJsonBody(req, maxBytes = 3 * 1024 * 1024) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on('data', (c) => {
      size += c.length;
      if (size > maxBytes) {
        req.destroy(new Error('Payload too large (max 3MB).'));
        return;
      }
      chunks.push(c);
    });
    req.on('end', () => {
      const raw = Buffer.concat(chunks).toString('utf8');
      if (!raw) return resolve({});
      try { resolve(JSON.parse(raw)); } catch (e) { reject(e); }
    });
    req.on('error', reject);
  });
}

const MIME_MAP = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
};

function serveStatic(reqPath, res) {
  const clean = reqPath.replace(/^\/+/, '') || 'index.html';
  let target = path.resolve(PUBLIC_DIR, clean);
  if (!target.startsWith(path.resolve(PUBLIC_DIR)) || !fs.existsSync(target) || fs.statSync(target).isDirectory()) {
    target = path.join(PUBLIC_DIR, 'index.html');
  }
  const ext = path.extname(target).toLowerCase();
  const data = fs.readFileSync(target);
  res.writeHead(200, { 'Content-Type': MIME_MAP[ext] || 'application/octet-stream', 'Content-Length': data.length });
  res.end(data);
}

loadDotenv();
let store = loadStore();
const PORT = Number(process.env.PORT || 8000);

const server = http.createServer(async (req, res) => {
  const parsed = new URL(req.url, `http://127.0.0.1:${PORT}`);
  const pathname = parsed.pathname;

  if (!pathname.startsWith('/api/')) {
    return serveStatic(pathname, res);
  }

  const authHeader = req.headers.authorization || '';
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
  const userId = token ? store.sessions[token] : null;
  const authUser = userId ? store.users.find((u) => u.id === userId) : null;

  try {
    if (req.method === 'GET' && pathname === '/api/health') {
      return sendJson(res, 200, {
        ok: true,
        runtime: 'node-d-drive',
        local_url: `http://127.0.0.1:${PORT}`,
        lan_urls: getLanUrls(PORT),
        has_google_key: Boolean(store.settings.google_places_api_key),
        has_foursquare_key: Boolean(store.settings.foursquare_api_key),
        has_gemini_key: Boolean(store.settings.gemini_api_key),
        user_convenience_fee: store.settings.user_convenience_fee,
        cafe_commission_pct: store.settings.cafe_commission_pct,
        student_discount_pct: store.settings.student_discount_pct,
      });
    }

    if (req.method === 'GET' && pathname === '/api/auth/me') {
      return sendJson(res, 200, {
        user: authUser ? sanitizeUser(authUser) : null,
        fees: {
          user_convenience_fee: store.settings.user_convenience_fee,
          cafe_commission_pct: store.settings.cafe_commission_pct,
          student_discount_pct: store.settings.student_discount_pct,
        },
        network: {
          local_url: `http://127.0.0.1:${PORT}`,
          lan_urls: getLanUrls(PORT),
        },
        capabilities: {
          google_places: Boolean(store.settings.google_places_api_key),
          gemini_ai: Boolean(store.settings.gemini_api_key),
        },
      });
    }

    if (req.method === 'GET' && pathname === '/api/places/search') {
      const q = (parsed.searchParams.get('q') || '').trim();
      const category = (parsed.searchParams.get('category') || 'all').toLowerCase();
      const latRaw = parsed.searchParams.get('lat');
      const lngRaw = parsed.searchParams.get('lng');
      const lat = latRaw ? parseFloat(latRaw) : null;
      const lng = lngRaw ? parseFloat(lngRaw) : null;
      if (!q && (lat == null || lng == null)) {
        return sendJson(res, 400, { error: 'Enter a city, area, or venue name—or use Near Me.' });
      }

      if (authUser && q) {
        authUser.last_search_city = q;
        saveStore(store);
      }

      const providers = [];
      const warnings = [];
      let combined = [];
      let cLat = lat;
      let cLng = lng;

      if (store.settings.google_places_api_key) {
        try {
          const gp = await searchGooglePlaces(q, category, store.settings.google_places_api_key, lat, lng);
          if (gp.length) {
            combined.push(...gp);
            providers.push('Google Places');
            cLat = cLat ?? gp[0].lat;
            cLng = cLng ?? gp[0].lng;
          }
        } catch (e) { warnings.push(`Google Places: ${e.message}`); }
      }

      if (combined.length < 12) {
        try {
          const osm = await searchOpenStreetMap(q, category, lat, lng);
          if (osm.places.length) {
            combined.push(...osm.places);
            providers.push('OpenStreetMap');
            cLat = cLat ?? osm.centerLat;
            cLng = cLng ?? osm.centerLng;
          }
        } catch (e) { warnings.push(`OpenStreetMap: ${e.message}`); }
      }

      const landmarks = combined.length ? await fetchWikimediaLandmarks(cLat, cLng) : [];
      if (landmarks.length) providers.push('Wikimedia');

      if (!combined.length) {
        const like = q.toLowerCase();
        const cached = Object.values(store.venues)
          .filter((v) => v.is_active !== false && (`${v.name} ${v.address} ${v.city}`).toLowerCase().includes(like))
          .slice(0, 24)
          .map((v) => enrichVenue(store, v));
        return sendJson(res, 200, { provider: 'Local Store Cache', providers: ['Local'], warning: warnings.join(' | '), landmarks: [], places: cached });
      }

      const seen = new Set();
      const out = [];
      for (const p of combined) {
        const sig = `${p.name.toLowerCase()}::${Math.round((p.lat || 0) * 1000)}`;
        if (seen.has(sig)) continue;
        seen.add(sig);
        const prev = store.venues[p.place_id] || {};
        store.venues[p.place_id] = {
          owner_user_id: null,
          offer_text: '',
          special_event: '',
          student_perk: '',
          vip_available: false,
          spaces: ['Lounge', 'Private Table', 'Rooftop'],
          is_active: true,
          ...prev,
          ...p,
        };
        out.push(enrichVenue(store, store.venues[p.place_id]));
        if (out.length >= 24) break;
      }
      saveStore(store);
      return sendJson(res, 200, { provider: providers.join(' + '), providers, warning: warnings.join(' | '), landmarks, places: out });
    }

    if (req.method === 'POST' && pathname === '/api/auth/register') {
      const b = await readJsonBody(req);
      const name = String(b.name || '').trim();
      const email = String(b.email || '').trim().toLowerCase();
      const password = String(b.password || '');
      const phone = String(b.phone || '').trim();
      const role = ['user', 'cafe_partner'].includes(b.role) ? b.role : 'user';
      const segment = ['student', 'single', 'couple', 'general'].includes(b.segment) ? b.segment : 'general';
      const institution = String(b.institution || '').trim();
      const studentIdNo = String(b.student_id_number || '').trim();
      const studentIdImage = String(b.student_id_image || '').trim();

      if (!name || !email || password.length < 4) {
        return sendJson(res, 400, { error: 'Name, valid email, and password (4+ chars) are required.' });
      }
      if (store.users.some((u) => u.email === email)) {
        return sendJson(res, 409, { error: 'An account with this email already exists. Please sign in.' });
      }

      // Strict Student Verification: only auto-verify if institutional email (.edu/.ac.in/.edu.in) + ID number + ID card image provided,
      // otherwise set to 'pending' when ID is submitted so Admin verifies the ID card!
      let stuStatus = 'unverified';
      let stuVerified = false;
      if (segment === 'student' && (studentIdNo || studentIdImage)) {
        if (!institution || studentIdNo.length < 4 || !studentIdImage.startsWith('data:image/')) {
          return sendJson(res, 400, { error: 'To verify Student Plan, please provide Institution Name, Student ID Number (4+ chars), and upload your Student ID Card photo.' });
        }
        const eduDomain = /\.(edu|ac\.in|edu\.in)$/i.test(email);
        stuStatus = eduDomain ? 'verified' : 'pending';
        stuVerified = eduDomain;
      }

      const user = {
        id: store.nextUserId++,
        name,
        email,
        phone,
        password_hash: hashPassword(password),
        role,
        segment,
        institution,
        student_id_number: studentIdNo,
        student_id_image: studentIdImage,
        student_verification_status: stuStatus,
        student_verified: stuVerified,
        city: String(b.city || '').trim(),
        age: Math.max(16, Math.min(99, Number(b.age) || 21)),
        heart_coins: 0,
        favorites: [],
        last_search_city: String(b.city || '').trim(),
        preferred_space: 'Lounge',
        preferred_guests: 2,
        preferred_wingman_note: '',
        spark_enabled: false,
        spark_intent: 'Coffee & Conversation',
        spark_bio: '',
        spark_tags: [],
        created_at: new Date().toISOString(),
      };
      store.users.push(user);
      const tok = crypto.randomBytes(24).toString('base64url');
      store.sessions[tok] = user.id;
      saveStore(store);
      return sendJson(res, 201, { token: tok, user: sanitizeUser(user) });
    }

    if (req.method === 'POST' && pathname === '/api/auth/login') {
      const b = await readJsonBody(req);
      const email = String(b.email || '').trim().toLowerCase();
      const user = store.users.find((u) => u.email === email);
      if (!user || !verifyPassword(String(b.password || ''), user.password_hash)) {
        return sendJson(res, 401, { error: 'Invalid email or password.' });
      }
      const tok = crypto.randomBytes(24).toString('base64url');
      store.sessions[tok] = user.id;
      saveStore(store);
      return sendJson(res, 200, { token: tok, user: sanitizeUser(user) });
    }

    if (req.method === 'POST' && pathname === '/api/auth/logout') {
      if (token) { delete store.sessions[token]; saveStore(store); }
      return sendJson(res, 200, { ok: true });
    }

    if (req.method === 'GET' && pathname === '/api/spark/profiles') {
      if (authUser && (authUser.age || 18) < 18) {
        return sendJson(res, 200, { profiles: [], restricted: 'Safe Spark adult introductions require age 18+.' });
      }
      const seg = parsed.searchParams.get('segment') || 'all';
      const intent = parsed.searchParams.get('intent') || 'all';
      const city = (parsed.searchParams.get('city') || '').trim().toLowerCase();
      const list = store.users.filter((u) => {
        if (!u.spark_enabled || (u.age || 18) < 18 || (authUser && u.id === authUser.id)) return false;
        if (seg !== 'all' && u.segment !== seg) return false;
        if (intent !== 'all' && u.spark_intent !== intent) return false;
        if (city && !(`${u.city} ${u.institution}`).toLowerCase().includes(city)) return false;
        return true;
      }).map((u) => ({
        id: u.id,
        name: u.name,
        segment: u.segment,
        institution: u.institution,
        student_verified: u.student_verified,
        city: u.city || 'Open Location',
        age: u.age,
        intent: u.spark_intent,
        bio: u.spark_bio,
        tags: u.spark_tags,
      }));
      return sendJson(res, 200, { profiles: list });
    }

    if (!authUser) return sendJson(res, 401, { error: 'Please sign in first.' });

    // Submit Student ID Card for Verification
    if (req.method === 'POST' && pathname === '/api/student/verify') {
      const b = await readJsonBody(req);
      const institution = String(b.institution || '').trim();
      const studentIdNo = String(b.student_id_number || '').trim();
      const studentIdImage = String(b.student_id_image || '').trim();
      const city = String(b.city || authUser.city || '').trim();

      if (institution.length < 2 || studentIdNo.length < 4) {
        return sendJson(res, 400, { error: 'Please enter your school/college name and a valid Student ID number (4+ characters).' });
      }
      if (!studentIdImage.startsWith('data:image/')) {
        return sendJson(res, 400, { error: 'Please upload a clear photo of your Student ID Card for verification.' });
      }

      authUser.segment = 'student';
      authUser.institution = institution;
      authUser.city = city;
      authUser.student_id_number = studentIdNo;
      authUser.student_id_image = studentIdImage;

      const eduDomain = /\.(edu|ac\.in|edu\.in)$/i.test(authUser.email);
      authUser.student_verification_status = eduDomain ? 'verified' : 'pending';
      authUser.student_verified = eduDomain;
      saveStore(store);

      return sendJson(res, 200, {
        user: sanitizeUser(authUser),
        message: eduDomain
          ? 'Institutional email + Student ID verified! Your 15% Student Plan discount is now active.'
          : 'Student ID Card submitted for verification. Master Admin will approve it shortly.',
      });
    }

    // Save / Toggle Favorite Venue & User Preferences
    if (req.method === 'POST' && pathname === '/api/user/favorites') {
      const b = await readJsonBody(req);
      const pid = String(b.place_id || '').trim();
      if (!pid || !store.venues[pid]) return sendJson(res, 404, { error: 'Venue not found.' });
      if (!Array.isArray(authUser.favorites)) authUser.favorites = [];
      const idx = authUser.favorites.indexOf(pid);
      if (idx >= 0) authUser.favorites.splice(idx, 1);
      else authUser.favorites.unshift(pid);
      saveStore(store);
      return sendJson(res, 200, { favorites: authUser.favorites, saved: idx < 0 });
    }

    if (req.method === 'GET' && pathname === '/api/user/favorites') {
      const favVenues = (authUser.favorites || [])
        .map((pid) => store.venues[pid])
        .filter(Boolean)
        .map((v) => enrichVenue(store, v));
      return sendJson(res, 200, { venues: favVenues });
    }

    if (req.method === 'PATCH' && pathname === '/api/user/preferences') {
      const b = await readJsonBody(req);
      if (b.phone !== undefined) authUser.phone = String(b.phone).trim();
      if (b.city !== undefined) authUser.city = String(b.city).trim();
      if (b.age !== undefined) authUser.age = Math.max(16, Math.min(99, Number(b.age) || 21));
      if (b.preferred_space !== undefined) authUser.preferred_space = String(b.preferred_space).trim();
      if (b.preferred_guests !== undefined) authUser.preferred_guests = Math.max(1, Math.min(30, Number(b.preferred_guests) || 2));
      if (b.preferred_wingman_note !== undefined) authUser.preferred_wingman_note = String(b.preferred_wingman_note).trim();
      if (b.trusted_contact_name !== undefined) authUser.trusted_contact_name = String(b.trusted_contact_name).trim();
      if (b.trusted_contact_phone !== undefined) authUser.trusted_contact_phone = String(b.trusted_contact_phone).trim();
      if (b.privacy_spark_visible !== undefined) authUser.privacy_spark_visible = Boolean(b.privacy_spark_visible);
      if (b.privacy_ruh_memory !== undefined) authUser.privacy_ruh_memory = Boolean(b.privacy_ruh_memory);
      if (b.reduced_motion !== undefined) authUser.reduced_motion = Boolean(b.reduced_motion);
      saveStore(store);
      return sendJson(res, 200, { user: sanitizeUser(authUser) });
    }

    if (req.method === 'GET' && pathname === '/api/venues/claimed') {
      const list = Object.values(store.venues)
        .filter((v) => authUser.role === 'admin' ? v.owner_user_id != null : v.owner_user_id === authUser.id)
        .map((v) => enrichVenue(store, v));
      return sendJson(res, 200, { venues: list });
    }

    if (req.method === 'POST' && pathname === '/api/venues/claim') {
      if (!['cafe_partner', 'admin'].includes(authUser.role)) return sendJson(res, 403, { error: 'Partner or Admin role required.' });
      const b = await readJsonBody(req);
      const v = store.venues[b.place_id];
      if (!v) return sendJson(res, 404, { error: 'Venue not found.' });
      if (v.owner_user_id && v.owner_user_id !== authUser.id && authUser.role !== 'admin') {
        return sendJson(res, 409, { error: 'Venue already claimed.' });
      }
      v.owner_user_id = authUser.id;
      saveStore(store);
      return sendJson(res, 200, { ok: true });
    }

    if (req.method === 'PATCH' && pathname.startsWith('/api/venues/') && !pathname.endsWith('/availability')) {
      const pid = decodeURIComponent(pathname.slice('/api/venues/'.length));
      const v = store.venues[pid];
      if (!v) return sendJson(res, 404, { error: 'Venue not found.' });
      if (authUser.role !== 'admin' && v.owner_user_id !== authUser.id) return sendJson(res, 403, { error: 'Not authorized.' });
      const b = await readJsonBody(req);
      if (b.offer_text !== undefined) v.offer_text = String(b.offer_text);
      if (b.student_perk !== undefined) v.student_perk = String(b.student_perk);
      if (b.special_event !== undefined) v.special_event = String(b.special_event);
      if (b.opening_hours !== undefined) v.opening_hours = String(b.opening_hours);
      if (b.accepting_bookings !== undefined) v.accepting_bookings = Boolean(b.accepting_bookings);
      if (b.price_per_person !== undefined) v.price_per_person = Math.max(100, Number(b.price_per_person) || 450);
      if (b.vip_available !== undefined) v.vip_available = Boolean(b.vip_available);
      saveStore(store);
      return sendJson(res, 200, { ok: true, venue: enrichVenue(store, v) });
    }

    if (req.method === 'GET' && pathname.startsWith('/api/venues/') && pathname.endsWith('/availability')) {
      const pid = decodeURIComponent(pathname.slice('/api/venues/'.length, -'/availability'.length));
      const v = store.venues[pid];
      if (!v) return sendJson(res, 404, { error: 'Venue not found.' });
      const dt = (parsed.searchParams.get('datetime') || '').trim();
      const bookedSeats = store.bookings
        .filter((b) => b.place_id === pid && ['pending', 'approved'].includes(b.status) && (!dt || b.booking_datetime === dt))
        .map((b) => b.selected_seat || b.space_type);
      return sendJson(res, 200, {
        place_id: pid,
        accepting_bookings: v.accepting_bookings !== false,
        opening_hours: v.opening_hours || '09:00-23:00',
        booked_seats: [...new Set(bookedSeats)],
      });
    }

    if (req.method === 'GET' && pathname === '/api/catalog/addons') {
      return sendJson(res, 200, { addons: (store.catalog_addons || []).filter((a) => a.in_stock !== false) });
    }

    if (req.method === 'GET' && pathname === '/api/venues/featured') {
      const list = Object.values(store.venues)
        .filter((v) => v.featured || v.owner_user_id != null)
        .slice(0, 8)
        .map((v) => enrichVenue(store, v));
      return sendJson(res, 200, { venues: list });
    }

    if (req.method === 'POST' && pathname === '/api/bookings') {
      const b = await readJsonBody(req);
      const v = store.venues[b.place_id];
      if (!v) return sendJson(res, 404, { error: 'Venue not found.' });
      if (v.accepting_bookings === false) {
        return sendJson(res, 409, { error: 'This venue is currently paused by its partner.' });
      }
      const selectedSeat = String(b.selected_seat || b.space_type || 'Window Booth');
      const bookingDatetime = String(b.booking_datetime || '2026-12-19 19:30').trim();
      const conflict = store.bookings.find(
        (x) =>
          x.place_id === v.place_id &&
          x.booking_datetime === bookingDatetime &&
          (x.selected_seat || x.space_type) === selectedSeat &&
          ['pending', 'approved'].includes(x.status)
      );
      if (conflict) {
        return sendJson(res, 409, {
          error: `${selectedSeat} at ${v.name} is already reserved for ${bookingDatetime}. Please pick another seat or time.`,
        });
      }
      const guests = Math.max(1, Math.min(30, Number(b.guests) || 2));
      const gross = guests * (v.price_per_person || 450);
      const guestSegment = String(b.guest_segment || authUser.segment || 'general');

      // Anti-abuse guard: ONLY verified students get the automatic Student Plan discount!
      const isVerifiedStu = Boolean(authUser.student_verified);
      const isStudyPass = Boolean(b.study_pass);
      const storeAddons = Array.isArray(b.store_addons) ? b.store_addons : [];
      const addonsTotal = storeAddons.reduce((sum, a) => sum + (Number(a.price) || 0), 0);
      const stuDisc = (guestSegment === 'student' && isVerifiedStu)
        ? Math.round((gross * (isStudyPass ? Math.min(40, store.settings.student_discount_pct + 15) : store.settings.student_discount_pct)) / 100)
        : 0;

      const estBill = Math.max(100, gross - stuDisc + addonsTotal);
      const uFee = store.settings.user_convenience_fee;
      const cFee = Math.round((estBill * store.settings.cafe_commission_pct) / 100);
      const bk = {
        id: `BK-${1000 + crypto.randomInt(9000)}`,
        user_id: authUser.id,
        place_id: v.place_id,
        venue_name: v.name,
        occasion: b.occasion || 'Private Moment',
        guest_segment: guestSegment,
        space_type: b.selected_seat || b.space_type || 'Lounge',
        selected_seat: b.selected_seat || b.space_type || 'Window Booth',
        study_pass: isStudyPass,
        store_addons: storeAddons,
        guardian_timer_mins: Number(b.guardian_timer_mins) || 120,
        guests,
        booking_datetime: b.booking_datetime || '2026-12-19 19:30',
        est_bill: estBill,
        student_discount_amt: stuDisc,
        user_fee: uFee,
        cafe_fee: cFee,
        wingman_note: String(b.wingman_note || ''),
        friends_list: String(b.friends_list || ''),
        guardian_pin: `HRT-${1000 + crypto.randomInt(9000)}`,
        surprise_mode: Boolean(b.surprise_mode),
        store_sync_status: storeAddons.length ? 'awaiting_store' : 'none',
        payment_status: 'pay_at_venue',
        status: 'pending',
        rated: false,
        created_at: new Date().toISOString(),
      };
      store.bookings.unshift(bk);
      authUser.heart_coins = (authUser.heart_coins || 0) + uFee;
      store.wallet_ledger.unshift({
        id: `TX-${10000 + crypto.randomInt(90000)}`,
        user_id: authUser.id,
        type: 'earn',
        amount: uFee,
        reason: `Booking Fee Cashback (${bk.id})`,
        balance_after: authUser.heart_coins,
        created_at: new Date().toISOString(),
      });
      // Remember user's last booking preferences so they don't re-enter every time
      authUser.preferred_space = bk.space_type;
      authUser.preferred_guests = bk.guests;
      if (bk.wingman_note) authUser.preferred_wingman_note = bk.wingman_note;
      saveStore(store);

      return sendJson(res, 201, {
        booking_id: bk.id,
        guardian_pin: bk.guardian_pin,
        coins_earned: uFee,
        student_discount_amt: stuDisc,
        est_bill: estBill,
      });
    }

    if (req.method === 'GET' && pathname === '/api/bookings/mine') {
      return sendJson(res, 200, { bookings: store.bookings.filter((b) => b.user_id === authUser.id) });
    }

    if (req.method === 'GET' && pathname === '/api/bookings/partner') {
      const list = store.bookings
        .filter((b) => authUser.role === 'admin' || (store.venues[b.place_id] && store.venues[b.place_id].owner_user_id === authUser.id))
        .map((b) => {
          const u = store.users.find((x) => x.id === b.user_id);
          return { ...b, guest_name: u ? u.name : 'Guest', guest_phone: u ? u.phone : '' };
        });
      return sendJson(res, 200, { bookings: list });
    }

    if (req.method === 'PATCH' && pathname.startsWith('/api/bookings/') && pathname.endsWith('/cancel')) {
      const id = decodeURIComponent(pathname.slice('/api/bookings/'.length, -'/cancel'.length));
      const bk = store.bookings.find((x) => x.id === id);
      if (!bk) return sendJson(res, 404, { error: 'Booking not found.' });
      if (bk.user_id !== authUser.id && authUser.role !== 'admin') return sendJson(res, 403, { error: 'Not authorized.' });
      if (!['pending', 'approved'].includes(bk.status)) {
        return sendJson(res, 400, { error: `Booking cannot be cancelled (status: ${bk.status}).` });
      }
      bk.status = 'cancelled';
      bk.cancelled_at = new Date().toISOString();
      saveStore(store);
      return sendJson(res, 200, { ok: true, status: bk.status });
    }

    if (req.method === 'PATCH' && pathname.startsWith('/api/bookings/') && pathname.endsWith('/status')) {
      const id = decodeURIComponent(pathname.slice('/api/bookings/'.length, -'/status'.length));
      const b = await readJsonBody(req);
      const bk = store.bookings.find((x) => x.id === id);
      if (!bk) return sendJson(res, 404, { error: 'Booking not found.' });
      const v = store.venues[bk.place_id];
      if (authUser.role !== 'admin' && (!v || v.owner_user_id !== authUser.id)) return sendJson(res, 403, { error: 'Not authorized.' });
      bk.status = b.status === 'approved' ? 'approved' : 'declined';
      saveStore(store);
      return sendJson(res, 200, { ok: true, status: bk.status });
    }

    if (req.method === 'POST' && pathname === '/api/reviews') {
      const b = await readJsonBody(req);
      const bk = store.bookings.find((x) => x.id === b.booking_id && x.user_id === authUser.id);
      if (!bk) return sendJson(res, 404, { error: 'Booking not found.' });
      if (bk.status !== 'approved' || bk.rated) return sendJson(res, 400, { error: 'Booking not eligible for review.' });
      store.reviews.push({
        booking_id: bk.id,
        user_id: authUser.id,
        place_id: bk.place_id,
        omg: Number(b.omg) || 5,
        food: Number(b.food) || 5,
        smell: Number(b.smell) || 5,
        ambi: Number(b.ambi) || 5,
        safe: Number(b.safe) || 5,
        comment: String(b.comment || ''),
      });
      bk.rated = true;
      authUser.heart_coins = (authUser.heart_coins || 0) + 20;
      saveStore(store);
      return sendJson(res, 201, { ok: true, coins_earned: 20 });
    }

    if (req.method === 'PATCH' && pathname === '/api/spark/profile') {
      const b = await readJsonBody(req);
      authUser.spark_enabled = Boolean(b.spark_enabled);
      authUser.spark_intent = b.spark_intent || authUser.spark_intent;
      authUser.spark_bio = String(b.spark_bio || '');
      authUser.spark_tags = String(b.spark_tags || '').split(',').map((s) => s.trim()).filter(Boolean);
      if (b.segment && ['student', 'single', 'couple', 'general'].includes(b.segment)) authUser.segment = b.segment;
      if (b.city !== undefined) authUser.city = String(b.city).trim();
      saveStore(store);
      return sendJson(res, 200, { user: sanitizeUser(authUser) });
    }

    if (req.method === 'GET' && pathname === '/api/ai/history') {
      return sendJson(res, 200, { messages: store.ai_messages.filter((m) => m.user_id === authUser.id).slice(-60) });
    }

    if (req.method === 'GET' && pathname === '/api/ai/conversations') {
      let convs = store.ai_conversations.filter((c) => c.user_id === authUser.id);
      if (convs.length === 0) {
        const legacy = store.ai_messages.filter((m) => m.user_id === authUser.id);
        if (legacy.length > 0) {
          const archived = {
            id: `CONV-ARCHIVE-${authUser.id}`,
            user_id: authUser.id,
            title: legacy[0].content.slice(0, 42) || 'Previous Conversation',
            created_at: legacy[0].created_at || new Date().toISOString(),
            updated_at: legacy[legacy.length - 1].created_at || new Date().toISOString(),
            messages: legacy.slice(-60),
          };
          store.ai_conversations.unshift(archived);
          saveStore(store);
          convs = [archived];
        }
      }
      const q = (parsed.searchParams.get('q') || '').trim().toLowerCase();
      const summaries = convs
        .filter((c) => {
          if (!q) return true;
          if ((c.title || '').toLowerCase().includes(q)) return true;
          return (c.messages || []).some((m) => (m.content || '').toLowerCase().includes(q));
        })
        .slice()
        .sort((a, b) => {
          if (Boolean(b.pinned) !== Boolean(a.pinned)) return b.pinned ? 1 : -1;
          return new Date(b.updated_at) - new Date(a.updated_at);
        })
        .map((c) => ({
          id: c.id,
          title: c.title,
          pinned: Boolean(c.pinned),
          archived: Boolean(c.archived),
          created_at: c.created_at,
          updated_at: c.updated_at,
          message_count: (c.messages || []).length,
        }));
      return sendJson(res, 200, { conversations: summaries });
    }

    if (req.method === 'DELETE' && pathname === '/api/ai/conversations') {
      store.ai_conversations = store.ai_conversations.filter((c) => c.user_id !== authUser.id);
      saveStore(store);
      return sendJson(res, 200, { ok: true });
    }

    if (req.method === 'POST' && pathname === '/api/ai/conversations') {
      const b = await readJsonBody(req);
      const now = new Date().toISOString();
      const conv = {
        id: `CONV-${10000 + crypto.randomInt(90000)}`,
        user_id: authUser.id,
        title: String(b.title || 'New Conversation').trim(),
        pinned: false,
        archived: false,
        created_at: now,
        updated_at: now,
        messages: [],
      };
      store.ai_conversations.unshift(conv);
      saveStore(store);
      return sendJson(res, 201, { conversation: conv });
    }

    if (req.method === 'GET' && pathname.startsWith('/api/ai/conversations/') && pathname.endsWith('/export')) {
      const cid = decodeURIComponent(pathname.slice('/api/ai/conversations/'.length, -'/export'.length));
      const conv = store.ai_conversations.find((c) => c.id === cid && c.user_id === authUser.id);
      if (!conv) return sendJson(res, 404, { error: 'Conversation not found.' });
      const md = [
        `# ${conv.title}`,
        `Created: ${conv.created_at}`,
        '',
        ...(conv.messages || []).map((m) => `**${m.sender === 'user' ? authUser.name : 'Ruh'}** (${m.created_at || ''}):\n${m.content}\n`),
      ].join('\n');
      return sendJson(res, 200, { filename: `${conv.id}.md`, markdown: md });
    }

    if (req.method === 'PATCH' && pathname.startsWith('/api/ai/conversations/')) {
      const cid = decodeURIComponent(pathname.slice('/api/ai/conversations/'.length));
      const conv = store.ai_conversations.find((c) => c.id === cid && c.user_id === authUser.id);
      if (!conv) return sendJson(res, 404, { error: 'Conversation not found.' });
      const b = await readJsonBody(req);
      if (b.title !== undefined && String(b.title).trim()) conv.title = String(b.title).trim().slice(0, 80);
      if (b.pinned !== undefined) conv.pinned = Boolean(b.pinned);
      if (b.archived !== undefined) conv.archived = Boolean(b.archived);
      conv.updated_at = new Date().toISOString();
      saveStore(store);
      return sendJson(res, 200, { conversation: conv });
    }

    if (req.method === 'DELETE' && pathname.startsWith('/api/ai/conversations/')) {
      const cid = decodeURIComponent(pathname.slice('/api/ai/conversations/'.length));
      const before = store.ai_conversations.length;
      store.ai_conversations = store.ai_conversations.filter((c) => !(c.id === cid && c.user_id === authUser.id));
      if (store.ai_conversations.length === before) return sendJson(res, 404, { error: 'Conversation not found.' });
      saveStore(store);
      return sendJson(res, 200, { ok: true });
    }

    if (req.method === 'GET' && pathname.startsWith('/api/ai/conversations/')) {
      const cid = decodeURIComponent(pathname.slice('/api/ai/conversations/'.length));
      const conv = store.ai_conversations.find((c) => c.id === cid && c.user_id === authUser.id);
      if (!conv) return sendJson(res, 404, { error: 'Conversation not found.' });
      return sendJson(res, 200, { conversation: conv });
    }

    if (req.method === 'POST' && pathname === '/api/ai/stream') {
      const b = await readJsonBody(req);
      const msg = String(b.message || '').trim();
      const isRegen = Boolean(b.regenerate);
      if (!msg && !isRegen) return sendJson(res, 400, { error: 'Message cannot be empty.' });

      const style = String(b.style || 'Warm');
      const quietMode = Boolean(b.quiet_mode);
      const mood = String(b.mood || 'breakup');
      const lang = String(b.lang || 'en');
      const now = new Date().toISOString();

      let conv = b.conversation_id
        ? store.ai_conversations.find((c) => c.id === b.conversation_id && c.user_id === authUser.id)
        : null;
      if (!conv) {
        conv = {
          id: `CONV-${10000 + crypto.randomInt(90000)}`,
          user_id: authUser.id,
          title: msg.length > 42 ? `${msg.slice(0, 42)}...` : (msg || 'Conversation'),
          pinned: false,
          archived: false,
          created_at: now,
          updated_at: now,
          messages: [],
        };
        store.ai_conversations.unshift(conv);
      } else if (conv.messages.length === 0 && conv.title === 'New Conversation' && msg) {
        conv.title = msg.length > 42 ? `${msg.slice(0, 42)}...` : msg;
      }

      if (typeof b.edit_from_index === 'number' && b.edit_from_index >= 0) {
        conv.messages = conv.messages.slice(0, b.edit_from_index);
      }
      if (isRegen && conv.messages.length > 0 && conv.messages[conv.messages.length - 1].sender === 'ai') {
        conv.messages.pop();
      }
      if (!isRegen) {
        conv.messages.push({ id: `MSG-${crypto.randomInt(100000, 999999)}`, user_id: authUser.id, sender: 'user', mood, lang, content: msg, created_at: now });
      }

      const lastUserMsg = [...conv.messages].reverse().find((m) => m.sender === 'user');
      const promptMsg = lastUserMsg ? lastUserMsg.content : msg;
      const hist = conv.messages.slice(0, -1);

      const userMemories = authUser.privacy_ruh_memory !== false
        ? store.ruh_memories.filter((m) => m.user_id === authUser.id).slice(0, 8)
        : [];
      const memContext = userMemories.length
        ? `\n[User-consented memories: ${userMemories.map((m) => `${m.category}: ${m.fact}`).join(' | ')}]`
        : '';

      res.writeHead(200, {
        'Content-Type': 'text/event-stream; charset=utf-8',
        'Cache-Control': 'no-cache, no-transform',
        Connection: 'keep-alive',
      });

      let fullReply = '';
      let engineUsed = 'ruh-empathetic';
      let aborted = false;
      let upstreamReq = null;
      req.on('close', () => {
        aborted = true;
        if (upstreamReq) upstreamReq.destroy();
      });

      const first = (authUser.name || 'Friend').split(' ')[0];
      const userCity = authUser.last_search_city || authUser.city || '';
      const sysPrompt = quietMode
        ? `You are Ruh in Calm Quiet Mode inside HEART. User: ${first}. Listen warmly in 1-2 short sentences. Never give unsolicited advice or push bookings.${memContext}`
        : `You are Ruh (${style} style) inside HEART. User: ${first}. City: ${userCity || 'unknown'}. Mood: ${mood}. Language: ${lang === 'hinglish' ? 'Natural Hinglish' : 'English'}. Never claim to be human, never push bookings during distress, use Markdown naturally when helpful.${memContext}`;

      if (store.settings.gemini_api_key && !/(marna|suicide|kill myself|end my life|jeena nahi|khatam kar|want to die|hurt myself)/.test(promptMsg.toLowerCase())) {
        try {
          await new Promise((resolve) => {
            const payload = JSON.stringify({
              systemInstruction: { parts: [{ text: sysPrompt }] },
              contents: [
                ...hist.slice(-12).map((h) => ({ role: h.sender === 'user' ? 'user' : 'model', parts: [{ text: h.content }] })),
                { role: 'user', parts: [{ text: promptMsg }] },
              ],
              generationConfig: { temperature: 0.86, maxOutputTokens: 512 },
            });
            const u = new URL(`https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:streamGenerateContent?alt=sse&key=${store.settings.gemini_api_key}`);
            upstreamReq = https.request(u, { method: 'POST', headers: { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(payload) } }, (upRes) => {
              engineUsed = 'gemini-2.5-flash-stream';
              let buf = '';
              upRes.on('data', (chunk) => {
                if (aborted) return;
                buf += chunk.toString('utf8');
                const lines = buf.split('\n');
                buf = lines.pop() || '';
                for (const ln of lines) {
                  if (!ln.startsWith('data: ')) continue;
                  try {
                    const parsedChunk = JSON.parse(ln.slice(6));
                    const delta = parsedChunk?.candidates?.[0]?.content?.parts?.[0]?.text || '';
                    if (delta) {
                      fullReply += delta;
                      res.write(`data: ${JSON.stringify({ delta })}\n\n`);
                    }
                  } catch {}
                }
              });
              upRes.on('end', resolve);
              upRes.on('error', resolve);
            });
            upstreamReq.on('error', resolve);
            upstreamReq.write(payload);
            upstreamReq.end();
          });
        } catch {}
      }

      if (!fullReply && !aborted) {
        const enriched = quietMode
          ? `[Style: Calm Listener / Quiet Mode] ${promptMsg}${memContext}`
          : `[Style: ${style}] ${promptMsg}${memContext}`;
        const fallback = await generateAiReply(authUser, mood, lang, enriched, hist, { ...store.settings, gemini_api_key: '' });
        fullReply = fallback.reply;
        engineUsed = fallback.engine;
        res.write(`data: ${JSON.stringify({ delta: fullReply })}\n\n`);
      }

      if (!aborted && fullReply) {
        const aEntry = { id: `MSG-${crypto.randomInt(100000, 999999)}`, user_id: authUser.id, sender: 'ai', mood, lang, content: fullReply, created_at: new Date().toISOString() };
        conv.messages.push(aEntry);
        conv.updated_at = aEntry.created_at;
        saveStore(store);
      }
      if (!aborted) {
        res.write(`data: ${JSON.stringify({ done: true, conversation_id: conv.id, title: conv.title, engine: engineUsed })}\n\n`);
        res.end();
      }
      return;
    }

    if (req.method === 'POST' && pathname === '/api/ai/chat') {
      const b = await readJsonBody(req);
      const msg = String(b.message || '').trim();
      if (!msg) return sendJson(res, 400, { error: 'Message cannot be empty.' });
      const style = String(b.style || 'Warm Companion');
      const quietMode = Boolean(b.quiet_mode);
      const mood = String(b.mood || 'breakup');
      const lang = String(b.lang || 'en');
      const now = new Date().toISOString();

      let conv = b.conversation_id
        ? store.ai_conversations.find((c) => c.id === b.conversation_id && c.user_id === authUser.id)
        : null;
      if (!conv) {
        conv = {
          id: `CONV-${10000 + crypto.randomInt(90000)}`,
          user_id: authUser.id,
          title: msg.length > 42 ? `${msg.slice(0, 42)}...` : msg,
          created_at: now,
          updated_at: now,
          messages: [],
        };
        store.ai_conversations.unshift(conv);
      } else if (conv.messages.length === 0 && conv.title === 'New Conversation') {
        conv.title = msg.length > 42 ? `${msg.slice(0, 42)}...` : msg;
      }

      const userMemories = authUser.privacy_ruh_memory !== false
        ? store.ruh_memories.filter((m) => m.user_id === authUser.id).slice(0, 8)
        : [];
      const memContext = userMemories.length
        ? `\n[User-consented memories: ${userMemories.map((m) => `${m.category}: ${m.fact}`).join(' | ')}]`
        : '';

      const hist = conv.messages || [];
      const uEntry = { user_id: authUser.id, sender: 'user', mood, lang, content: msg, created_at: now };
      conv.messages.push(uEntry);
      store.ai_messages.push(uEntry);

      const enrichedMsg = quietMode
        ? `[Style: Calm Listener / Quiet Mode — listen warmly in 1-2 short sentences, do NOT give unsolicited advice or suggest bookings] ${msg}${memContext}`
        : `[Style: ${style}] ${msg}${memContext}`;

      const aiRes = await generateAiReply(authUser, mood, lang, enrichedMsg, hist, store.settings);
      if ((mood === 'breakup' || mood === 'lonely') && !quietMode && userMemories.length) {
        const pref = userMemories[0].fact;
        if (!aiRes.reply.toLowerCase().includes(pref.toLowerCase().slice(0, 12))) {
          aiRes.memory_used = pref;
        }
      }
      const aEntry = { user_id: authUser.id, sender: 'ai', mood, lang, content: aiRes.reply, created_at: new Date().toISOString() };
      conv.messages.push(aEntry);
      conv.updated_at = aEntry.created_at;
      store.ai_messages.push(aEntry);
      saveStore(store);
      return sendJson(res, 200, { ...aiRes, conversation_id: conv.id, title: conv.title });
    }

    // RUH Consent-Based Long-Term Memory Brain
    if (req.method === 'GET' && pathname === '/api/ruh/memories') {
      return sendJson(res, 200, { memories: store.ruh_memories.filter((m) => m.user_id === authUser.id) });
    }

    if (req.method === 'POST' && pathname === '/api/ruh/memories') {
      const b = await readJsonBody(req);
      const fact = String(b.fact || '').trim();
      if (!fact) return sendJson(res, 400, { error: 'Memory text required.' });
      const item = {
        id: `RM-${1000 + crypto.randomInt(9000)}`,
        user_id: authUser.id,
        category: String(b.category || 'Personal Preferences'),
        fact,
        created_at: new Date().toISOString(),
      };
      store.ruh_memories.unshift(item);
      saveStore(store);
      return sendJson(res, 201, { memory: item });
    }

    if (req.method === 'DELETE' && pathname === '/api/ruh/memories') {
      store.ruh_memories = store.ruh_memories.filter((m) => m.user_id !== authUser.id);
      saveStore(store);
      return sendJson(res, 200, { ok: true });
    }

    if (req.method === 'PATCH' && pathname.startsWith('/api/ruh/memories/')) {
      const id = decodeURIComponent(pathname.slice('/api/ruh/memories/'.length));
      const mem = store.ruh_memories.find((m) => m.id === id && m.user_id === authUser.id);
      if (!mem) return sendJson(res, 404, { error: 'Memory not found.' });
      const b = await readJsonBody(req);
      if (b.fact !== undefined && String(b.fact).trim()) mem.fact = String(b.fact).trim();
      if (b.category !== undefined) mem.category = String(b.category).trim();
      saveStore(store);
      return sendJson(res, 200, { memory: mem });
    }

    if (req.method === 'DELETE' && pathname.startsWith('/api/ruh/memories/')) {
      const id = decodeURIComponent(pathname.slice('/api/ruh/memories/'.length));
      store.ruh_memories = store.ruh_memories.filter((m) => !(m.id === id && m.user_id === authUser.id));
      saveStore(store);
      return sendJson(res, 200, { ok: true });
    }

    // Memory Capsule & Emotional Journal
    if (req.method === 'GET' && pathname === '/api/memories') {
      const list = store.memories.filter((m) => m.user_id === authUser.id);
      return sendJson(res, 200, { memories: list });
    }

    if (req.method === 'POST' && pathname === '/api/memories') {
      const b = await readJsonBody(req);
      const mem = {
        id: `MEM-${1000 + crypto.randomInt(9000)}`,
        user_id: authUser.id,
        venue_name: String(b.venue_name || 'Personal Reflection').trim(),
        occasion: String(b.occasion || 'Reflection').trim(),
        mood: String(b.mood || 'Peaceful').trim(),
        note: String(b.note || '').trim(),
        memory_date: String(b.memory_date || new Date().toISOString().slice(0, 10)),
        created_at: new Date().toISOString(),
      };
      if (!mem.note) return sendJson(res, 400, { error: 'Please write a short memory or journal note.' });
      store.memories.unshift(mem);
      saveStore(store);
      return sendJson(res, 201, { memory: mem });
    }

    if (req.method === 'DELETE' && pathname.startsWith('/api/memories/')) {
      const id = decodeURIComponent(pathname.slice('/api/memories/'.length));
      const idx = store.memories.findIndex((m) => m.id === id && m.user_id === authUser.id);
      if (idx === -1) return sendJson(res, 404, { error: 'Memory not found.' });
      store.memories.splice(idx, 1);
      saveStore(store);
      return sendJson(res, 200, { ok: true });
    }

    // Group Decision Room & Split Calculator
    if (req.method === 'POST' && pathname === '/api/groups') {
      const b = await readJsonBody(req);
      const title = String(b.title || 'Weekend Squad Hangout').trim();
      const budget = Math.max(100, Number(b.budget_per_person) || 500);
      const candidates = Array.isArray(b.candidates) ? b.candidates.slice(0, 5) : [];
      const grp = {
        id: `GRP-${1000 + crypto.randomInt(9000)}`,
        creator_id: authUser.id,
        creator_name: authUser.name,
        title,
        budget_per_person: budget,
        candidates: candidates.map((c) => ({
          place_id: c.place_id || '',
          name: String(c.name || 'Venue'),
          seat: String(c.seat || 'Window Booth'),
          votes: c.initial_vote ? [authUser.name] : [],
        })),
        created_at: new Date().toISOString(),
      };
      store.groups.unshift(grp);
      saveStore(store);
      return sendJson(res, 201, { group: grp });
    }

    if (req.method === 'GET' && pathname === '/api/groups') {
      return sendJson(res, 200, { groups: store.groups.slice(0, 20) });
    }

    if (req.method === 'POST' && pathname.startsWith('/api/groups/') && pathname.endsWith('/vote')) {
      const id = decodeURIComponent(pathname.slice('/api/groups/'.length, -'/vote'.length));
      const b = await readJsonBody(req);
      const grp = store.groups.find((g) => g.id === id);
      if (!grp) return sendJson(res, 404, { error: 'Group room not found.' });
      const cand = grp.candidates[Number(b.candidate_index) || 0];
      if (!cand) return sendJson(res, 404, { error: 'Candidate option not found.' });
      if (!cand.votes.includes(authUser.name)) cand.votes.push(authUser.name);
      saveStore(store);
      return sendJson(res, 200, { group: grp });
    }

    // Safety Check-In & Moderation Report
    if (req.method === 'POST' && pathname === '/api/safety/checkin') {
      const b = await readJsonBody(req);
      const entry = {
        id: `CHK-${1000 + crypto.randomInt(9000)}`,
        user_id: authUser.id,
        user_name: authUser.name,
        booking_id: String(b.booking_id || ''),
        status: String(b.status || 'okay'),
        note: String(b.note || '').trim(),
        trusted_contact: authUser.trusted_contact_name ? `${authUser.trusted_contact_name} (${authUser.trusted_contact_phone})` : 'Not set',
        created_at: new Date().toISOString(),
      };
      store.safety_reports.unshift(entry);
      saveStore(store);
      return sendJson(res, 201, { checkin: entry });
    }

    if (req.method === 'POST' && pathname === '/api/safety/report') {
      const b = await readJsonBody(req);
      const rep = {
        id: `REP-${1000 + crypto.randomInt(9000)}`,
        user_id: authUser.id,
        user_name: authUser.name,
        target_type: String(b.target_type || 'venue'),
        target_name: String(b.target_name || '').trim(),
        reason: String(b.reason || '').trim(),
        status: 'open',
        created_at: new Date().toISOString(),
      };
      if (!rep.reason) return sendJson(res, 400, { error: 'Please describe the safety concern.' });
      store.safety_reports.unshift(rep);
      saveStore(store);
      return sendJson(res, 201, { report: rep });
    }

    if (req.method === 'GET' && pathname === '/api/wallet/ledger') {
      const list = store.wallet_ledger.filter((tx) => tx.user_id === authUser.id);
      return sendJson(res, 200, { balance: authUser.heart_coins || 0, ledger: list });
    }

    if (req.method === 'GET' && pathname === '/api/admin/overview') {
      if (authUser.role !== 'admin') return sendJson(res, 403, { error: 'Master Admin access required.' });
      const gmv = store.bookings.reduce((s, b) => s + (b.est_bill || 0), 0);
      const uFees = store.bookings.reduce((s, b) => s + (b.user_fee || 0), 0);
      const cFees = store.bookings.reduce((s, b) => s + (b.cafe_fee || 0), 0);

      const fullUsers = store.users.map((u) => ({
        ...sanitizeUser(u),
        student_id_image: u.student_id_image || '',
        bookings_count: store.bookings.filter((b) => b.user_id === u.id).length,
      }));

      return sendJson(res, 200, {
        metrics: {
          users_count: store.users.length,
          student_count: store.users.filter((u) => u.segment === 'student').length,
          pending_student_verifications: store.users.filter((u) => u.student_verification_status === 'pending').length,
          venues_count: Object.keys(store.venues).length,
          total_bookings: store.bookings.length,
          total_gmv: gmv,
          total_user_fees: uFees,
          total_cafe_fees: cFees,
        },
        network: {
          local_url: `http://127.0.0.1:${PORT}`,
          lan_urls: getLanUrls(PORT),
        },
        settings: {
          user_convenience_fee: store.settings.user_convenience_fee,
          cafe_commission_pct: store.settings.cafe_commission_pct,
          student_discount_pct: store.settings.student_discount_pct,
          has_google_key: Boolean(store.settings.google_places_api_key),
          has_foursquare_key: Boolean(store.settings.foursquare_api_key),
          has_gemini_key: Boolean(store.settings.gemini_api_key),
        },
        users: fullUsers,
        safety_reports: store.safety_reports.slice(0, 40),
        wallet_ledger: store.wallet_ledger.slice(0, 40),
        bookings: store.bookings.map((b) => {
          const u = store.users.find((x) => x.id === b.user_id);
          return {
            ...b,
            guest_name: u ? u.name : 'Guest',
            guest_email: u ? u.email : '',
            guest_phone: u ? u.phone : '',
          };
        }),
      });
    }

    if (req.method === 'PATCH' && pathname.startsWith('/api/admin/students/')) {
      if (authUser.role !== 'admin') return sendJson(res, 403, { error: 'Master Admin access required.' });
      const targetId = Number(pathname.slice('/api/admin/students/'.length));
      const targetUser = store.users.find((u) => u.id === targetId);
      if (!targetUser) return sendJson(res, 404, { error: 'User not found.' });
      const b = await readJsonBody(req);
      const decision = b.decision === 'verified' ? 'verified' : 'rejected';
      targetUser.student_verification_status = decision;
      targetUser.student_verified = decision === 'verified';
      saveStore(store);
      return sendJson(res, 200, { ok: true, status: decision });
    }

    if (req.method === 'PATCH' && pathname.startsWith('/api/admin/venues/') && pathname.endsWith('/feature')) {
      if (authUser.role !== 'admin') return sendJson(res, 403, { error: 'Master Admin access required.' });
      const pid = decodeURIComponent(pathname.slice('/api/admin/venues/'.length, -'/feature'.length));
      const v = store.venues[pid];
      if (!v) return sendJson(res, 404, { error: 'Venue not found.' });
      const b = await readJsonBody(req);
      v.featured = Boolean(b.featured);
      saveStore(store);
      return sendJson(res, 200, { ok: true, featured: v.featured });
    }

    if (req.method === 'PATCH' && pathname === '/api/admin/settings') {
      if (authUser.role !== 'admin') return sendJson(res, 403, { error: 'Master Admin access required.' });
      const b = await readJsonBody(req);
      if (b.user_convenience_fee !== undefined) store.settings.user_convenience_fee = Math.max(0, Number(b.user_convenience_fee));
      if (b.cafe_commission_pct !== undefined) store.settings.cafe_commission_pct = Math.max(1, Math.min(30, Number(b.cafe_commission_pct)));
      if (b.student_discount_pct !== undefined) store.settings.student_discount_pct = Math.max(0, Math.min(50, Number(b.student_discount_pct)));
      if (b.google_places_api_key) store.settings.google_places_api_key = String(b.google_places_api_key).trim();
      if (b.foursquare_api_key) store.settings.foursquare_api_key = String(b.foursquare_api_key).trim();
      if (b.gemini_api_key) store.settings.gemini_api_key = String(b.gemini_api_key).trim();
      saveStore(store);
      return sendJson(res, 200, { ok: true });
    }

    // HEART Moment Engine & Personal Concierge
    if (req.method === 'POST' && pathname === '/api/moments/plan') {
      const b = await readJsonBody(req);
      const who = String(b.who || 'partner');
      const why = String(b.why || 'anniversary');
      const what = String(b.what || 'dining');
      const budget = Math.max(200, Number(b.budget) || 1500);
      const cityFilter = String(b.city || '').trim().toLowerCase();
      const accessible = Boolean(b.accessibility_needed || who === 'parents');

      const allVenues = Object.values(store.venues).map((v) => enrichVenue(store, v));
      const matching = allVenues.filter((v) => {
        if (cityFilter && !`${v.city} ${v.address} ${v.name}`.toLowerCase().includes(cityFilter)) return false;
        return (v.price_per_person || 450) * 2 <= budget * 1.15;
      });
      const chosen = (matching.length ? matching : allVenues).slice(0, 3);
      const seat = who === 'parents' || accessible ? 'Window Booth' : who === 'partner' ? 'Candlelit Private Corner' : who === 'friends' ? 'Rooftop Sunset Lounge' : 'Quiet Study Pod';

      return sendJson(res, 200, {
        plan: {
          who,
          why,
          what,
          budget,
          recommended_seat: seat,
          senior_comfort: who === 'parents' || accessible,
          venues: chosen,
          estimated_venue_cost: chosen[0] ? (chosen[0].price_per_person || 450) * 2 : 900,
          transparency_note: chosen.length ? 'Matched from real cached/discovered venues.' : 'Search a city first to populate live venue options.',
        },
      });
    }

    // Relationship Circles (Consent-Based: Couple / Friends / Family / Golden Years / Long Distance)
    if (req.method === 'GET' && pathname === '/api/circles') {
      const mine = store.circles.filter((c) => c.members.some((m) => m.user_id === authUser.id));
      return sendJson(res, 200, { circles: mine });
    }

    if (req.method === 'POST' && pathname === '/api/circles') {
      const b = await readJsonBody(req);
      const circle = {
        id: `CIR-${1000 + crypto.randomInt(9000)}`,
        invite_code: `HEART-${crypto.randomBytes(3).toString('hex').toUpperCase()}`,
        type: String(b.type || 'couple'),
        title: String(b.title || 'Our HEART Circle').trim(),
        love_language: String(b.love_language || 'Quality Time'),
        partner_city: String(b.partner_city || '').trim(),
        members: [{ user_id: authUser.id, name: authUser.name, role: 'creator', accepted: true }],
        events: [],
        milestones: [],
        created_at: new Date().toISOString(),
      };
      store.circles.unshift(circle);
      saveStore(store);
      return sendJson(res, 201, { circle });
    }

    if (req.method === 'POST' && pathname === '/api/circles/join') {
      const b = await readJsonBody(req);
      const code = String(b.invite_code || '').trim().toUpperCase();
      const circle = store.circles.find((c) => c.invite_code === code);
      if (!circle) return sendJson(res, 404, { error: 'Invite code not found.' });
      if (!circle.members.some((m) => m.user_id === authUser.id)) {
        circle.members.push({ user_id: authUser.id, name: authUser.name, role: 'member', accepted: true });
        saveStore(store);
      }
      return sendJson(res, 200, { circle });
    }

    if (req.method === 'POST' && pathname.startsWith('/api/circles/') && pathname.endsWith('/events')) {
      const id = decodeURIComponent(pathname.slice('/api/circles/'.length, -'/events'.length));
      const circle = store.circles.find((c) => c.id === id && c.members.some((m) => m.user_id === authUser.id));
      if (!circle) return sendJson(res, 404, { error: 'Circle not found or access denied.' });
      const b = await readJsonBody(req);
      const ev = {
        id: `EV-${1000 + crypto.randomInt(9000)}`,
        title: String(b.title || 'Special Date').trim(),
        event_date: String(b.event_date || new Date().toISOString().slice(0, 10)),
        kind: String(b.kind || 'Anniversary'),
        note: String(b.note || '').trim(),
      };
      circle.events.unshift(ev);
      saveStore(store);
      return sendJson(res, 201, { circle });
    }

    if (req.method === 'POST' && pathname.startsWith('/api/circles/') && pathname.endsWith('/milestones')) {
      const id = decodeURIComponent(pathname.slice('/api/circles/'.length, -'/milestones'.length));
      const circle = store.circles.find((c) => c.id === id && c.members.some((m) => m.user_id === authUser.id));
      if (!circle) return sendJson(res, 404, { error: 'Circle not found or access denied.' });
      const b = await readJsonBody(req);
      circle.milestones.unshift({
        id: `MS-${1000 + crypto.randomInt(9000)}`,
        title: String(b.title || 'First Coffee Together').trim(),
        date: String(b.date || new Date().toISOString().slice(0, 10)),
        caption: String(b.caption || '').trim(),
      });
      saveStore(store);
      return sendJson(res, 201, { circle });
    }

    // Open Table (Public-Venue Group Experiences with Host Approval)
    if (req.method === 'GET' && pathname === '/api/opentable') {
      return sendJson(res, 200, { tables: store.opentables.slice(0, 30) });
    }

    if (req.method === 'POST' && pathname === '/api/opentable') {
      if ((authUser.age || 18) < 18) return sendJson(res, 403, { error: 'Must be 18+ to host a public Open Table.' });
      const b = await readJsonBody(req);
      const tbl = {
        id: `OT-${1000 + crypto.randomInt(9000)}`,
        host_id: authUser.id,
        host_name: authUser.name,
        title: String(b.title || 'Sunday Coffee & Books').trim(),
        venue_name: String(b.venue_name || 'Public Partner Cafe').trim(),
        place_id: String(b.place_id || ''),
        datetime: String(b.datetime || '2026-12-21 17:00'),
        capacity: Math.max(2, Math.min(20, Number(b.capacity) || 6)),
        requests: [],
        approved_members: [{ user_id: authUser.id, name: authUser.name }],
        created_at: new Date().toISOString(),
      };
      store.opentables.unshift(tbl);
      saveStore(store);
      return sendJson(res, 201, { table: tbl });
    }

    if (req.method === 'POST' && pathname.startsWith('/api/opentable/') && pathname.endsWith('/join')) {
      if ((authUser.age || 18) < 18) return sendJson(res, 403, { error: 'Must be 18+ to join.' });
      const id = decodeURIComponent(pathname.slice('/api/opentable/'.length, -'/join'.length));
      const tbl = store.opentables.find((t) => t.id === id);
      if (!tbl) return sendJson(res, 404, { error: 'Open Table not found.' });
      if (tbl.approved_members.length >= tbl.capacity) return sendJson(res, 400, { error: 'Table is at full capacity.' });
      if (!tbl.requests.some((r) => r.user_id === authUser.id) && !tbl.approved_members.some((m) => m.user_id === authUser.id)) {
        tbl.requests.push({ user_id: authUser.id, name: authUser.name, requested_at: new Date().toISOString() });
        saveStore(store);
      }
      return sendJson(res, 200, { table: tbl });
    }

    if (req.method === 'POST' && pathname.startsWith('/api/opentable/') && pathname.endsWith('/approve')) {
      const id = decodeURIComponent(pathname.slice('/api/opentable/'.length, -'/approve'.length));
      const tbl = store.opentables.find((t) => t.id === id && t.host_id === authUser.id);
      if (!tbl) return sendJson(res, 404, { error: 'Only the host can approve requests.' });
      const b = await readJsonBody(req);
      const uid = Number(b.user_id);
      const reqItem = tbl.requests.find((r) => r.user_id === uid);
      if (reqItem && tbl.approved_members.length < tbl.capacity) {
        tbl.requests = tbl.requests.filter((r) => r.user_id !== uid);
        tbl.approved_members.push({ user_id: reqItem.user_id, name: reqItem.name });
        saveStore(store);
      }
      return sendJson(res, 200, { table: tbl });
    }

    // Digital Menu (Partner-Managed Inventory)
    if (req.method === 'GET' && pathname.startsWith('/api/menus/')) {
      const placeId = decodeURIComponent(pathname.slice('/api/menus/'.length));
      return sendJson(res, 200, { items: store.menus[placeId] || [] });
    }

    if (req.method === 'POST' && pathname === '/api/menus') {
      if (!['cafe_partner', 'admin'].includes(authUser.role)) return sendJson(res, 403, { error: 'Partner role required.' });
      const b = await readJsonBody(req);
      const placeId = String(b.place_id || '').trim();
      if (!placeId) return sendJson(res, 400, { error: 'place_id required.' });
      if (!Array.isArray(store.menus[placeId])) store.menus[placeId] = [];
      const item = {
        id: `MNU-${1000 + crypto.randomInt(9000)}`,
        name: String(b.name || '').trim(),
        price: Math.max(10, Number(b.price) || 199),
        ingredients: String(b.ingredients || '').trim(),
        allergens: String(b.allergens || 'None declared').trim(),
        available: b.available !== false,
      };
      if (!item.name) return sendJson(res, 400, { error: 'Menu item name required.' });
      store.menus[placeId].push(item);
      saveStore(store);
      return sendJson(res, 201, { item, items: store.menus[placeId] });
    }

    // Waitlist & Queue Pass
    if (req.method === 'GET' && pathname === '/api/waitlist') {
      const mine = store.waitlists.filter((w) => w.user_id === authUser.id || authUser.role === 'admin' || authUser.role === 'cafe_partner');
      return sendJson(res, 200, { waitlist: mine });
    }

    if (req.method === 'POST' && pathname === '/api/waitlist') {
      const b = await readJsonBody(req);
      const placeId = String(b.place_id || '').trim();
      const dup = store.waitlists.find((w) => w.user_id === authUser.id && w.place_id === placeId && w.status === 'waiting');
      if (dup) return sendJson(res, 409, { error: 'Already in waitlist for this venue.' });
      const pos = store.waitlists.filter((w) => w.place_id === placeId && w.status === 'waiting').length + 1;
      const entry = {
        id: `WL-${1000 + crypto.randomInt(9000)}`,
        user_id: authUser.id,
        user_name: authUser.name,
        place_id: placeId,
        venue_name: String(b.venue_name || 'Venue'),
        guests: Math.max(1, Number(b.guests) || 2),
        position: pos,
        status: 'waiting',
        created_at: new Date().toISOString(),
      };
      store.waitlists.push(entry);
      saveStore(store);
      return sendJson(res, 201, { entry });
    }

    // Gift Cards, Registry & Memberships
    if (req.method === 'GET' && pathname === '/api/giftcards') {
      return sendJson(res, 200, {
        giftcards: store.giftcards.filter((g) => g.creator_id === authUser.id || g.redeemed_by === authUser.id),
        memberships: store.memberships.filter((m) => m.user_id === authUser.id),
        registry: store.registry.filter((r) => r.user_id === authUser.id),
      });
    }

    if (req.method === 'POST' && pathname === '/api/giftcards') {
      const b = await readJsonBody(req);
      const amount = Math.max(100, Math.min(25000, Number(b.amount) || 500));
      const card = {
        id: `GC-${1000 + crypto.randomInt(9000)}`,
        code: `GIFT-${crypto.randomBytes(3).toString('hex').toUpperCase()}`,
        creator_id: authUser.id,
        amount,
        recipient_name: String(b.recipient_name || '').trim(),
        message: String(b.message || '').trim(),
        status: 'active',
        redeemed_by: null,
        created_at: new Date().toISOString(),
      };
      store.giftcards.unshift(card);
      saveStore(store);
      return sendJson(res, 201, { giftcard: card });
    }

    if (req.method === 'POST' && pathname === '/api/giftcards/redeem') {
      const b = await readJsonBody(req);
      const code = String(b.code || '').trim().toUpperCase();
      const card = store.giftcards.find((g) => g.code === code && g.status === 'active');
      if (!card) return sendJson(res, 404, { error: 'Active gift card not found.' });
      card.status = 'redeemed';
      card.redeemed_by = authUser.id;
      authUser.heart_coins = (authUser.heart_coins || 0) + card.amount;
      store.wallet_ledger.unshift({
        id: `TX-${10000 + crypto.randomInt(90000)}`,
        user_id: authUser.id,
        type: 'giftcard',
        amount: card.amount,
        reason: `Gift Card Redeemed (${card.code})`,
        balance_after: authUser.heart_coins,
        created_at: new Date().toISOString(),
      });
      saveStore(store);
      return sendJson(res, 200, { ok: true, balance: authUser.heart_coins });
    }

    if (req.method === 'POST' && pathname === '/api/memberships') {
      const b = await readJsonBody(req);
      const plan = String(b.plan || 'Moments Plus');
      const m = {
        id: `MEMB-${1000 + crypto.randomInt(9000)}`,
        user_id: authUser.id,
        plan,
        status: 'active',
        started_at: new Date().toISOString(),
      };
      store.memberships = store.memberships.filter((x) => x.user_id !== authUser.id);
      store.memberships.push(m);
      saveStore(store);
      return sendJson(res, 201, { membership: m });
    }

    if (req.method === 'POST' && pathname === '/api/registry') {
      const b = await readJsonBody(req);
      const item = {
        id: `REG-${1000 + crypto.randomInt(9000)}`,
        user_id: authUser.id,
        item_name: String(b.item_name || '').trim(),
        occasion: String(b.occasion || 'Anniversary'),
        created_at: new Date().toISOString(),
      };
      if (!item.item_name) return sendJson(res, 400, { error: 'Gift item name required.' });
      store.registry.unshift(item);
      saveStore(store);
      return sendJson(res, 201, { item });
    }

    // Lost & Found + Future-Self Letters
    if (req.method === 'GET' && pathname === '/api/lostfound') {
      return sendJson(res, 200, { items: store.lostfound.slice(0, 30) });
    }

    if (req.method === 'POST' && pathname === '/api/lostfound') {
      const b = await readJsonBody(req);
      const entry = {
        id: `LF-${1000 + crypto.randomInt(9000)}`,
        user_id: authUser.id,
        venue_name: String(b.venue_name || '').trim(),
        description: String(b.description || '').trim(),
        status: 'open',
        created_at: new Date().toISOString(),
      };
      if (!entry.description) return sendJson(res, 400, { error: 'Description required.' });
      store.lostfound.unshift(entry);
      saveStore(store);
      return sendJson(res, 201, { item: entry });
    }

    if (req.method === 'GET' && pathname === '/api/memories/letters') {
      return sendJson(res, 200, { letters: store.letters.filter((l) => l.user_id === authUser.id) });
    }

    if (req.method === 'POST' && pathname === '/api/memories/letters') {
      const b = await readJsonBody(req);
      const ltr = {
        id: `LTR-${1000 + crypto.randomInt(9000)}`,
        user_id: authUser.id,
        unlock_date: String(b.unlock_date || '2027-01-01'),
        title: String(b.title || 'To Future Me').trim(),
        body: String(b.body || '').trim(),
        created_at: new Date().toISOString(),
      };
      if (!ltr.body) return sendJson(res, 400, { error: 'Letter body required.' });
      store.letters.unshift(ltr);
      saveStore(store);
      return sendJson(res, 201, { letter: ltr });
    }

    // HEART Time Capsules (Scheduled Unlocking)
    if (req.method === 'GET' && pathname === '/api/capsules') {
      const now = new Date();
      const list = store.capsules
        .filter((c) => c.user_id === authUser.id || (c.shared_with || '').toLowerCase() === authUser.email)
        .map((c) => {
          const unlocked = now >= new Date(`${c.unlock_date}T00:00:00Z`);
          return {
            ...c,
            unlocked,
            content: unlocked ? c.content : 'Locked until scheduled unlock date.',
          };
        });
      return sendJson(res, 200, { capsules: list });
    }

    if (req.method === 'POST' && pathname === '/api/capsules') {
      const b = await readJsonBody(req);
      const cap = {
        id: `CAP-${1000 + crypto.randomInt(9000)}`,
        user_id: authUser.id,
        title: String(b.title || 'Our Memory Capsule').trim(),
        unlock_date: String(b.unlock_date || '2027-12-19'),
        shared_with: String(b.shared_with || '').trim(),
        content: String(b.content || '').trim(),
        created_at: new Date().toISOString(),
      };
      if (!cap.content) return sendJson(res, 400, { error: 'Capsule memory message required.' });
      store.capsules.unshift(cap);
      saveStore(store);
      return sendJson(res, 201, { capsule: { ...cap, unlocked: new Date() >= new Date(`${cap.unlock_date}T00:00:00Z`) } });
    }

    // HEART Random Acts of Love
    if (req.method === 'GET' && pathname === '/api/acts-of-love') {
      return sendJson(res, 200, { acts: store.acts_of_love.filter((a) => a.user_id === authUser.id) });
    }

    if (req.method === 'POST' && pathname === '/api/acts-of-love') {
      const b = await readJsonBody(req);
      const act = {
        id: `ACT-${1000 + crypto.randomInt(9000)}`,
        user_id: authUser.id,
        recipient_name: String(b.recipient_name || 'Someone Special').trim(),
        city: String(b.city || authUser.city || '').trim(),
        gesture: String(b.gesture || 'Surprise Coffee & Note'),
        anonymous: Boolean(b.anonymous),
        message: String(b.message || '').trim(),
        status: 'scheduled',
        created_at: new Date().toISOString(),
      };
      store.acts_of_love.unshift(act);
      saveStore(store);
      return sendJson(res, 201, { act });
    }

    // HEART Life Chapters & Generations Bridge
    if (req.method === 'GET' && pathname === '/api/chapters') {
      return sendJson(res, 200, { chapters: store.chapters.filter((ch) => ch.user_id === authUser.id) });
    }

    if (req.method === 'POST' && pathname === '/api/chapters') {
      const b = await readJsonBody(req);
      const ch = {
        id: `CHP-${1000 + crypto.randomInt(9000)}`,
        user_id: authUser.id,
        chapter: String(b.chapter || 'College Life'),
        title: String(b.title || '').trim(),
        story: String(b.story || '').trim(),
        created_at: new Date().toISOString(),
      };
      if (!ch.title || !ch.story) return sendJson(res, 400, { error: 'Chapter title and story required.' });
      store.chapters.unshift(ch);
      saveStore(store);
      return sendJson(res, 201, { item: ch });
    }

    // HEART Real-World Treasure Hunt (Venue Verification -> Heart Coins)
    if (req.method === 'GET' && pathname === '/api/treasure-hunt') {
      return sendJson(res, 200, { claims: store.treasure_claims.filter((t) => t.user_id === authUser.id) });
    }

    if (req.method === 'POST' && pathname === '/api/treasure-hunt') {
      const b = await readJsonBody(req);
      const code = String(b.venue_code || '').trim().toUpperCase();
      const challenge = String(b.challenge || 'Discover a Hidden Cafe');
      if (code.length < 4) return sendJson(res, 400, { error: 'Enter a valid 4+ character venue verification code.' });
      const claim = {
        id: `TH-${1000 + crypto.randomInt(9000)}`,
        user_id: authUser.id,
        challenge,
        venue_code: code,
        coins_awarded: 25,
        created_at: new Date().toISOString(),
      };
      store.treasure_claims.unshift(claim);
      authUser.heart_coins = (authUser.heart_coins || 0) + 25;
      store.wallet_ledger.unshift({
        id: `TX-${10000 + crypto.randomInt(90000)}`,
        user_id: authUser.id,
        type: 'treasure_hunt',
        amount: 25,
        reason: `Treasure Hunt Verified (${challenge})`,
        balance_after: authUser.heart_coins,
        created_at: new Date().toISOString(),
      });
      saveStore(store);
      return sendJson(res, 201, { claim, balance: authUser.heart_coins });
    }

    // HEART Live Event Universe (Music, Poetry, Workshops, Book Clubs)
    if (req.method === 'GET' && pathname === '/api/events') {
      return sendJson(res, 200, { events: store.live_events.slice(0, 30) });
    }

    if (req.method === 'POST' && pathname === '/api/events') {
      const b = await readJsonBody(req);
      const ev = {
        id: `EVT-${1000 + crypto.randomInt(9000)}`,
        creator_id: authUser.id,
        title: String(b.title || '').trim(),
        category: String(b.category || 'Poetry Night'),
        venue_name: String(b.venue_name || '').trim(),
        event_date: String(b.event_date || '2026-12-24 19:00'),
        attendees: [authUser.name],
        created_at: new Date().toISOString(),
      };
      if (!ev.title || !ev.venue_name) return sendJson(res, 400, { error: 'Event title and venue required.' });
      store.live_events.unshift(ev);
      saveStore(store);
      return sendJson(res, 201, { event: ev });
    }

    if (req.method === 'POST' && pathname.startsWith('/api/events/') && pathname.endsWith('/rsvp')) {
      const id = decodeURIComponent(pathname.slice('/api/events/'.length, -'/rsvp'.length));
      const ev = store.live_events.find((e) => e.id === id);
      if (!ev) return sendJson(res, 404, { error: 'Event not found.' });
      if (!ev.attendees.includes(authUser.name)) {
        ev.attendees.push(authUser.name);
        saveStore(store);
      }
      return sendJson(res, 200, { event: ev });
    }

    // HEART Event Studio & Guest/Invitation Manager
    if (req.method === 'GET' && pathname === '/api/event-plans') {
      const mine = store.event_plans.filter((p) => p.user_id === authUser.id);
      return sendJson(res, 200, { plans: mine });
    }

    if (req.method === 'POST' && pathname === '/api/event-plans') {
      const b = await readJsonBody(req);
      const guests = Math.max(1, Math.min(300, Number(b.guests) || 10));
      const addons = Array.isArray(b.addons) ? b.addons : [];
      const addonsCost = addons.reduce((s, a) => s + (Number(a.price) || 0), 0);
      const perGuest = Math.max(200, Number(b.per_guest_budget) || 450);
      const plan = {
        id: `EVTPLAN-${1000 + crypto.randomInt(9000)}`,
        invite_code: `INV-${crypto.randomBytes(3).toString('hex').toUpperCase()}`,
        user_id: authUser.id,
        category: String(b.category || 'Birthdays'),
        occasion: String(b.occasion || 'Birthday Dinner'),
        venue_name: String(b.venue_name || 'Partner Venue').trim(),
        place_id: String(b.place_id || ''),
        seat_zone: String(b.seat_zone || 'Rooftop Sunset Lounge'),
        event_date: String(b.event_date || '2026-12-26'),
        event_time: String(b.event_time || '19:30'),
        guests,
        addons,
        total_budget: guests * perGuest + addonsCost,
        surprise_mode: Boolean(b.surprise_mode),
        secret_message: String(b.secret_message || '').trim(),
        guest_list: [],
        status: 'planned',
        created_at: new Date().toISOString(),
      };
      store.event_plans.unshift(plan);
      saveStore(store);
      return sendJson(res, 201, { plan });
    }

    if (req.method === 'POST' && pathname.startsWith('/api/event-plans/') && pathname.endsWith('/guests')) {
      const id = decodeURIComponent(pathname.slice('/api/event-plans/'.length, -'/guests'.length));
      const plan = store.event_plans.find((p) => p.id === id && p.user_id === authUser.id);
      if (!plan) return sendJson(res, 404, { error: 'Event plan not found.' });
      const b = await readJsonBody(req);
      const g = {
        id: `GST-${1000 + crypto.randomInt(9000)}`,
        name: String(b.name || '').trim(),
        contact: String(b.contact || '').trim(),
        rsvp: 'pending',
      };
      if (!g.name) return sendJson(res, 400, { error: 'Guest name required.' });
      plan.guest_list.push(g);
      saveStore(store);
      return sendJson(res, 201, { plan });
    }

    if (req.method === 'POST' && pathname.startsWith('/api/event-plans/') && pathname.endsWith('/rsvp')) {
      const id = decodeURIComponent(pathname.slice('/api/event-plans/'.length, -'/rsvp'.length));
      const plan = store.event_plans.find((p) => p.id === id && p.user_id === authUser.id);
      if (!plan) return sendJson(res, 404, { error: 'Event plan not found.' });
      const b = await readJsonBody(req);
      const guest = plan.guest_list.find((g) => g.id === b.guest_id);
      if (!guest) return sendJson(res, 404, { error: 'Guest not found.' });
      guest.rsvp = ['confirmed', 'declined', 'checked_in'].includes(b.rsvp) ? b.rsvp : 'confirmed';
      saveStore(store);
      return sendJson(res, 200, { plan });
    }

    return sendJson(res, 404, { error: 'API route not found' });
  } catch (err) {
    return sendJson(res, 500, { error: err.message || 'Server error' });
  }
});

server.listen(PORT, '0.0.0.0', () => {
  const lans = getLanUrls(PORT);
  console.log(`HEART server running at http://127.0.0.1:${PORT}`);
  if (lans.length) console.log(`LAN Share URL(s): ${lans.join(', ')}`);
});
