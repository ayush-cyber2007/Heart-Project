# HEART — Intimate Venues, Genuine Connections & Empathetic AI

HEART is a full-stack hospitality, real-world social meetup, and emotional companion platform designed for **students, singles, couples, friends, and celebration hosts** anywhere in the world.

## Core Capabilities

- **Live Global Venue Search (`/api/places/search`)**: Search real cafes, coffee houses, boutique hotels, and lounges in any city—or use browser GPS (**Near Me**). Works out of the box via **OpenStreetMap Nominatim + Overpass API**, and upgrades automatically to **Google Places API v1** when a key is configured.
- **Universal Student Plan**: Open to students from any school, college, or university worldwide—applies automatic bill savings (default `15%`, configurable in Master Control) plus `100%` of the minimal booking convenience fee returned as **Heart Coins**.
- **Single Meet (Spark)**: Opt-in real member profiles for genuine face-to-face coffee introductions at verified venues.
- **Ruh · Heartfelt AI Companion (`/api/ai/chat`)**: English-first emotional support companion with optional **Hinglish** toggle, persisted SQLite chat history, Gemini API support, and local Ollama support.
- **Silent Wingman & Guardian Safety Pin**: Private table instructions passed to the Venue Partner desk alongside a unique Guardian Pin for every booking.
- **5-Pillar Hospitality Reviews**: Verified post-visit ratings across **OMG Experience**, **Food**, **Scent/Freshness**, **Ambience**, and **Safety**.
- **Three Integrated Portals**:
  1. **Explore & User Portal** (Search, Student Plan, Spark, Ruh AI, Reservations)
  2. **Venue Desk** (Claim real venues, Approve/Decline bookings, publish offers & Student Perks)
  3. **Master Control** (Pricing, Student discount rates, API keys, user & reservation oversight)

## Folder Structure

```text
Heart Project/
├── server.py                  # Threaded HTTP server & REST API
├── db.py                      # SQLite schema, migrations & PBKDF2 password hashing
├── services/
│   ├── places_service.py      # Google Places API v1 + OpenStreetMap Nominatim/Overpass
│   └── ai_service.py          # Gemini API + Ollama + contextual fallback companion
├── public/
│   ├── index.html             # Accessible, responsive HTML shell
│   ├── styles.css             # Romantic editorial theme + mobile/tablet/desktop CSS
│   ├── i18n.js                # English (default) + Hinglish translations
│   └── app.js                 # Frontend SPA connected to /api/*
├── docs/
│   └── ARCHITECTURE.md        # System design & database overview
├── tests/
│   └── test_api.py            # Automated end-to-end API integration suite
├── .env.example               # Optional environment variables
├── requirements.txt           # Runtime notes (zero external pip dependencies required)
└── run_heart.bat              # Windows launcher
```

## Quick Start

1. Optional: copy `.env.example` to `.env` and add `GOOGLE_PLACES_API_KEY` and/or `GEMINI_API_KEY`.
2. Start the server:
   ```powershell
   python server.py
   ```
   Or double-click `run_heart.bat` on Windows.
3. Open `http://127.0.0.1:8000` in any desktop, tablet, or mobile browser.
4. Default Master Control login (change via `.env`): `admin@heart.local` / `HeartAdmin@123`.

## Running Tests

```powershell
python -m unittest tests/test_api.py -v
```
