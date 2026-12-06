import json
import sys
import tempfile
import threading
import unittest
import urllib.error
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))

import db  # noqa: E402
import server  # noqa: E402
from services.places_service import upsert_and_enrich_venues  # noqa: E402


class HeartApiIntegrationTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls) -> None:
        cls._tmpdir = tempfile.TemporaryDirectory()
        db.DB_PATH = Path(cls._tmpdir.name) / "test_heart.db"
        db.init_db()
        cls.httpd = server.ThreadingHTTPServer(("127.0.0.1", 0), server.HeartRequestHandler)
        cls.port = cls.httpd.server_address[1]
        cls.base = f"http://127.0.0.1:{cls.port}"
        cls.thread = threading.Thread(target=cls.httpd.serve_forever, daemon=True)
        cls.thread.start()

    @classmethod
    def tearDownClass(cls) -> None:
        cls.httpd.shutdown()
        cls.httpd.server_close()
        cls._tmpdir.cleanup()

    def request(self, method: str, path: str, body: dict | None = None, token: str = "") -> tuple[int, dict]:
        headers = {}
        data = None
        if token:
            headers["Authorization"] = f"Bearer {token}"
        if body is not None:
            data = json.dumps(body).encode("utf-8")
            headers["Content-Type"] = "application/json"
        req = urllib.request.Request(f"{self.base}{path}", data=data, headers=headers, method=method)
        try:
            with urllib.request.urlopen(req, timeout=10) as resp:
                return resp.status, json.loads(resp.read().decode("utf-8"))
        except urllib.error.HTTPError as exc:
            return exc.code, json.loads(exc.read().decode("utf-8"))

    def test_universal_student_and_full_ecosystem(self) -> None:
        # 1. Health & English default homepage
        status, health = self.request("GET", "/api/health")
        self.assertEqual(status, 200)
        self.assertTrue(health["ok"])
        self.assertEqual(health["student_discount_pct"], 15)

        with urllib.request.urlopen(f"{self.base}/", timeout=5) as r:
            html = r.read().decode("utf-8")
            self.assertIn("Curated tables for real moments", html)
            self.assertIn("Student Plan", html)

        # 2. Register universal Student Plan user & Venue Partner
        st, u_res = self.request("POST", "/api/auth/register", {
            "name": "Alex Rivera",
            "email": "alex@student.edu",
            "password": "pass1234",
            "role": "user",
            "segment": "student",
            "institution": "State University",
            "city": "Metro City",
        })
        self.assertEqual(st, 201)
        self.assertTrue(u_res["user"]["student_verified"])
        user_token = u_res["token"]

        st, p_res = self.request("POST", "/api/auth/register", {
            "name": "Velvet Bistro Owner",
            "email": "partner@bistro.local",
            "password": "pass1234",
            "role": "cafe_partner",
            "city": "Metro City",
        })
        self.assertEqual(st, 201)
        partner_token = p_res["token"]

        # 3. Seed real-format venue via places_service
        conn = db.get_conn()
        venues = upsert_and_enrich_venues(conn, [{
            "place_id": "osm_n_555001",
            "source": "openstreetmap",
            "name": "Velvet Courtyard Bistro",
            "category": "Cafe",
            "address": "12 Oak Avenue, Metro City",
            "city": "Metro City",
            "lat": 28.6139,
            "lng": 77.2090,
            "external_rating": 4.7,
            "external_rating_count": 140,
            "price_per_person": 500,
            "phone": "",
            "website": "",
            "opening_hours": "09:00-23:00",
            "maps_url": "https://www.google.com/maps/search/?api=1&query=28.6139,77.2090",
        }])
        conn.close()
        self.assertEqual(len(venues), 1)

        # 4. Partner claims & sets offer + student perk
        st, _ = self.request("POST", "/api/venues/claim", {"place_id": "osm_n_555001"}, token=partner_token)
        self.assertEqual(st, 200)
        st, _ = self.request("PATCH", "/api/venues/osm_n_555001", {
            "offer_text": "Candlelit corner available",
            "student_perk": "Free espresso refill with Student Plan",
            "vip_available": True,
            "price_per_person": 500,
        }, token=partner_token)
        self.assertEqual(st, 200)

        # 5. Student books for 2 guests (gross 1000 -> 15% student discount = 150 -> net 850)
        st, bk_res = self.request("POST", "/api/bookings", {
            "place_id": "osm_n_555001",
            "occasion": "Private Moment",
            "guest_segment": "student",
            "space_type": "Private Table",
            "guests": 2,
            "booking_datetime": "2026-12-12 19:30",
            "wingman_note": "Quiet acoustic corner",
        }, token=user_token)
        self.assertEqual(st, 201)
        self.assertEqual(bk_res["student_discount_amt"], 150)
        self.assertEqual(bk_res["est_bill"], 850)
        booking_id = bk_res["booking_id"]

        # 6. Partner approves booking
        st, _ = self.request("PATCH", f"/api/bookings/{booking_id}/status", {"status": "approved"}, token=partner_token)
        self.assertEqual(st, 200)

        # 7. User submits 5-pillar review
        st, rv_res = self.request("POST", "/api/reviews", {
            "booking_id": booking_id,
            "omg": 5,
            "food": 4.5,
            "smell": 5,
            "ambi": 5,
            "safe": 5,
            "comment": "Warm hospitality!",
        }, token=user_token)
        self.assertEqual(st, 201)
        self.assertEqual(rv_res["coins_earned"], 29 - 29 + 20)

        # 8. Spark opt-in & fetch
        st, _ = self.request("PATCH", "/api/spark/profile", {
            "spark_enabled": True,
            "spark_intent": "Coffee & Conversation",
            "spark_bio": "Love indie jazz and quiet coffee shops.",
            "spark_tags": "Jazz, Coffee, Books",
            "segment": "student",
            "city": "Metro City",
        }, token=user_token)
        self.assertEqual(st, 200)

        st, sp_list = self.request("GET", "/api/spark/profiles?segment=student", token=partner_token)
        self.assertEqual(st, 200)
        self.assertEqual(len(sp_list["profiles"]), 1)

        # 9. Ruh AI English + Hinglish support
        st, ai_en = self.request("POST", "/api/ai/chat", {
            "message": "They walked away without closure",
            "mood": "breakup",
            "lang": "en",
        }, token=user_token)
        self.assertEqual(st, 200)
        self.assertIn("closure", ai_en["reply"].lower())

        st, ai_hi = self.request("POST", "/api/ai/chat", {
            "message": "Neend nahi aa rahi",
            "mood": "lonely",
            "lang": "hinglish",
        }, token=user_token)
        self.assertEqual(st, 200)
        self.assertTrue(len(ai_hi["reply"]) > 20)

        # 10. Admin overview & student discount rate update
        st, adm_login = self.request("POST", "/api/auth/login", {
            "email": "admin@heart.local",
            "password": "HeartAdmin@123",
        })
        self.assertEqual(st, 200)
        adm_token = adm_login["token"]

        st, ov = self.request("GET", "/api/admin/overview", token=adm_token)
        self.assertEqual(st, 200)
        self.assertEqual(ov["metrics"]["student_count"], 1)
        self.assertEqual(ov["metrics"]["total_bookings"], 1)

        st, _ = self.request("PATCH", "/api/admin/settings", {"student_discount_pct": 20}, token=adm_token)
        self.assertEqual(st, 200)

    def test_frontend_structure_i18n_and_responsive_css(self) -> None:
        html = (ROOT / "public" / "index.html").read_text(encoding="utf-8")
        css = (ROOT / "public" / "styles.css").read_text(encoding="utf-8")
        i18n = (ROOT / "public" / "i18n.js").read_text(encoding="utf-8")
        for el_id in [
            "live-search-form", "live-search-input", "near-me-btn",
            "student-plan-form", "spark-grid", "ai-chat-form",
            "user-bookings-list", "cafe-partner-body", "admin-body",
        ]:
            self.assertIn(f'id="{el_id}"', html)
        self.assertIn("@media (max-width: 768px)", css)
        self.assertIn("@media (max-width: 1024px)", css)
        self.assertIn(".mobile-dock", css)
        self.assertIn("min-height: 44px", css)
        self.assertIn("HEART_I18N", i18n)
        self.assertIn("hinglish", i18n)


if __name__ == "__main__":
    unittest.main(verbosity=2)
