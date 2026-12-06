<div align="center">

# ♥ HEART

**Intimate Venues · Real-World Connections · Empathetic AI**

A full-stack, zero-dependency hospitality & connection platform built for **students, singles, couples, families, and senior-friendly everyday use**.

[![Node.js](https://img.shields.io/badge/Node.js-18%2B-339933?style=flat-square&logo=nodedotjs&logoColor=white)](https://nodejs.org/)
[![Python](https://img.shields.io/badge/Python-3.13%2B-3776AB?style=flat-square&logo=python&logoColor=white)](https://www.python.org/)
[![Dependencies](https://img.shields.io/badge/Dependencies-Zero-c9425f?style=flat-square)](#quick-start)
[![CI](https://github.com/ayush-cyber2007/Heart-Project/actions/workflows/ci.yml/badge.svg)](https://github.com/ayush-cyber2007/Heart-Project/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-d8a76a?style=flat-square)](LICENSE)

[Quick Start](#quick-start) · [Architecture](#system-architecture) · [Features](#platform-features) · [API Reference](#api-reference) · [Deployment](#cloud--hotspot-sharing)

</div>

---

## Why HEART?

HEART connects **real local hospitality venues** (*Supply*) with **real human moments** (*Demand*) through one calm, romantic, easy-to-use interface—replacing fake listings, endless swiping, and robotic chat scripts.

```mermaid
flowchart LR
  U["Users & Students\n(Search · Spark · Ruh AI)"] -->|"Reserve / Verify ID / Review"| S["HEART Core Server\n(server.js / server.py)"]
  S -->|"Live Venue Discovery"| P["OpenStreetMap · Photon\nWikimedia · Google Places · Foursquare"]
  S -->|"Persistent Store"| D[("heart_store.json / heart.db")]
  S -->|"Bookings & Wingman Notes"| V["Venue Partner Desk\n(Approve · Offers · Student Perks)"]
  S -->|"Full Directory & ID Audit"| A["Master Control Admin\n(Fees · API Keys · CSV Export)"]
```

---

## Platform Features

| Module | What It Does |
| :--- | :--- |
| **Interactive 3D Heart** | Custom parametric 3D faceted heart mesh (`public/heart3d.js`) with candlelight shading, organic pulse, orbiting motes, and drag-to-rotate touch/mouse support. |
| **Multi-Platform Live Search** | Real-time venue discovery in any city or via GPS (**Near Me**) using **OpenStreetMap**, **Photon**, **Wikimedia GeoSearch**, and optional **Google Places** / **Foursquare** keys—complete with direct **Google Maps**, **Zomato**, **TripAdvisor**, **Booking.com**, and **Uber** links. |
| **Verified Student Plan** | Anti-misuse verification requiring **Institution Name**, **Student ID / Roll Number**, and **ID Card Photo Upload** (`POST /api/student/verify`) before unlocking automatic checkout discounts (`15%` default). |
| **Universal Accessibility** | English default with live **`EN \| Hinglish`** toggle, **`A+ Easy View`** large-text comfort mode (`16px` → `19px`), guided 4-card shortcuts, mobile bottom dock, and keyboard focus rings. |
| **Single Meet (Spark)** | Opt-in verified member directory for genuine face-to-face coffee introductions at safety-rated venues. |
| **Ruh · Heartfelt AI** | Human-like conversational companion with persisted chat memory, `English` & `Hinglish` support, optional **Gemini 2.5 Flash** or local **Ollama** integration, and safety guardrails. |
| **Silent Wingman & 5-Pillar Reviews** | Discreet table cues sent to venue reception, unique **Guardian Safety Pins** (`HRT-XXXX`), and post-visit ratings across **OMG**, **Food**, **Scent**, **Ambience**, and **Safety**. |
| **Venue Desk & Master Control** | Partner reception workflow (`Approve` / `Decline`, offers, Student Perks) plus full Admin oversight (member name, email, mobile number, Student ID card review, fee controls, and CSV export). |

---

## Project Structure

```text
Heart-Project/
├── .github/
│   ├── workflows/ci.yml           # Automated Node syntax & Python API test CI
│   ├── ISSUE_TEMPLATE/            # Bug report & feature request templates
│   └── pull_request_template.md
├── docs/
│   └── ARCHITECTURE.md            # Data model & accessibility architecture
├── public/
│   ├── index.html                 # Accessible multi-portal SPA shell
│   ├── styles.css                 # Romantic velvet & candlelight theme + responsive breakpoints
│   ├── i18n.js                    # English (default) + Hinglish dictionary
│   ├── heart3d.js                 # 3D Heart canvas engine & 3D card depth tilt
│   └── app.js                     # Frontend state, auth, live search, AI & Admin UI
├── services/
│   ├── places_service.py          # Multi-platform venue aggregator (Python)
│   └── ai_service.py              # Gemini / Ollama / contextual companion (Python)
├── tests/
│   └── test_api.py                # End-to-end API & frontend structural test suite
├── server.js                      # Zero-dependency Node.js server (recommended)
├── server.py                      # Zero-dependency Python 3.13+ server
├── db.py                          # SQLite schema, migrations & PBKDF2 hashing
├── Dockerfile & docker-compose.yml
├── render.yaml & package.json
├── AGENTS.md & CONTRIBUTING.md
└── run_heart.bat                  # Windows launcher
```

---

## Quick Start

### Option 1 — Node.js (Zero npm installs required)
```bash
git clone https://github.com/ayush-cyber2007/Heart-Project.git
cd Heart-Project
node server.js
```
Open **`http://127.0.0.1:8000`** in your browser. On Windows, you can also double-click `run_heart.bat`.

### Option 2 — Python 3.13+ (SQLite backend)
```bash
python server.py
```

### Option 3 — Docker
```bash
docker compose up --build
```

> **Default Master Control Login** (override anytime via `.env`):
> Email: `admin@heart.local` · Password: `HeartAdmin@123`

---

## Optional Environment Variables (`.env`)

Copy `.env.example` to `.env` to unlock cloud APIs (or paste keys directly inside **Master Control**):

```env
PORT=8000
GOOGLE_PLACES_API_KEY=
FOURSQUARE_API_KEY=
GEMINI_API_KEY=
OLLAMA_MODEL=llama3.2
HEART_ADMIN_EMAIL=admin@heart.local
HEART_ADMIN_PASSWORD=HeartAdmin@123
```

---

## API Reference

| Method & Path | Purpose |
| :--- | :--- |
| `GET /api/health` | Server health, active fees, and LAN / Hotspot URLs |
| `POST /api/auth/register` · `login` | Account registration (with optional Student ID) & Bearer token auth |
| `GET /api/places/search?q=...` | Live multi-platform search by city, venue, or `lat`/`lng` |
| `POST /api/student/verify` | Submit institution, Student ID number & ID card photo |
| `POST /api/user/favorites` | Save/remove favorite venues |
| `PATCH /api/user/preferences` | Persist phone, city, preferred space, guests & Wingman defaults |
| `POST /api/bookings` · `GET /mine` | Create reservation (enforcing verified Student discount) |
| `PATCH /api/bookings/:id/status` | Partner/Admin booking approval (`approved` / `declined`) |
| `POST /api/reviews` | Submit 5-pillar visit rating (`omg`, `food`, `smell`, `ambi`, `safe`) |
| `POST /api/ai/chat` · `GET /history` | Persisted conversation with **Ruh** |
| `GET /api/admin/overview` | Full member directory, Student ID audit, metrics & settings |

---

## Cloud & Hotspot Sharing

* **Same Mobile Hotspot / Wi-Fi (Free):** Connect both devices to the same hotspot/Wi-Fi and open **Share** in the top bar to copy the detected `http://<LAN-IP>:8000` link.
* **24/7 Cloud Deploy (Free Tier):** Connect this GitHub repository to **Render.com** using the included `render.yaml` or `Dockerfile`.

---

## Testing & Verification

```bash
node --check server.js
python -m unittest tests/test_api.py -v
```

---

<div align="center">
Built with care for genuine human connection · <a href="LICENSE">MIT License</a>
</div>
