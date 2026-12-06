import json
import mimetypes
import os
import secrets
import sys
import urllib.parse
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

ROOT_DIR = Path(__file__).parent
PUBLIC_DIR = ROOT_DIR / "public"
sys.path.insert(0, str(ROOT_DIR))

from db import get_conn, get_setting, hash_password, init_db, set_setting, verify_password  # noqa: E402
from services.ai_service import generate_ai_reply  # noqa: E402
from services.places_service import fetch_venues_by_ids, search_live_places  # noqa: E402


def load_dotenv() -> None:
    env_file = ROOT_DIR / ".env"
    if not env_file.exists():
        return
    for line in env_file.read_text(encoding="utf-8").splitlines():
        line = line.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        k, v = line.split("=", 1)
        os.environ.setdefault(k.strip(), v.strip().strip('"').strip("'"))


def serialize_user(row) -> dict:
    return {
        "id": row["id"],
        "name": row["name"],
        "email": row["email"],
        "phone": row["phone"],
        "role": row["role"],
        "segment": row["segment"] or "general",
        "institution": row["institution"] or "",
        "student_verified": bool(row["student_verified"]),
        "city": row["city"] or "",
        "age": row["age"],
        "heart_coins": row["heart_coins"],
        "spark_enabled": bool(row["spark_enabled"]),
        "spark_intent": row["spark_intent"],
        "spark_bio": row["spark_bio"],
        "spark_tags": [t.strip() for t in (row["spark_tags"] or "").split(",") if t.strip()],
    }


class HeartRequestHandler(BaseHTTPRequestHandler):
    server_version = "HEART-Server/2.0"

    def log_message(self, format: str, *args) -> None:
        sys.stdout.write(f"[HEART] {self.address_string()} - {format % args}\n")
        sys.stdout.flush()

    def _send_json(self, status: int, payload: dict | list) -> None:
        raw = json.dumps(payload, ensure_ascii=False).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(raw)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(raw)

    def _read_json(self) -> dict:
        length = int(self.headers.get("Content-Length", "0") or 0)
        if length <= 0:
            return {}
        return json.loads(self.rfile.read(length).decode("utf-8"))

    def _get_auth_user(self, conn):
        auth = self.headers.get("Authorization", "")
        if not auth.startswith("Bearer "):
            return None
        token = auth[7:].strip()
        if not token:
            return None
        return conn.execute(
            """
            SELECT u.*
            FROM sessions s
            JOIN users u ON u.id = s.user_id
            WHERE s.token = ?
            """,
            (token,),
        ).fetchone()

    def _serve_static(self, rel_path: str) -> None:
        clean = rel_path.lstrip("/") or "index.html"
        target = (PUBLIC_DIR / clean).resolve()
        if not str(target).startswith(str(PUBLIC_DIR.resolve())) or not target.is_file():
            target = PUBLIC_DIR / "index.html"
        if not target.is_file():
            self._send_json(404, {"error": "Not found"})
            return
        mime, _ = mimetypes.guess_type(str(target))
        data = target.read_bytes()
        self.send_response(200)
        self.send_header("Content-Type", f"{mime or 'application/octet-stream'}; charset=utf-8")
        self.send_header("Content-Length", str(len(data)))
        self.end_headers()
        self.wfile.write(data)

    def do_GET(self) -> None:
        parsed = urllib.parse.urlparse(self.path)
        path = parsed.path
        qs = urllib.parse.parse_qs(parsed.query)

        if not path.startswith("/api/"):
            self._serve_static(path)
            return

        conn = get_conn()
        try:
            if path == "/api/health":
                self._send_json(
                    200,
                    {
                        "ok": True,
                        "has_google_key": bool(get_setting(conn, "google_places_api_key")),
                        "has_foursquare_key": bool(get_setting(conn, "foursquare_api_key")),
                        "has_gemini_key": bool(get_setting(conn, "gemini_api_key")),
                        "user_convenience_fee": int(get_setting(conn, "user_convenience_fee", "29")),
                        "cafe_commission_pct": int(get_setting(conn, "cafe_commission_pct", "6")),
                        "student_discount_pct": int(get_setting(conn, "student_discount_pct", "15")),
                    },
                )
                return

            if path == "/api/auth/me":
                user = self._get_auth_user(conn)
                self._send_json(
                    200,
                    {
                        "user": serialize_user(user) if user else None,
                        "fees": {
                            "user_convenience_fee": int(get_setting(conn, "user_convenience_fee", "29")),
                            "cafe_commission_pct": int(get_setting(conn, "cafe_commission_pct", "6")),
                            "student_discount_pct": int(get_setting(conn, "student_discount_pct", "15")),
                        },
                        "capabilities": {
                            "google_places": bool(get_setting(conn, "google_places_api_key")),
                            "gemini_ai": bool(get_setting(conn, "gemini_api_key")),
                        },
                    },
                )
                return

            if path == "/api/places/search":
                q = (qs.get("q", [""])[0] or "").strip()
                category = (qs.get("category", ["all"])[0] or "all").strip().lower()
                lat_raw = (qs.get("lat", [""])[0] or "").strip()
                lng_raw = (qs.get("lng", [""])[0] or "").strip()
                lat = float(lat_raw) if lat_raw else None
                lng = float(lng_raw) if lng_raw else None
                if not q and (lat is None or lng is None):
                    self._send_json(400, {"error": "Enter a city, area, or venue name—or use your current location."})
                    return
                google_key = get_setting(conn, "google_places_api_key", "")
                fsq_key = get_setting(conn, "foursquare_api_key", "")
                res = search_live_places(conn, q, category, google_key, foursquare_key=fsq_key, lat=lat, lng=lng)
                self._send_json(200, res)
                return

            if path == "/api/venues/claimed":
                user = self._get_auth_user(conn)
                if not user:
                    self._send_json(401, {"error": "Please sign in first."})
                    return
                if user["role"] == "admin":
                    rows = conn.execute("SELECT place_id FROM venues WHERE owner_user_id IS NOT NULL ORDER BY updated_at DESC").fetchall()
                else:
                    rows = conn.execute("SELECT place_id FROM venues WHERE owner_user_id = ? ORDER BY updated_at DESC", (user["id"],)).fetchall()
                venues = fetch_venues_by_ids(conn, [r["place_id"] for r in rows])
                self._send_json(200, {"venues": venues})
                return

            if path == "/api/bookings/mine":
                user = self._get_auth_user(conn)
                if not user:
                    self._send_json(401, {"error": "Please sign in first."})
                    return
                rows = conn.execute(
                    """
                    SELECT b.*, v.name AS venue_name, v.address AS venue_address, v.maps_url AS venue_maps_url
                    FROM bookings b
                    JOIN venues v ON v.place_id = b.place_id
                    WHERE b.user_id = ?
                    ORDER BY b.created_at DESC
                    """,
                    (user["id"],),
                ).fetchall()
                self._send_json(200, {"bookings": [dict(r) for r in rows]})
                return

            if path == "/api/bookings/partner":
                user = self._get_auth_user(conn)
                if not user:
                    self._send_json(401, {"error": "Please sign in first."})
                    return
                if user["role"] == "admin":
                    rows = conn.execute(
                        """
                        SELECT b.*, v.name AS venue_name, u.name AS guest_name,
                               u.segment AS guest_segment_profile, u.institution AS guest_institution,
                               u.city AS guest_city, u.phone AS guest_phone
                        FROM bookings b
                        JOIN venues v ON v.place_id = b.place_id
                        JOIN users u ON u.id = b.user_id
                        ORDER BY b.created_at DESC
                        """
                    ).fetchall()
                else:
                    rows = conn.execute(
                        """
                        SELECT b.*, v.name AS venue_name, u.name AS guest_name,
                               u.segment AS guest_segment_profile, u.institution AS guest_institution,
                               u.city AS guest_city, u.phone AS guest_phone
                        FROM bookings b
                        JOIN venues v ON v.place_id = b.place_id
                        JOIN users u ON u.id = b.user_id
                        WHERE v.owner_user_id = ?
                        ORDER BY b.created_at DESC
                        """,
                        (user["id"],),
                    ).fetchall()
                self._send_json(200, {"bookings": [dict(r) for r in rows]})
                return

            if path == "/api/spark/profiles":
                user = self._get_auth_user(conn)
                exclude_id = user["id"] if user else -1
                segment = (qs.get("segment", ["all"])[0] or "all").strip()
                intent = (qs.get("intent", ["all"])[0] or "all").strip()
                city = (qs.get("city", [""])[0] or "").strip()

                query = (
                    "SELECT id, name, segment, institution, student_verified, city, age, "
                    "spark_intent, spark_bio, spark_tags FROM users WHERE spark_enabled = 1 AND id != ?"
                )
                params: list = [exclude_id]
                if segment != "all":
                    query += " AND segment = ?"
                    params.append(segment)
                if intent != "all":
                    query += " AND spark_intent = ?"
                    params.append(intent)
                if city:
                    query += " AND (city LIKE ? OR institution LIKE ?)"
                    params.extend([f"%{city}%", f"%{city}%"])

                rows = conn.execute(query + " ORDER BY created_at DESC", params).fetchall()
                profiles = [
                    {
                        "id": r["id"],
                        "name": r["name"],
                        "segment": r["segment"],
                        "institution": r["institution"] or "",
                        "student_verified": bool(r["student_verified"]),
                        "city": r["city"] or "Open Location",
                        "age": r["age"],
                        "intent": r["spark_intent"],
                        "bio": r["spark_bio"],
                        "tags": [t.strip() for t in (r["spark_tags"] or "").split(",") if t.strip()],
                    }
                    for r in rows
                ]
                self._send_json(200, {"profiles": profiles})
                return

            if path == "/api/ai/history":
                user = self._get_auth_user(conn)
                if not user:
                    self._send_json(401, {"error": "Please sign in to chat with Ruh."})
                    return
                rows = conn.execute(
                    "SELECT sender, mood, lang, content, created_at FROM ai_messages WHERE user_id = ? ORDER BY id ASC LIMIT 60",
                    (user["id"],),
                ).fetchall()
                self._send_json(200, {"messages": [dict(r) for r in rows]})
                return

            if path == "/api/admin/overview":
                user = self._get_auth_user(conn)
                if not user or user["role"] != "admin":
                    self._send_json(403, {"error": "Master Admin access required."})
                    return

                users_rows = conn.execute(
                    "SELECT id, name, email, phone, role, segment, institution, student_verified, city, age, heart_coins, spark_enabled, created_at FROM users ORDER BY id DESC"
                ).fetchall()
                venues_rows = conn.execute(
                    """
                    SELECT v.*, u.name AS owner_name, COUNT(r.id) AS reviews_count
                    FROM venues v
                    LEFT JOIN users u ON u.id = v.owner_user_id
                    LEFT JOIN reviews r ON r.place_id = v.place_id
                    GROUP BY v.place_id
                    ORDER BY v.updated_at DESC
                    LIMIT 60
                    """
                ).fetchall()
                bookings_rows = conn.execute(
                    """
                    SELECT b.*, v.name AS venue_name, u.name AS guest_name, u.segment AS guest_segment_profile
                    FROM bookings b
                    JOIN venues v ON v.place_id = b.place_id
                    JOIN users u ON u.id = b.user_id
                    ORDER BY b.created_at DESC
                    LIMIT 60
                    """
                ).fetchall()
                totals = conn.execute(
                    """
                    SELECT
                      COUNT(*) AS total_bookings,
                      COALESCE(SUM(est_bill), 0) AS total_gmv,
                      COALESCE(SUM(user_fee), 0) AS total_user_fees,
                      COALESCE(SUM(cafe_fee), 0) AS total_cafe_fees
                    FROM bookings
                    """
                ).fetchone()

                self._send_json(
                    200,
                    {
                        "metrics": {
                            "users_count": len(users_rows),
                            "student_count": sum(1 for u in users_rows if u["segment"] == "student"),
                            "venues_count": len(venues_rows),
                            "total_bookings": totals["total_bookings"],
                            "total_gmv": totals["total_gmv"],
                            "total_user_fees": totals["total_user_fees"],
                            "total_cafe_fees": totals["total_cafe_fees"],
                        },
                        "settings": {
                            "user_convenience_fee": int(get_setting(conn, "user_convenience_fee", "29")),
                            "cafe_commission_pct": int(get_setting(conn, "cafe_commission_pct", "6")),
                            "student_discount_pct": int(get_setting(conn, "student_discount_pct", "15")),
                            "has_google_key": bool(get_setting(conn, "google_places_api_key")),
                            "has_foursquare_key": bool(get_setting(conn, "foursquare_api_key")),
                            "has_gemini_key": bool(get_setting(conn, "gemini_api_key")),
                            "ollama_model": get_setting(conn, "ollama_model", "llama3.2"),
                        },
                        "users": [dict(r) for r in users_rows],
                        "venues": [dict(r) for r in venues_rows],
                        "bookings": [dict(r) for r in bookings_rows],
                    },
                )
                return

            self._send_json(404, {"error": "API route not found"})
        finally:
            conn.close()

    def do_POST(self) -> None:
        parsed = urllib.parse.urlparse(self.path)
        path = parsed.path
        conn = get_conn()
        try:
            body = self._read_json()

            if path == "/api/auth/register":
                name = (body.get("name") or "").strip()
                email = (body.get("email") or "").strip().lower()
                password = body.get("password") or ""
                role = body.get("role") or "user"
                segment = (body.get("segment") or "general").strip().lower()
                institution = (body.get("institution") or "").strip()
                city = (body.get("city") or "").strip()
                phone = (body.get("phone") or "").strip()
                age = max(16, min(99, int(body.get("age") or 21)))

                if role not in ("user", "cafe_partner"):
                    role = "user"
                if segment not in ("student", "single", "couple", "general"):
                    segment = "general"
                if not name or not email or len(password) < 4:
                    self._send_json(400, {"error": "Name, valid email, and password (4+ chars) are required."})
                    return

                existing = conn.execute("SELECT id FROM users WHERE email = ?", (email,)).fetchone()
                if existing:
                    self._send_json(409, {"error": "An account with this email already exists. Please sign in."})
                    return

                student_verified = 1 if (segment == "student" and bool(institution or email.endswith((".edu", ".ac.in", ".edu.in")))) else 0
                cur = conn.execute(
                    """
                    INSERT INTO users (
                        name, email, phone, password_hash, role, segment, institution, student_verified, city, age
                    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                    """,
                    (name, email, phone, hash_password(password), role, segment, institution, student_verified, city, age),
                )
                user_id = cur.lastrowid
                token = secrets.token_urlsafe(32)
                conn.execute("INSERT INTO sessions (token, user_id) VALUES (?, ?)", (token, user_id))
                conn.commit()
                user = conn.execute("SELECT * FROM users WHERE id = ?", (user_id,)).fetchone()
                self._send_json(201, {"token": token, "user": serialize_user(user)})
                return

            if path == "/api/auth/login":
                email = (body.get("email") or "").strip().lower()
                password = body.get("password") or ""
                user = conn.execute("SELECT * FROM users WHERE email = ?", (email,)).fetchone()
                if not user or not verify_password(password, user["password_hash"]):
                    self._send_json(401, {"error": "Invalid email or password."})
                    return
                token = secrets.token_urlsafe(32)
                conn.execute("INSERT INTO sessions (token, user_id) VALUES (?, ?)", (token, user["id"]))
                conn.commit()
                self._send_json(200, {"token": token, "user": serialize_user(user)})
                return

            if path == "/api/auth/logout":
                auth = self.headers.get("Authorization", "")
                if auth.startswith("Bearer "):
                    conn.execute("DELETE FROM sessions WHERE token = ?", (auth[7:].strip(),))
                    conn.commit()
                self._send_json(200, {"ok": True})
                return

            user = self._get_auth_user(conn)
            if not user:
                self._send_json(401, {"error": "Please sign in first."})
                return

            if path == "/api/venues/claim":
                if user["role"] not in ("cafe_partner", "admin"):
                    self._send_json(403, {"error": "Only Venue Partner or Admin accounts can claim a venue."})
                    return
                place_id = (body.get("place_id") or "").strip()
                venue = conn.execute("SELECT * FROM venues WHERE place_id = ?", (place_id,)).fetchone()
                if not venue:
                    self._send_json(404, {"error": "Venue not found. Search for it first."})
                    return
                if venue["owner_user_id"] and venue["owner_user_id"] != user["id"] and user["role"] != "admin":
                    self._send_json(409, {"error": "This venue is already claimed by another partner."})
                    return
                conn.execute("UPDATE venues SET owner_user_id = ?, updated_at = CURRENT_TIMESTAMP WHERE place_id = ?", (user["id"], place_id))
                conn.commit()
                self._send_json(200, {"ok": True, "place_id": place_id})
                return

            if path == "/api/bookings":
                place_id = (body.get("place_id") or "").strip()
                venue = conn.execute("SELECT * FROM venues WHERE place_id = ? AND is_active = 1", (place_id,)).fetchone()
                if not venue:
                    self._send_json(404, {"error": "Venue not found or currently paused."})
                    return

                guests = max(1, min(30, int(body.get("guests") or 2)))
                occasion = (body.get("occasion") or "Private Moment").strip()
                guest_segment = (body.get("guest_segment") or user["segment"] or "general").strip().lower()
                space_type = (body.get("space_type") or "Lounge").strip()
                booking_datetime = (body.get("booking_datetime") or "").strip()
                if not booking_datetime:
                    self._send_json(400, {"error": "Date & time is required."})
                    return

                gross_bill = guests * int(venue["price_per_person"] or 450)
                student_pct = int(get_setting(conn, "student_discount_pct", "15"))
                is_student = guest_segment == "student" or user["segment"] == "student" or bool(user["student_verified"])
                student_discount_amt = round((gross_bill * student_pct) / 100) if is_student else 0
                est_bill = max(100, gross_bill - student_discount_amt)

                user_fee = int(get_setting(conn, "user_convenience_fee", "29"))
                cafe_pct = int(get_setting(conn, "cafe_commission_pct", "6"))
                cafe_fee = round((est_bill * cafe_pct) / 100)
                booking_id = f"BK-{secrets.randbelow(9000) + 1000}"
                guardian_pin = f"HRT-{secrets.randbelow(9000) + 1000}"

                conn.execute(
                    """
                    INSERT INTO bookings (
                        id, user_id, place_id, occasion, guest_segment, space_type, guests, booking_datetime,
                        est_bill, student_discount_amt, user_fee, cafe_fee, wingman_note, friends_list, guardian_pin, spark_partner_id
                    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                    """,
                    (
                        booking_id,
                        user["id"],
                        place_id,
                        occasion,
                        guest_segment,
                        space_type,
                        guests,
                        booking_datetime,
                        est_bill,
                        student_discount_amt,
                        user_fee,
                        cafe_fee,
                        (body.get("wingman_note") or "").strip(),
                        (body.get("friends_list") or "").strip(),
                        guardian_pin,
                        body.get("spark_partner_id"),
                    ),
                )
                conn.execute("UPDATE users SET heart_coins = heart_coins + ? WHERE id = ?", (user_fee, user["id"]))
                conn.commit()
                self._send_json(
                    201,
                    {
                        "booking_id": booking_id,
                        "guardian_pin": guardian_pin,
                        "coins_earned": user_fee,
                        "student_discount_amt": student_discount_amt,
                        "est_bill": est_bill,
                    },
                )
                return

            if path == "/api/reviews":
                booking_id = (body.get("booking_id") or "").strip()
                bk = conn.execute("SELECT * FROM bookings WHERE id = ? AND user_id = ?", (booking_id, user["id"])).fetchone()
                if not bk:
                    self._send_json(404, {"error": "Booking not found."})
                    return
                if bk["rated"]:
                    self._send_json(409, {"error": "You have already reviewed this visit."})
                    return
                if bk["status"] != "approved":
                    self._send_json(400, {"error": "Only approved bookings can be reviewed."})
                    return

                vals = {k: max(1.0, min(5.0, float(body.get(k) or 5))) for k in ("omg", "food", "smell", "ambi", "safe")}
                conn.execute(
                    """
                    INSERT INTO reviews (booking_id, user_id, place_id, omg, food, smell, ambi, safe, comment)
                    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
                    """,
                    (booking_id, user["id"], bk["place_id"], vals["omg"], vals["food"], vals["smell"], vals["ambi"], vals["safe"], (body.get("comment") or "").strip()),
                )
                conn.execute("UPDATE bookings SET rated = 1 WHERE id = ?", (booking_id,))
                conn.execute("UPDATE users SET heart_coins = heart_coins + 20 WHERE id = ?", (user["id"],))
                conn.commit()
                self._send_json(201, {"ok": True, "coins_earned": 20})
                return

            if path == "/api/ai/chat":
                msg = (body.get("message") or "").strip()
                mood = (body.get("mood") or "breakup").strip()
                lang = (body.get("lang") or "en").strip()
                if not msg:
                    self._send_json(400, {"error": "Message cannot be empty."})
                    return

                history_rows = conn.execute(
                    "SELECT sender, content FROM ai_messages WHERE user_id = ? ORDER BY id DESC LIMIT 12",
                    (user["id"],),
                ).fetchall()
                history = [{"sender": r["sender"], "content": r["content"]} for r in reversed(history_rows)]

                conn.execute(
                    "INSERT INTO ai_messages (user_id, sender, mood, lang, content) VALUES (?, 'user', ?, ?, ?)",
                    (user["id"], mood, lang, msg),
                )

                ai_res = generate_ai_reply(
                    user_name=user["name"],
                    mood=mood,
                    lang=lang,
                    message=msg,
                    history=history,
                    gemini_key=get_setting(conn, "gemini_api_key", ""),
                    ollama_model=get_setting(conn, "ollama_model", "llama3.2"),
                )
                conn.execute(
                    "INSERT INTO ai_messages (user_id, sender, mood, lang, content) VALUES (?, 'ai', ?, ?, ?)",
                    (user["id"], mood, lang, ai_res["reply"]),
                )
                conn.commit()
                self._send_json(200, ai_res)
                return

            self._send_json(404, {"error": "API route not found"})
        finally:
            conn.close()

    def do_PATCH(self) -> None:
        parsed = urllib.parse.urlparse(self.path)
        path = parsed.path
        conn = get_conn()
        try:
            user = self._get_auth_user(conn)
            if not user:
                self._send_json(401, {"error": "Please sign in first."})
                return
            body = self._read_json()

            if path == "/api/spark/profile":
                segment = (body.get("segment") or user["segment"] or "single").strip().lower()
                if segment not in ("student", "single", "couple", "general"):
                    segment = "single"
                institution = (body.get("institution") or user["institution"] or "").strip()
                student_verified = 1 if (segment == "student" and bool(institution or user["email"].endswith((".edu", ".ac.in", ".edu.in")))) else user["student_verified"]

                conn.execute(
                    """
                    UPDATE users
                    SET spark_enabled = ?, spark_intent = ?, spark_bio = ?, spark_tags = ?,
                        segment = ?, institution = ?, student_verified = ?, city = ?
                    WHERE id = ?
                    """,
                    (
                        1 if body.get("spark_enabled") else 0,
                        (body.get("spark_intent") or "Coffee & Conversation").strip(),
                        (body.get("spark_bio") or "").strip(),
                        (body.get("spark_tags") or "").strip(),
                        segment,
                        institution,
                        student_verified,
                        (body.get("city") or user["city"] or "").strip(),
                        user["id"],
                    ),
                )
                conn.commit()
                updated = conn.execute("SELECT * FROM users WHERE id = ?", (user["id"],)).fetchone()
                self._send_json(200, {"user": serialize_user(updated)})
                return

            if path.startswith("/api/venues/"):
                place_id = urllib.parse.unquote(path[len("/api/venues/"):])
                venue = conn.execute("SELECT * FROM venues WHERE place_id = ?", (place_id,)).fetchone()
                if not venue:
                    self._send_json(404, {"error": "Venue not found."})
                    return
                if user["role"] != "admin" and venue["owner_user_id"] != user["id"]:
                    self._send_json(403, {"error": "You do not manage this venue."})
                    return
                conn.execute(
                    """
                    UPDATE venues
                    SET offer_text = ?, special_event = ?, student_perk = ?, vip_available = ?,
                        price_per_person = ?, spaces = ?, is_active = ?, updated_at = CURRENT_TIMESTAMP
                    WHERE place_id = ?
                    """,
                    (
                        body.get("offer_text", venue["offer_text"]),
                        body.get("special_event", venue["special_event"]),
                        body.get("student_perk", venue["student_perk"]),
                        1 if body.get("vip_available", venue["vip_available"]) else 0,
                        max(100, int(body.get("price_per_person", venue["price_per_person"]) or 450)),
                        body.get("spaces", venue["spaces"]),
                        1 if body.get("is_active", venue["is_active"]) else 0,
                        place_id,
                    ),
                )
                conn.commit()
                self._send_json(200, {"ok": True})
                return

            if path.startswith("/api/bookings/") and path.endswith("/status"):
                booking_id = urllib.parse.unquote(path[len("/api/bookings/"):-len("/status")])
                new_status = body.get("status")
                if new_status not in ("approved", "declined"):
                    self._send_json(400, {"error": "Status must be 'approved' or 'declined'."})
                    return
                bk = conn.execute(
                    """
                    SELECT b.*, v.owner_user_id
                    FROM bookings b
                    JOIN venues v ON v.place_id = b.place_id
                    WHERE b.id = ?
                    """,
                    (booking_id,),
                ).fetchone()
                if not bk:
                    self._send_json(404, {"error": "Booking not found."})
                    return
                if user["role"] != "admin" and bk["owner_user_id"] != user["id"]:
                    self._send_json(403, {"error": "Only the managing Partner or Admin can update this booking."})
                    return
                conn.execute("UPDATE bookings SET status = ? WHERE id = ?", (new_status, booking_id))
                conn.commit()
                self._send_json(200, {"ok": True, "status": new_status})
                return

            if path == "/api/admin/settings":
                if user["role"] != "admin":
                    self._send_json(403, {"error": "Master Admin access required."})
                    return
                if "user_convenience_fee" in body:
                    set_setting(conn, "user_convenience_fee", str(max(0, int(body["user_convenience_fee"]))))
                if "cafe_commission_pct" in body:
                    set_setting(conn, "cafe_commission_pct", str(max(1, min(30, int(body["cafe_commission_pct"])))))
                if "student_discount_pct" in body:
                    set_setting(conn, "student_discount_pct", str(max(0, min(50, int(body["student_discount_pct"])))))
                if "google_places_api_key" in body and body["google_places_api_key"] is not None:
                    set_setting(conn, "google_places_api_key", str(body["google_places_api_key"]).strip())
                if "foursquare_api_key" in body and body["foursquare_api_key"] is not None:
                    set_setting(conn, "foursquare_api_key", str(body["foursquare_api_key"]).strip())
                if "gemini_api_key" in body and body["gemini_api_key"] is not None:
                    set_setting(conn, "gemini_api_key", str(body["gemini_api_key"]).strip())
                if "ollama_model" in body and body["ollama_model"]:
                    set_setting(conn, "ollama_model", str(body["ollama_model"]).strip())
                self._send_json(200, {"ok": True})
                return

            self._send_json(404, {"error": "API route not found"})
        finally:
            conn.close()


def main() -> None:
    load_dotenv()
    init_db()
    port = int(os.environ.get("PORT", "8000"))
    server = ThreadingHTTPServer(("127.0.0.1", port), HeartRequestHandler)
    print(f"HEART server running at http://127.0.0.1:{port}")
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\nShutting down HEART server.")
        server.server_close()


if __name__ == "__main__":
    main()
