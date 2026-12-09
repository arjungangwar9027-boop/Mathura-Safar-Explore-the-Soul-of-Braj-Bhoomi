# Mathura Safar – Explore the Soul of Braj Bhoomi

A full-stack heritage discovery, travel-circuit, and trip-planning platform curated for GLA University students, families, and pilgrims exploring Braj Mandal (Mathura, Vrindavan, Govardhan, Radha Kund, Barsana, Nandgaon, Gokul, Mahavan, Baldev, Kamyavan, and Hodal).

## Architecture Overview

- **Frontend:** React 19, TypeScript, Tailwind CSS v4, Lucide React, Leaflet + OpenStreetMap
- **Backend:** Node.js, Express, SQLite (`better-sqlite3` with `PRAGMA foreign_keys = ON` and `PRAGMA journal_mode = WAL`), `bcryptjs`, `jsonwebtoken` (`jti` revocation via `revoked_tokens`)
- **AI Assistant:** Server-side `@google/genai` (`gemini-4-hydrogen`) grounded strictly in SQLite `places`, `travel_circuits`, and `ready_itineraries`, with deterministic SQLite synthesis fallback
- **Offline Capability:** User-isolated `localStorage` caches (`mathura_safar_*_${user_id}`) with timestamp-based conflict-safe re-synchronization via `POST /api/sync`

## Environment Variables (`.env`)

Copy `.env.example` to `.env` and configure as needed:

```env
PORT=3000
SQLITE_DB_PATH=./database/mathura_safar.db
JWT_SECRET=replace_with_a_strong_64_char_random_secret
GEMINI_API_KEY=optional_backend_gemini_api_key
ADMIN_BOOT_EMAIL=optional_server_side_admin_email
ADMIN_BOOT_PASSWORD=optional_server_side_admin_password
CORS_ORIGIN=http://localhost:3000
```

## Setup & Run Commands

```bash
# 1. Install dependencies
npm install

# 2. Initialize SQLite tables, indexes & run idempotent Braj catalog seed
npm run seed

# 3. Start full-stack Express + Vite server (port 3000)
npm run dev

# Or run production build + start
npm run build
NODE_ENV=production npm run server
```

## Verification Checklist

- [x] **Idempotent Seeding (`npm run seed`):** Seeds all 82 genuine Braj destinations (`IDs 1–82`), 5 Travel Circuits, 8 Ready-Made Itineraries, and Demo Student (`user_101`) without duplicating rows or deleting user records.
- [x] **Examiner Demo Filter:** Selecting **Area = "Govardhan"** and **Category = "Cultural Heritage"** immediately returns **Kusum Sarovar** (`id: 1`) and **Mansi Ganga Kund** (`id: 2`).
- [x] **Authentication & User Profile:** Sign Up, Sign In, Public Demo Student Login (`Arjun – GLA Student`), Profile view/edit (`PUT /api/users/profile`), Password change (`PUT /api/users/password`), and Logout token revocation (`revoked_tokens`).
- [x] **Circuits & Clonable Itineraries:** All 5 Circuits and 8 Ready-Made Itineraries load from SQLite, clone to personal Trip Planner (`POST /api/itineraries/:id/clone`), support `Move Up` / `Move Down` reordering, dates/notes editing, and export/share.
- [x] **Offline Synchronization:** Changes made while offline are stored under user-scoped keys and safely synced via `POST /api/sync` on reconnect.
- [x] **Server-Enforced Admin Security:** No frontend role toggle exists; `/api/admin/*` requires a server-signed JWT with `role === 'admin'` and records all actions in `admin_audit_logs`.
- [x] **Grounded Braj Guide & Truth Policy:** `/api/ai/ask` answers from verified database records and explicitly flags unverified timings/tariffs as `"Not confirmed – check locally"`.
