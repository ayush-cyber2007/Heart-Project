import hashlib
import os
import secrets
import sqlite3
from pathlib import Path

DB_PATH = Path(__file__).parent / "heart.db"


def get_conn() -> sqlite3.Connection:
    conn = sqlite3.connect(DB_PATH, check_same_thread=False)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON;")
    return conn


def hash_password(password: str, salt: str | None = None) -> str:
    if salt is None:
        salt = secrets.token_hex(16)
    digest = hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), salt.encode("utf-8"), 120_000).hex()
    return f"{salt}${digest}"


def verify_password(password: str, stored: str) -> bool:
    try:
        salt, digest = stored.split("$", 1)
    except ValueError:
        return False
    candidate = hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), salt.encode("utf-8"), 120_000).hex()
    return secrets.compare_digest(candidate, digest)


def _ensure_column(conn: sqlite3.Connection, table: str, column: str, definition: str) -> None:
    cols = [r["name"] for r in conn.execute(f"PRAGMA table_info({table})").fetchall()]
    if column not in cols:
        conn.execute(f"ALTER TABLE {table} ADD COLUMN {column} {definition}")


def init_db() -> None:
    conn = get_conn()
    cur = conn.cursor()

    cur.executescript(
        """
        CREATE TABLE IF NOT EXISTS users (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            name TEXT NOT NULL,
            email TEXT NOT NULL UNIQUE,
            phone TEXT DEFAULT '',
            password_hash TEXT NOT NULL,
            role TEXT NOT NULL CHECK(role IN ('user', 'cafe_partner', 'admin')) DEFAULT 'user',
            segment TEXT NOT NULL DEFAULT 'general',
            institution TEXT DEFAULT '',
            student_verified INTEGER DEFAULT 0,
            age INTEGER DEFAULT 21,
            heart_coins INTEGER DEFAULT 0,
            spark_enabled INTEGER DEFAULT 0,
            spark_intent TEXT DEFAULT 'Coffee & Conversation',
            spark_bio TEXT DEFAULT '',
            spark_tags TEXT DEFAULT '',
            city TEXT DEFAULT '',
            created_at TEXT DEFAULT CURRENT_TIMESTAMP
        );

        CREATE TABLE IF NOT EXISTS sessions (
            token TEXT PRIMARY KEY,
            user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
            created_at TEXT DEFAULT CURRENT_TIMESTAMP
        );

        CREATE TABLE IF NOT EXISTS venues (
            place_id TEXT PRIMARY KEY,
            source TEXT NOT NULL,
            name TEXT NOT NULL,
            category TEXT NOT NULL,
            address TEXT NOT NULL,
            city TEXT DEFAULT '',
            lat REAL,
            lng REAL,
            external_rating REAL,
            external_rating_count INTEGER DEFAULT 0,
            price_per_person INTEGER DEFAULT 450,
            phone TEXT DEFAULT '',
            website TEXT DEFAULT '',
            opening_hours TEXT DEFAULT '',
            maps_url TEXT DEFAULT '',
            owner_user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
            offer_text TEXT DEFAULT '',
            special_event TEXT DEFAULT '',
            student_perk TEXT DEFAULT '',
            vip_available INTEGER DEFAULT 0,
            spaces TEXT DEFAULT 'Lounge,Private Table,Rooftop',
            is_active INTEGER DEFAULT 1,
            updated_at TEXT DEFAULT CURRENT_TIMESTAMP
        );

        CREATE TABLE IF NOT EXISTS bookings (
            id TEXT PRIMARY KEY,
            user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
            place_id TEXT NOT NULL REFERENCES venues(place_id) ON DELETE CASCADE,
            occasion TEXT NOT NULL,
            guest_segment TEXT NOT NULL DEFAULT 'general',
            space_type TEXT NOT NULL,
            guests INTEGER NOT NULL DEFAULT 2,
            booking_datetime TEXT NOT NULL,
            est_bill INTEGER NOT NULL,
            student_discount_amt INTEGER NOT NULL DEFAULT 0,
            user_fee INTEGER NOT NULL,
            cafe_fee INTEGER NOT NULL,
            wingman_note TEXT DEFAULT '',
            friends_list TEXT DEFAULT '',
            guardian_pin TEXT NOT NULL,
            spark_partner_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
            status TEXT NOT NULL CHECK(status IN ('pending', 'approved', 'declined')) DEFAULT 'pending',
            rated INTEGER DEFAULT 0,
            created_at TEXT DEFAULT CURRENT_TIMESTAMP
        );

        CREATE TABLE IF NOT EXISTS reviews (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            booking_id TEXT NOT NULL UNIQUE REFERENCES bookings(id) ON DELETE CASCADE,
            user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
            place_id TEXT NOT NULL REFERENCES venues(place_id) ON DELETE CASCADE,
            omg REAL NOT NULL,
            food REAL NOT NULL,
            smell REAL NOT NULL,
            ambi REAL NOT NULL,
            safe REAL NOT NULL,
            comment TEXT DEFAULT '',
            created_at TEXT DEFAULT CURRENT_TIMESTAMP
        );

        CREATE TABLE IF NOT EXISTS ai_messages (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
            sender TEXT NOT NULL CHECK(sender IN ('user', 'ai')),
            mood TEXT DEFAULT 'breakup',
            lang TEXT DEFAULT 'en',
            content TEXT NOT NULL,
            created_at TEXT DEFAULT CURRENT_TIMESTAMP
        );

        CREATE TABLE IF NOT EXISTS settings (
            key TEXT PRIMARY KEY,
            value TEXT NOT NULL
        );
        """
    )

    # Lightweight forward-compatible column migrations if an older heart.db exists
    _ensure_column(conn, "users", "segment", "TEXT NOT NULL DEFAULT 'general'")
    _ensure_column(conn, "users", "institution", "TEXT DEFAULT ''")
    _ensure_column(conn, "users", "student_verified", "INTEGER DEFAULT 0")
    _ensure_column(conn, "users", "city", "TEXT DEFAULT ''")
    _ensure_column(conn, "venues", "student_perk", "TEXT DEFAULT ''")
    _ensure_column(conn, "bookings", "guest_segment", "TEXT NOT NULL DEFAULT 'general'")
    _ensure_column(conn, "bookings", "student_discount_amt", "INTEGER NOT NULL DEFAULT 0")

    defaults = {
        "user_convenience_fee": "29",
        "cafe_commission_pct": "6",
        "student_discount_pct": "15",
        "google_places_api_key": os.environ.get("GOOGLE_PLACES_API_KEY", ""),
        "foursquare_api_key": os.environ.get("FOURSQUARE_API_KEY", ""),
        "gemini_api_key": os.environ.get("GEMINI_API_KEY", ""),
        "ollama_model": os.environ.get("OLLAMA_MODEL", "llama3.2"),
    }
    for k, v in defaults.items():
        cur.execute("INSERT OR IGNORE INTO settings (key, value) VALUES (?, ?)", (k, v))

    admin_email = os.environ.get("HEART_ADMIN_EMAIL", "admin@heart.local")
    admin_pass = os.environ.get("HEART_ADMIN_PASSWORD", "HeartAdmin@123")
    existing_admin = cur.execute("SELECT id FROM users WHERE role = 'admin' LIMIT 1").fetchone()
    if not existing_admin:
        cur.execute(
            """
            INSERT INTO users (name, email, phone, password_hash, role, segment, institution, age, heart_coins)
            VALUES (?, ?, ?, ?, 'admin', 'general', 'HEART HQ', 25, 0)
            """,
            ("HEART Master Admin", admin_email, "", hash_password(admin_pass)),
        )

    conn.commit()
    conn.close()


def get_setting(conn: sqlite3.Connection, key: str, default: str = "") -> str:
    row = conn.execute("SELECT value FROM settings WHERE key = ?", (key,)).fetchone()
    return row["value"] if row else default


def set_setting(conn: sqlite3.Connection, key: str, value: str) -> None:
    conn.execute(
        "INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value",
        (key, str(value)),
    )
    conn.commit()
