<div align="center">

![HEART — Platform Banner](assets/banner.svg)

<br />

[![Node.js](https://img.shields.io/badge/Node.js-18%2B-190E14?style=flat-square&labelColor=11090D&color=C9425F&logo=nodedotjs&logoColor=F8F0EA)](server.js)
[![Python](https://img.shields.io/badge/Python-3.13%2B-190E14?style=flat-square&labelColor=11090D&color=D8A76A&logo=python&logoColor=F8F0EA)](server.py)
[![Dependencies](https://img.shields.io/badge/Runtime_Dependencies-Zero-190E14?style=flat-square&labelColor=11090D&color=C9425F)](#installation)
[![CI](https://github.com/ayush-cyber2007/Heart-Project/actions/workflows/ci.yml/badge.svg)](https://github.com/ayush-cyber2007/Heart-Project/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-190E14?style=flat-square&labelColor=11090D&color=D8A76A)](LICENSE)

**Live Venue Discovery · Verified Student Plan · Real-Table Connections · Empathetic AI**

[Overview](#overview) · [Architecture](#architecture) · [Screenshots](#application-screenshots) · [Installation](#installation) · [API Reference](#api-documentation)

</div>

---

## Overview

**HEART** is a zero-dependency full-stack hospitality, real-world social meetup, and empathetic AI companion platform designed for **students, singles, couples, families, and senior-friendly everyday use**.

It unifies three synchronized portals—**Explore & Guest Portal**, **Venue Partner Desk**, and **Master Control**—backed by dual Node.js (`server.js`) and Python 3.13 + SQLite (`server.py` / `db.py`) runtime implementations.

---

## Problem Statement

Modern dining, social discovery, and emotional-support apps suffer from three disconnects:

1. **Fragmented local discovery:** Users switch across maps, review sites, and ride apps without occasion-aware reservations or discreet hospitality notes.
2. **Unverified student discounts:** Platforms either lock discounts to specific colleges or allow unverified claims without ID card validation.
3. **Impersonal swipe & bot UX:** Endless swiping replaces safe in-person introductions, while generic chatbots feel scripted during late-night emotional distress.

---

## Key Features

- **Interactive 3D Parametric Heart (`public/heart3d.js`):** Real-time faceted 3D heart mesh with candlelight specular lighting, organic heartbeat pulse, orbiting dust motes, drag-to-rotate pointer/touch controls, and 3D depth card tilt.
- **Multi-Platform Live Venue Search:** Searches real cafes, restaurants, and boutique hotels in any city—or via GPS (**Near Me**)—aggregating **OpenStreetMap**, **Photon**, **Wikimedia GeoSearch**, and optional **Google Places v1** / **Foursquare v3** APIs with direct deep links to **Google Maps**, **Zomato**, **TripAdvisor**, **Booking.com**, and **Uber**.
- **Anti-Misuse Verified Student Plan:** Requires institution name, Student ID / roll number, and ID card image upload (`POST /api/student/verify`) before unlocking checkout discounts (`15%` default, enforced server-side).
- **Accessible & Multi-Lingual UI:** Defaults to English with instant **`EN | Hinglish`** switching (`public/i18n.js`), **`A+ Easy View`** large-text comfort mode (`16px` → `19px`), guided 4-card shortcuts, and a responsive mobile bottom dock.
- **Single Meet (Spark) & Silent Wingman:** Opt-in real member coffee introductions paired with private hospitality cues and unique **Guardian Safety Pins** (`HRT-XXXX`).
- **Ruh · Heartfelt AI Companion:** Persisted conversation memory with `English` & `Hinglish` modes, optional **Gemini 2.5 Flash** or local **Ollama** integration, and crisis-care guardrails.
- **Master Control & Venue Partner Desk:** Claim real venues, approve/decline bookings, audit full member details, approve/reject Student ID cards, adjust fees, and export member CSVs.

---

## Technology Stack

| Layer | Technologies |
| :--- | :--- |
| **Frontend** | Vanilla HTML5, CSS3, ES6+ JavaScript, Custom 3D HTML5 Canvas, Responsive CSS Grid |
| **Primary Runtime** | Node.js 18+ (`server.js` using built-in `http`, `https`, `crypto`, `fs`, `os`) |
| **Alternative Runtime** | Python 3.13+ (`server.py` + `db.py` with SQLite `heart.db` & `ThreadingHTTPServer`) |
| **Live Discovery** | OpenStreetMap (Overpass & Nominatim), Photon, Wikimedia GeoSearch, Google Places API v1, Foursquare v3 |
| **AI Integration** | Google Gemini 2.5 Flash REST API, Local Ollama (`127.0.0.1:11434`), Contextual Memory Engine |
| **DevOps & CI** | GitHub Actions, Docker & Docker Compose, Render (`render.yaml`) |

---

## Architecture

```mermaid
flowchart LR
  Client["Web App\n(3D Heart · i18n · Comfort Mode)"] -->|REST + Bearer Auth| API["HEART Server\n(server.js / server.py)"]
  API -->|"Live Geo / Venue Search"| Places["OpenStreetMap · Photon\nWikimedia · Google · Foursquare"]
  API -->|"LLM / Memory Chat"| AI["Gemini 2.5 Flash\nOllama / Contextual Engine"]
  API -->|"Persisted State"| DB[("SQLite heart.db\nor heart_store.json")]
  API -->|"Partner Queue & Offers"| Partner["Venue Partner Desk"]
  API -->|"Full Directory & ID Audit"| Admin["Master Control Admin"]
```

---

## Application Screenshots

<table>
  <tr>
    <td width="50%" align="center">
      <img src="assets/screenshots/heart-hero-3d.png" alt="HEART Hero and Interactive 3D Heart" />
      <br /><sub><strong>Interactive 3D Heart Hero &amp; Guided Shortcuts</strong></sub>
    </td>
    <td width="50%" align="center">
      <img src="assets/screenshots/heart-live-search.png" alt="HEART Live Multi-Platform Venue Search" />
      <br /><sub><strong>Live Multi-Platform Venue Discovery &amp; Landmarks</strong></sub>
    </td>
  </tr>
</table>

---

## Folder Structure

```text
Heart-Project/
├── .github/
│   ├── workflows/ci.yml           # Automated Node syntax & Python integration tests
│   ├── ISSUE_TEMPLATE/            # Bug report & feature request templates
│   └── pull_request_template.md
├── assets/
│   ├── banner.svg                 # Repository 16:9 header banner
│   └── screenshots/               # Genuine captured application screenshots
├── docs/
│   └── ARCHITECTURE.md            # Schema, flows & accessibility notes
├── public/
│   ├── index.html                 # Multi-portal accessible HTML shell
│   ├── styles.css                 # Responsive theme + A+ Easy View comfort mode
│   ├── i18n.js                    # English (default) & Hinglish localization
│   ├── heart3d.js                 # Volumetric 3D Heart canvas + card tilt
│   └── app.js                     # Client state, auth, search, AI & Admin views
├── services/
│   ├── places_service.py          # Multi-platform venue aggregator (Python)
│   └── ai_service.py              # Gemini / Ollama / contextual companion (Python)
├── tests/
│   └── test_api.py                # Automated API & frontend structural test suite
├── server.js                      # Zero-dependency Node.js backend
├── server.py                      # Zero-dependency Python 3.13+ backend
├── db.py                          # SQLite schema, migrations & PBKDF2 auth
├── Dockerfile & docker-compose.yml
├── render.yaml & package.json
├── AGENTS.md & CONTRIBUTING.md
└── run_heart.bat
```

---

## Installation

### Prerequisites
- **Node.js 18+** (for `server.js`), **or Python 3.13+** (for `server.py`), **or Docker**.
- Zero third-party `npm` or `pip` packages are required.

```bash
git clone https://github.com/ayush-cyber2007/Heart-Project.git
cd Heart-Project
```

---

## Configuration

Copy `.env.example` to `.env` if you want to enable optional cloud APIs or customize the admin account:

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

## Usage

- **Node.js (Recommended):**
  ```bash
  node server.js
  ```
- **Python + SQLite:**
  ```bash
  python server.py
  ```
- **Docker:**
  ```bash
  docker compose up --build
  ```
- **Windows Launcher:** Double-click `run_heart.bat`.

Open **`http://127.0.0.1:8000`** in your browser. To share over the same Mobile Hotspot or Wi-Fi, click **Share** in the top bar to copy the detected `http://<LAN-IP>:8000` link.

---

## API Documentation

| Method & Endpoint | Auth | Description |
| :--- | :--- | :--- |
| `GET /api/health` | Public | Health check, fee settings, and local/LAN share URLs |
| `POST /api/auth/register` | Public | Register member or venue partner (with optional Student ID) |
| `POST /api/auth/login` | Public | Authenticate and receive a Bearer session token |
| `GET /api/places/search` | Public | Live multi-platform venue search by `q` or `lat`/`lng` |
| `POST /api/student/verify` | Bearer | Upload Student ID number & photo for verification |
| `POST /api/user/favorites` | Bearer | Toggle saved favorite venues |
| `PATCH /api/user/preferences` | Bearer | Save phone, city, preferred table space, guests & Wingman note |
| `POST /api/bookings` | Bearer | Create table reservation (server-enforced Student discount) |
| `PATCH /api/bookings/:id/status` | Partner/Admin | Approve or decline incoming reservation |
| `POST /api/reviews` | Bearer | Submit 5-pillar rating for an approved booking |
| `POST /api/ai/chat` | Bearer | Send message to **Ruh** and persist conversation |
| `GET /api/admin/overview` | Admin | Full member directory, Student ID queue, metrics & settings |

---

## Security Considerations

- **Password Storage:** Passwords use per-user 16-byte random salts with `PBKDF2-HMAC-SHA256` (`120,000` iterations) and timing-safe verification.
- **Server-Side Discount Enforcement:** Student discounts are never trusted from client flags; checkout verifies `student_verified === true` on the server.
- **Secret Hygiene:** `.env`, `heart.db`, and `heart_store.json` are excluded in `.gitignore`. Always set a strong `HEART_ADMIN_PASSWORD` in `.env` before internet deployment.

---

## Testing

```bash
node --check server.js
python -m unittest tests/test_api.py -v
```

---

## Future Roadmap

- [ ] Real-time WebSocket booking notifications for Venue Desk
- [ ] Optional PostgreSQL adapter for horizontal cloud scaling
- [ ] Automated OCR pre-check helper for Student ID uploads

---

## Contributing

Contributions are welcome. Please review [CONTRIBUTING.md](CONTRIBUTING.md) and open a pull request using the repository template.

---

## License

Licensed under the [MIT License](LICENSE).

---

## Author

**Ayush Agarwal** — B.Tech CSE (Cybersecurity & Forensics)  
[GitHub](https://github.com/ayush-cyber2007) · [ayushagarwal.gyan@gmail.com](mailto:ayushagarwal.gyan@gmail.com)
