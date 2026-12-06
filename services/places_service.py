import json
import re
import sqlite3
import urllib.parse
import urllib.request
from typing import Any

USER_AGENT = "HEART-Hospitality-Platform/2.1"


def _http_json(url: str, method: str = "GET", headers: dict[str, str] | None = None, body: dict | None = None, timeout: int = 12) -> Any:
    hdrs = {"User-Agent": USER_AGENT}
    if headers:
        hdrs.update(headers)
    data = None
    if body is not None:
        data = json.dumps(body).encode("utf-8")
        hdrs.setdefault("Content-Type", "application/json")
    req = urllib.request.Request(url, data=data, headers=hdrs, method=method)
    with urllib.request.urlopen(req, timeout=timeout) as resp:
        return json.loads(resp.read().decode("utf-8"))


def _build_platform_links(name: str, city: str, category: str, lat: float | None, lng: float | None) -> dict[str, str]:
    q = urllib.parse.quote(f"{name} {city}".strip())
    links = {
        "google_maps": f"https://www.google.com/maps/search/?api=1&query={urllib.parse.quote(name)}%20{lat},{lng}" if lat and lng else f"https://www.google.com/maps/search/?api=1&query={q}",
        "openstreetmap": f"https://www.openstreetmap.org/?mlat={lat}&mlon={lng}#map=17/{lat}/{lng}" if lat and lng else f"https://www.openstreetmap.org/search?query={q}",
        "tripadvisor": f"https://www.tripadvisor.com/Search?q={q}",
        "zomato": f"https://www.zomato.com/search?q={q}",
    }
    if any(k in category.lower() for k in ("hotel", "resort", "guest", "hostel", "stay")):
        links["booking_com"] = f"https://www.booking.com/searchresults.html?ss={q}"
    if lat and lng:
        links["uber"] = f"https://m.uber.com/ul/?action=setPickup&pickup=my_location&dropoff[latitude]={lat}&dropoff[longitude]={lng}&dropoff[nickname]={urllib.parse.quote(name)}"
    return links


def _price_from_google(price_level: str | None) -> int:
    mapping = {
        "PRICE_LEVEL_FREE": 150,
        "PRICE_LEVEL_INEXPENSIVE": 300,
        "PRICE_LEVEL_MODERATE": 550,
        "PRICE_LEVEL_EXPENSIVE": 1100,
        "PRICE_LEVEL_VERY_EXPENSIVE": 2000,
    }
    return mapping.get(price_level or "", 450)


def _search_google_places(query: str, category: str, api_key: str, lat: float | None = None, lng: float | None = None) -> list[dict[str, Any]]:
    text_query = query.strip() or "romantic cafes and hotels"
    if category and category != "all" and category.lower() not in text_query.lower():
        text_query = f"{category} in {text_query}"

    url = "https://places.googleapis.com/v1/places:searchText"
    headers = {
        "X-Goog-Api-Key": api_key,
        "X-Goog-FieldMask": (
            "places.id,places.displayName,places.formattedAddress,places.location,"
            "places.rating,places.userRatingCount,places.priceLevel,"
            "places.nationalPhoneNumber,places.websiteUri,"
            "places.regularOpeningHours.weekdayDescriptions,places.googleMapsUri,"
            "places.primaryTypeDisplayName"
        ),
    }
    payload: dict[str, Any] = {"textQuery": text_query, "maxResultCount": 18, "languageCode": "en"}
    if lat is not None and lng is not None:
        payload["locationBias"] = {"circle": {"center": {"latitude": lat, "longitude": lng}, "radius": 8000.0}}

    res = _http_json(url, method="POST", headers=headers, body=payload, timeout=12)
    results: list[dict[str, Any]] = []
    for p in res.get("places", []):
        name = (p.get("displayName") or {}).get("text") or "Unnamed Venue"
        loc = p.get("location") or {}
        p_lat = loc.get("latitude")
        p_lng = loc.get("longitude")
        hours_list = (p.get("regularOpeningHours") or {}).get("weekdayDescriptions") or []
        results.append(
            {
                "place_id": f"g_{p.get('id')}",
                "source": "google_places",
                "name": name,
                "category": (p.get("primaryTypeDisplayName") or {}).get("text") or category or "Cafe / Hotel",
                "address": p.get("formattedAddress") or "",
                "city": query or "Nearby",
                "lat": p_lat,
                "lng": p_lng,
                "external_rating": p.get("rating"),
                "external_rating_count": p.get("userRatingCount") or 0,
                "price_per_person": _price_from_google(p.get("priceLevel")),
                "phone": p.get("nationalPhoneNumber") or "",
                "website": p.get("websiteUri") or "",
                "opening_hours": hours_list[0] if hours_list else "",
                "maps_url": p.get("googleMapsUri") or (f"https://www.google.com/maps/search/?api=1&query={p_lat},{p_lng}" if p_lat and p_lng else ""),
            }
        )
    return results


def _search_foursquare(query: str, category: str, fsq_key: str, lat: float | None = None, lng: float | None = None) -> list[dict[str, Any]]:
    params: dict[str, str] = {"limit": "12", "fields": "fsq_id,name,categories,location,rating,price,tel,website,hours"}
    if query.strip():
        params["near"] = query.strip()
    if lat is not None and lng is not None and not query.strip():
        params["ll"] = f"{lat},{lng}"
    if category == "cafe":
        params["query"] = "cafe coffee"
    elif category == "hotel":
        params["query"] = "hotel"
    elif category == "restaurant":
        params["query"] = "restaurant lounge"
    else:
        params["query"] = "cafe restaurant hotel"

    url = "https://api.foursquare.com/v3/places/search?" + urllib.parse.urlencode(params)
    res = _http_json(url, headers={"Authorization": fsq_key, "Accept": "application/json"}, timeout=10)
    out: list[dict[str, Any]] = []
    for p in res.get("results", []):
        loc = p.get("location") or {}
        geo = (p.get("geocodes") or {}).get("main") or {}
        cats = [c.get("name") for c in (p.get("categories") or []) if c.get("name")]
        rating = p.get("rating")
        out.append(
            {
                "place_id": f"fsq_{p.get('fsq_id')}",
                "source": "foursquare",
                "name": p.get("name") or "Venue",
                "category": cats[0] if cats else "Venue",
                "address": loc.get("formatted_address") or loc.get("address") or "",
                "city": loc.get("locality") or query or "Nearby",
                "lat": geo.get("latitude"),
                "lng": geo.get("longitude"),
                "external_rating": round(rating / 2, 1) if rating else None,
                "external_rating_count": 0,
                "price_per_person": (p.get("price") or 2) * 250,
                "phone": p.get("tel") or "",
                "website": p.get("website") or "",
                "opening_hours": (p.get("hours") or {}).get("display") or "",
                "maps_url": f"https://www.google.com/maps/search/?api=1&query={urllib.parse.quote(p.get('name', ''))}",
            }
        )
    return out


def _fetch_wikimedia_landmarks(lat: float | None, lng: float | None) -> list[dict[str, Any]]:
    if lat is None or lng is None:
        return []
    try:
        url = "https://en.wikipedia.org/w/api.php?" + urllib.parse.urlencode(
            {"action": "query", "list": "geosearch", "gscoord": f"{lat}|{lng}", "gsradius": "5000", "gslimit": "5", "format": "json"}
        )
        res = _http_json(url, timeout=6)
        return [
            {
                "title": item.get("title"),
                "dist_m": item.get("dist"),
                "url": f"https://en.wikipedia.org/wiki/{urllib.parse.quote(str(item.get('title', '')).replace(' ', '_'))}",
            }
            for item in (res.get("query") or {}).get("geosearch", [])
        ]
    except Exception:
        return []


def _search_openstreetmap(query: str, category: str, lat: float | None = None, lng: float | None = None) -> tuple[list[dict[str, Any]], float | None, float | None]:
    clean_q = query.strip()
    results_by_id: dict[str, dict[str, Any]] = {}
    center_lat, center_lon = lat, lng
    loc_label = clean_q or "Nearby"

    if clean_q:
        nom_url = "https://nominatim.openstreetmap.org/search?" + urllib.parse.urlencode(
            {"q": clean_q, "format": "jsonv2", "addressdetails": 1, "extratags": 1, "limit": 10}
        )
        nom_items = _http_json(nom_url, timeout=12)

        loc_query = re.sub(r"\b(cafes?|hotels?|restaurants?|bistro|lounge|near|in|at)\b", " ", clean_q, flags=re.I)
        loc_query = re.sub(r"\s+", " ", loc_query).strip() or clean_q
        loc_label = loc_query

        if center_lat is None or center_lon is None:
            if loc_query.lower() != clean_q.lower():
                loc_url = "https://nominatim.openstreetmap.org/search?" + urllib.parse.urlencode({"q": loc_query, "format": "jsonv2", "limit": 1})
                loc_hits = _http_json(loc_url, timeout=10)
                if loc_hits:
                    center_lat = float(loc_hits[0]["lat"])
                    center_lon = float(loc_hits[0]["lon"])
            elif nom_items:
                center_lat = float(nom_items[0]["lat"])
                center_lon = float(nom_items[0]["lon"])

        for item in nom_items:
            cls = item.get("class", "")
            typ = item.get("type", "")
            if cls in ("amenity", "tourism") and typ in ("cafe", "restaurant", "hotel", "guest_house", "hostel", "resort", "fast_food", "bar", "pub"):
                pid = f"osm_{item.get('osm_type', 'n')[0]}_{item.get('osm_id')}"
                i_lat = float(item["lat"])
                i_lon = float(item["lon"])
                ext = item.get("extratags") or {}
                name = item.get("name") or item.get("display_name", "").split(",")[0]
                results_by_id[pid] = {
                    "place_id": pid,
                    "source": "openstreetmap",
                    "name": name,
                    "category": typ.replace("_", " ").title(),
                    "address": item.get("display_name", ""),
                    "city": loc_label,
                    "lat": i_lat,
                    "lng": i_lon,
                    "external_rating": None,
                    "external_rating_count": 0,
                    "price_per_person": 600 if typ in ("hotel", "resort") else 350,
                    "phone": ext.get("phone") or ext.get("contact:phone") or "",
                    "website": ext.get("website") or ext.get("contact:website") or "",
                    "opening_hours": ext.get("opening_hours") or "",
                    "maps_url": f"https://www.google.com/maps/search/?api=1&query={urllib.parse.quote(name)}%20{i_lat},{i_lon}",
                }

    if center_lat is not None and center_lon is not None:
        if category == "cafe":
            filter_expr = 'nwr["amenity"~"cafe|ice_cream|bakery"](around:6500,{lat},{lon});'
        elif category == "hotel":
            filter_expr = 'nwr["tourism"~"hotel|resort|guest_house"](around:8000,{lat},{lon});'
        elif category == "restaurant":
            filter_expr = 'nwr["amenity"~"restaurant|fast_food|bar"](around:6500,{lat},{lon});'
        else:
            filter_expr = (
                'nwr["amenity"~"cafe|restaurant|bar"](around:6500,{lat},{lon});'
                'nwr["tourism"~"hotel|resort|guest_house"](around:6500,{lat},{lon});'
            )

        overpass_ql = "[out:json][timeout:12];(" + filter_expr.format(lat=center_lat, lon=center_lon) + ");out center 28;"
        req = urllib.request.Request(
            "https://overpass-api.de/api/interpreter",
            data=urllib.parse.urlencode({"data": overpass_ql}).encode("utf-8"),
            headers={"User-Agent": USER_AGENT},
            method="POST",
        )
        with urllib.request.urlopen(req, timeout=14) as resp:
            ov = json.loads(resp.read().decode("utf-8"))

        for el in ov.get("elements", []):
            tags = el.get("tags") or {}
            name = tags.get("name")
            if not name:
                continue
            e_lat = el.get("lat") or (el.get("center") or {}).get("lat")
            e_lon = el.get("lon") or (el.get("center") or {}).get("lon")
            if e_lat is None or e_lon is None:
                continue

            kind = tags.get("tourism") or tags.get("amenity") or "Venue"
            addr_parts = [
                tags.get("addr:housenumber"),
                tags.get("addr:street"),
                tags.get("addr:suburb") or tags.get("addr:neighbourhood"),
                tags.get("addr:city") or loc_label,
            ]
            address = ", ".join([p for p in addr_parts if p])
            cuisine = tags.get("cuisine")
            cat_label = kind.replace("_", " ").title()
            if cuisine:
                cat_label = f"{cat_label} · {cuisine.replace(';', ', ').title()}"

            pid = f"osm_{el.get('type', 'node')[0]}_{el.get('id')}"
            if pid not in results_by_id:
                results_by_id[pid] = {
                    "place_id": pid,
                    "source": "openstreetmap",
                    "name": name,
                    "category": cat_label,
                    "address": address,
                    "city": tags.get("addr:city") or loc_label,
                    "lat": e_lat,
                    "lng": e_lon,
                    "external_rating": None,
                    "external_rating_count": 0,
                    "price_per_person": 650 if tags.get("tourism") in ("hotel", "resort") else 350,
                    "phone": tags.get("phone") or tags.get("contact:phone") or "",
                    "website": tags.get("website") or tags.get("contact:website") or "",
                    "opening_hours": tags.get("opening_hours") or "",
                    "maps_url": f"https://www.google.com/maps/search/?api=1&query={urllib.parse.quote(name)}%20{e_lat},{e_lon}",
                }

    return list(results_by_id.values())[:24], center_lat, center_lon


def upsert_and_enrich_venues(conn: sqlite3.Connection, raw_places: list[dict[str, Any]]) -> list[dict[str, Any]]:
    for p in raw_places:
        conn.execute(
            """
            INSERT INTO venues (
                place_id, source, name, category, address, city, lat, lng,
                external_rating, external_rating_count, price_per_person,
                phone, website, opening_hours, maps_url
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            ON CONFLICT(place_id) DO UPDATE SET
                source = excluded.source,
                name = excluded.name,
                category = excluded.category,
                address = CASE WHEN excluded.address != '' THEN excluded.address ELSE venues.address END,
                lat = COALESCE(excluded.lat, venues.lat),
                lng = COALESCE(excluded.lng, venues.lng),
                external_rating = COALESCE(excluded.external_rating, venues.external_rating),
                external_rating_count = CASE
                    WHEN excluded.external_rating_count > 0 THEN excluded.external_rating_count
                    ELSE venues.external_rating_count
                END,
                phone = CASE WHEN excluded.phone != '' THEN excluded.phone ELSE venues.phone END,
                website = CASE WHEN excluded.website != '' THEN excluded.website ELSE venues.website END,
                opening_hours = CASE WHEN excluded.opening_hours != '' THEN excluded.opening_hours ELSE venues.opening_hours END,
                maps_url = CASE WHEN excluded.maps_url != '' THEN excluded.maps_url ELSE venues.maps_url END,
                updated_at = CURRENT_TIMESTAMP
            """,
            (
                p["place_id"], p["source"], p["name"], p["category"], p["address"], p["city"],
                p["lat"], p["lng"], p["external_rating"], p["external_rating_count"],
                p["price_per_person"], p["phone"], p["website"], p["opening_hours"], p["maps_url"],
            ),
        )
    conn.commit()
    return fetch_venues_by_ids(conn, [p["place_id"] for p in raw_places])


def fetch_venues_by_ids(conn: sqlite3.Connection, place_ids: list[str]) -> list[dict[str, Any]]:
    if not place_ids:
        return []
    placeholders = ",".join("?" for _ in place_ids)
    rows = conn.execute(
        f"""
        SELECT v.*,
               u.name AS owner_name,
               COUNT(r.id) AS heart_reviews_count,
               AVG(r.omg) AS avg_omg,
               AVG(r.food) AS avg_food,
               AVG(r.smell) AS avg_smell,
               AVG(r.ambi) AS avg_ambi,
               AVG(r.safe) AS avg_safe
        FROM venues v
        LEFT JOIN users u ON u.id = v.owner_user_id
        LEFT JOIN reviews r ON r.place_id = v.place_id
        WHERE v.place_id IN ({placeholders}) AND v.is_active = 1
        GROUP BY v.place_id
        """,
        place_ids,
    ).fetchall()
    by_id = {row["place_id"]: _serialize_venue(row) for row in rows}
    return [by_id[pid] for pid in place_ids if pid in by_id]


def _serialize_venue(row: sqlite3.Row) -> dict[str, Any]:
    count = row["heart_reviews_count"] or 0
    pillars = None
    heart_avg = None
    if count > 0:
        pillars = {
            "omg": round(row["avg_omg"], 1),
            "food": round(row["avg_food"], 1),
            "smell": round(row["avg_smell"], 1),
            "ambi": round(row["avg_ambi"], 1),
            "safe": round(row["avg_safe"], 1),
        }
        heart_avg = round(sum(pillars.values()) / 5, 1)

    return {
        "place_id": row["place_id"],
        "source": row["source"],
        "name": row["name"],
        "category": row["category"],
        "address": row["address"],
        "city": row["city"],
        "lat": row["lat"],
        "lng": row["lng"],
        "external_rating": row["external_rating"],
        "external_rating_count": row["external_rating_count"],
        "price_per_person": row["price_per_person"],
        "phone": row["phone"],
        "website": row["website"],
        "opening_hours": row["opening_hours"],
        "maps_url": row["maps_url"],
        "platform_links": _build_platform_links(row["name"], row["city"] or "", row["category"] or "", row["lat"], row["lng"]),
        "owner_user_id": row["owner_user_id"],
        "owner_name": row["owner_name"],
        "offer_text": row["offer_text"],
        "special_event": row["special_event"],
        "student_perk": row["student_perk"],
        "vip_available": bool(row["vip_available"]),
        "spaces": [s.strip() for s in (row["spaces"] or "Lounge,Private Table,Rooftop").split(",") if s.strip()],
        "is_active": bool(row["is_active"]),
        "heart_reviews_count": count,
        "heart_avg_rating": heart_avg,
        "pillars": pillars,
    }


def search_live_places(
    conn: sqlite3.Connection,
    query: str,
    category: str,
    google_key: str,
    foursquare_key: str = "",
    lat: float | None = None,
    lng: float | None = None,
) -> dict[str, Any]:
    providers_used: list[str] = []
    warnings: list[str] = []
    combined: list[dict[str, Any]] = []
    center_lat, center_lng = lat, lng

    if google_key.strip():
        try:
            g_places = _search_google_places(query, category, google_key.strip(), lat=lat, lng=lng)
            if g_places:
                combined.extend(g_places)
                providers_used.append("Google Places")
                center_lat = center_lat or g_places[0].get("lat")
                center_lng = center_lng or g_places[0].get("lng")
        except Exception as exc:
            warnings.append(f"Google Places: {exc}")

    if foursquare_key.strip():
        try:
            fsq_places = _search_foursquare(query, category, foursquare_key.strip(), lat=lat, lng=lng)
            if fsq_places:
                combined.extend(fsq_places)
                providers_used.append("Foursquare")
        except Exception as exc:
            warnings.append(f"Foursquare: {exc}")

    if len(combined) < 12:
        try:
            osm_places, o_lat, o_lng = _search_openstreetmap(query, category, lat=lat, lng=lng)
            if osm_places:
                combined.extend(osm_places)
                providers_used.append("OpenStreetMap")
                center_lat = center_lat or o_lat
                center_lng = center_lng or o_lng
        except Exception as exc:
            warnings.append(f"OpenStreetMap: {exc}")

    landmarks = _fetch_wikimedia_landmarks(center_lat, center_lng) if combined else []
    if landmarks:
        providers_used.append("Wikimedia")

    if not combined:
        like = f"%{query.strip()}%"
        cached = conn.execute(
            """
            SELECT v.*,
                   u.name AS owner_name,
                   COUNT(r.id) AS heart_reviews_count,
                   AVG(r.omg) AS avg_omg,
                   AVG(r.food) AS avg_food,
                   AVG(r.smell) AS avg_smell,
                   AVG(r.ambi) AS avg_ambi,
                   AVG(r.safe) AS avg_safe
            FROM venues v
            LEFT JOIN users u ON u.id = v.owner_user_id
            LEFT JOIN reviews r ON r.place_id = v.place_id
            WHERE v.is_active = 1 AND (v.name LIKE ? OR v.address LIKE ? OR v.city LIKE ?)
            GROUP BY v.place_id
            ORDER BY v.updated_at DESC
            LIMIT 24
            """,
            (like, like, like),
        ).fetchall()
        return {
            "provider": "Local SQLite Cache",
            "providers": ["Local SQLite"],
            "warning": " | ".join(warnings),
            "landmarks": [],
            "places": [_serialize_venue(r) for r in cached],
        }

    # Deduplicate by normalized name+city across platforms
    seen = set()
    deduped = []
    for p in combined:
        sig = f"{p['name'].lower().strip()}::{round(p['lat'] or 0, 3)}"
        if sig in seen:
            continue
        seen.add(sig)
        deduped.append(p)

    enriched = upsert_and_enrich_venues(conn, deduped[:24])
    return {
        "provider": " + ".join(providers_used),
        "providers": providers_used,
        "warning": " | ".join(warnings),
        "landmarks": landmarks,
        "places": enriched,
    }
