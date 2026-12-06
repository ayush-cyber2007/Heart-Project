# HEART System Architecture

## 1. Platform Flow (Water · Bottle · Thirst · Fuel)

- **Supply (Venues)**: Real cafes, lounges, and hotels discovered dynamically via OpenStreetMap or Google Places API and cached in SQLite `venues`. Venue owners can claim their real listing and manage offers, Student Perks, and VIP suites.
- **Platform (Bottle)**: `server.py` connects guests and venues with minimal fees (`user_convenience_fee` returned as Heart Coins + `cafe_commission_pct` paid by partners), Guardian Safety Pins, Silent Wingman notes, and 5-pillar reviews.
- **Demand (Users)**: Universal segments—`student`, `single`, `couple`, and `general`—each supported with tailored checkout savings, Spark introductions, and Ruh AI support.

## 2. Database Schema (`heart.db`)

- `users`: Accounts (`user`, `cafe_partner`, `admin`), `segment`, `institution`, `student_verified`, `city`, `heart_coins`, and opt-in Spark fields.
- `sessions`: Bearer authentication tokens.
- `venues`: Cached real places (`place_id`, `source`, coordinates, external ratings, partner ownership, `offer_text`, `student_perk`, `special_event`).
- `bookings`: Reservations with `guest_segment`, `student_discount_amt`, `wingman_note`, `guardian_pin`, and `status` (`pending`, `approved`, `declined`).
- `reviews`: Post-visit 5-pillar ratings (`omg`, `food`, `smell`, `ambi`, `safe`).
- `ai_messages`: Per-user persisted conversation history with Ruh.
- `settings`: Dynamic platform fees, Student Plan discount %, and optional API keys.

## 3. Accessibility & Multi-Device Support

- Responsive CSS grid breakpoints for desktop (`>1024px`), tablet (`768px–1024px`), and mobile (`320px–768px`).
- Touch-friendly `44px+` interactive controls, mobile bottom dock navigation, visible keyboard focus rings (`:focus-visible`), skip navigation link, and explicit `<label for="...">` associations.
