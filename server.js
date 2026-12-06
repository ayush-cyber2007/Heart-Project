const crypto = require('crypto');
const fs = require('fs');
const http = require('http');
const https = require('https');
const os = require('os');
const path = require('path');

const ROOT = __dirname;
const PUBLIC_DIR = path.join(ROOT, 'public');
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
      const seg = parsed.searchParams.get('segment') || 'all';
      const intent = parsed.searchParams.get('intent') || 'all';
      const city = (parsed.searchParams.get('city') || '').trim().toLowerCase();
      const list = store.users.filter((u) => {
        if (!u.spark_enabled || (authUser && u.id === authUser.id)) return false;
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

    if (req.method === 'PATCH' && pathname.startsWith('/api/venues/')) {
      const pid = decodeURIComponent(pathname.slice('/api/venues/'.length));
      const v = store.venues[pid];
      if (!v) return sendJson(res, 404, { error: 'Venue not found.' });
      if (authUser.role !== 'admin' && v.owner_user_id !== authUser.id) return sendJson(res, 403, { error: 'Not authorized.' });
      const b = await readJsonBody(req);
      if (b.offer_text !== undefined) v.offer_text = b.offer_text;
      if (b.student_perk !== undefined) v.student_perk = b.student_perk;
      if (b.special_event !== undefined) v.special_event = b.special_event;
      if (b.price_per_person !== undefined) v.price_per_person = Math.max(100, Number(b.price_per_person) || 450);
      if (b.vip_available !== undefined) v.vip_available = Boolean(b.vip_available);
      saveStore(store);
      return sendJson(res, 200, { ok: true });
    }

    if (req.method === 'POST' && pathname === '/api/bookings') {
      const b = await readJsonBody(req);
      const v = store.venues[b.place_id];
      if (!v) return sendJson(res, 404, { error: 'Venue not found.' });
      const guests = Math.max(1, Math.min(30, Number(b.guests) || 2));
      const gross = guests * (v.price_per_person || 450);
      const guestSegment = String(b.guest_segment || authUser.segment || 'general');

      // Anti-abuse guard: ONLY verified students get the automatic Student Plan discount!
      const isVerifiedStu = Boolean(authUser.student_verified);
      const stuDisc = (guestSegment === 'student' && isVerifiedStu)
        ? Math.round((gross * store.settings.student_discount_pct) / 100)
        : 0;

      const estBill = Math.max(100, gross - stuDisc);
      const uFee = store.settings.user_convenience_fee;
      const cFee = Math.round((estBill * store.settings.cafe_commission_pct) / 100);
      const bk = {
        id: `BK-${1000 + crypto.randomInt(9000)}`,
        user_id: authUser.id,
        place_id: v.place_id,
        venue_name: v.name,
        occasion: b.occasion || 'Private Moment',
        guest_segment: guestSegment,
        space_type: b.space_type || 'Lounge',
        guests,
        booking_datetime: b.booking_datetime || '2026-12-12 19:30',
        est_bill: estBill,
        student_discount_amt: stuDisc,
        user_fee: uFee,
        cafe_fee: cFee,
        wingman_note: String(b.wingman_note || ''),
        friends_list: String(b.friends_list || ''),
        guardian_pin: `HRT-${1000 + crypto.randomInt(9000)}`,
        status: 'pending',
        rated: false,
        created_at: new Date().toISOString(),
      };
      store.bookings.unshift(bk);
      authUser.heart_coins = (authUser.heart_coins || 0) + uFee;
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

    if (req.method === 'POST' && pathname === '/api/ai/chat') {
      const b = await readJsonBody(req);
      const msg = String(b.message || '').trim();
      if (!msg) return sendJson(res, 400, { error: 'Message cannot be empty.' });
      const hist = store.ai_messages.filter((m) => m.user_id === authUser.id);
      store.ai_messages.push({ user_id: authUser.id, sender: 'user', mood: b.mood || 'breakup', lang: b.lang || 'en', content: msg, created_at: new Date().toISOString() });
      const aiRes = await generateAiReply(authUser, b.mood || 'breakup', b.lang || 'en', msg, hist, store.settings);
      store.ai_messages.push({ user_id: authUser.id, sender: 'ai', mood: b.mood || 'breakup', lang: b.lang || 'en', content: aiRes.reply, created_at: new Date().toISOString() });
      saveStore(store);
      return sendJson(res, 200, aiRes);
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
