# RailPulse — Railway Tracking and Arrival Time Prediction System

A full-stack, mobile-first web application that helps railway passengers check live train running status, track trains on an interactive OpenStreetMap map, compare **Scheduled vs Predicted Arrival Times (ETA)**, subscribe to real-time alerts, and submit feedback — paired with a full Administrator CRUD & simulation control panel.

---

## Tech Stack

- **Frontend:** React 18, React Router 6, Vite, Leaflet + OpenStreetMap, Lucide Icons
- **Backend:** Node.js (v22+), Express REST API
- **Database:** SQLite (`node:sqlite` built-in `DatabaseSync`) with 8 core tables:
  `Users`, `Trains`, `Stations`, `Routes`, `Schedules`, `TrackingRecords`, `Notifications`, `Feedback` (plus `UserFavorites` & `RecentSearches`)
- **Authentication & Security:** JWT (`jsonwebtoken`), `bcryptjs` password hashing, `helmet`, role-based route protection (`passenger` vs `admin`), strict server-side input validation
- **Replaceable Architecture:**
  - `DataSourceAdapter` (`SimulatedDataSourceAdapter` + `ExternalNtesAdapterStub`)
  - `PredictionService` (`RuleBasedEtaPredictor` + `MlEtaPredictorStub`)
  - `SimulationEngine` (periodic 15-second movement, speed, delay, and notification evaluator)

---

## Project Structure

```text
c:\Railway\
├── backend/
│   ├── src/
│   │   ├── config/env.js
│   │   ├── db/
│   │   │   ├── schema.sql
│   │   │   ├── database.js
│   │   │   ├── seedData.js       # 32 stations, 18 trains with routes & schedules
│   │   │   └── seed.js
│   │   ├── middleware/auth.js
│   │   ├── routes/
│   │   │   ├── auth.routes.js
│   │   │   ├── trains.routes.js
│   │   │   ├── passenger.routes.js
│   │   │   ├── notifications.routes.js
│   │   │   ├── feedback.routes.js
│   │   │   └── admin.routes.js
│   │   ├── services/
│   │   │   ├── dataSource/DataSourceAdapter.js
│   │   │   ├── prediction/PredictionService.js
│   │   │   ├── notifications/NotificationService.js
│   │   │   ├── simulation/SimulationEngine.js
│   │   │   └── TrainQueryService.js
│   │   ├── utils/
│   │   │   ├── time.js
│   │   │   └── validation.js
│   │   ├── app.js
│   │   └── server.js
│   └── tests/
│       ├── authValidation.test.js
│       ├── trainSearch.test.js
│       └── etaPrediction.test.js
└── frontend/
    ├── index.html
    ├── vite.config.js
    └── src/
        ├── components/ (Navbar, StatusBadge, TrainMap, TrainSearchBar)
        ├── context/AuthContext.jsx
        ├── pages/ (11 screens)
        ├── styles/index.css
        └── utils/ (api.js, i18n.js)
```

---

## Setup and Run Instructions

### 1. Prerequisites
- **Node.js v22+** (`node -v`) and **npm** (`npm -v`)

### 2. Install Dependencies & Seed Database
```powershell
cd c:\Railway\backend
npm install
npm run seed

cd c:\Railway\frontend
npm install
```

### 3. Run the Application (Two Terminals)
**Terminal 1 — Backend API (`http://localhost:5000`):**
```powershell
cd c:\Railway\backend
npm start
```

**Terminal 2 — Frontend Dev Server (`http://localhost:5173`):**
```powershell
cd c:\Railway\frontend
npm run dev
```

Open `http://localhost:5173` in your browser (desktop, tablet, or mobile viewport).

### 4. Run Automated Tests
```powershell
cd c:\Railway\backend
npm test
```

---

## Seeded Demo Accounts

| Role | Email | Password |
| :--- | :--- | :--- |
| **Passenger** | `passenger@railpulse.in` | `Passenger@123` |
| **Administrator** | `admin@railpulse.in` | `Admin@123` |

Database includes **32 major stations** and **18 trains** across Rajdhani, Shatabdi, Vande Bharat, Duronto, Superfast, and Mail/Express corridors.

---

## REST API Endpoints

### Health
- `GET /api/health` — API health, simulation status, and active data source status

### Authentication (`/api/auth`)
- `POST /api/auth/register` — Register passenger account (validates name, email, 10-digit phone, password strength, duplicate email)
- `POST /api/auth/login` — Authenticate and receive JWT + user profile
- `POST /api/auth/logout` — Secure logout confirmation
- `GET /api/auth/me` — Get current authenticated user
- `PUT /api/auth/preferences` — Update preferred location & language (`en`, `hi`, `bn`)

### Trains, Tracking & Prediction (`/api/trains`)
- `GET /api/trains?q=&source=&destination=&station=` — Search trains by number, name, source, destination, or intermediate station
- `GET /api/trains/autocomplete?q=` — Autocomplete suggestions for trains and stations
- `GET /api/trains/stations` — List all stations
- `GET /api/trains/:id` — Full train details, route, schedules, and route timeline
- `GET /api/trains/:id/tracking` — Live location, speed, delay, current/previous/next station, and stale-data flags
- `GET /api/trains/:id/eta?stationId=` — Scheduled vs Predicted arrival/departure comparison and prediction factors

### Passenger Dashboard (`/api/passenger`) *(Authenticated)*
- `GET /api/passenger/dashboard` — Favourite trains, recent searches, and latest alerts
- `POST /api/passenger/favorites/:trainId` — Add train to favourites
- `DELETE /api/passenger/favorites/:trainId` — Remove train from favourites
- `POST /api/passenger/recent-searches` — Record a recent search

### Notifications & Alerts (`/api/notifications`) *(Authenticated)*
- `GET /api/notifications` — List alerts & unread count
- `POST /api/notifications/subscribe` — Subscribe to `train_delayed`, `approaching_station`, `reached_station` (plus beta stubs)
- `PATCH /api/notifications/:id/read` — Mark notification as read
- `PATCH /api/notifications/read-all` — Mark all notifications as read
- `DELETE /api/notifications/:id` — Remove alert subscription

### Feedback (`/api/feedback`) *(Authenticated)*
- `POST /api/feedback` — Submit 1–5 star rating and comment
- `GET /api/feedback/my` — List current user's feedback submissions

### Admin Panel (`/api/admin`) *(Admin Role Required)*
- `GET /api/admin/overview` — System counts, average rating, and simulation status
- `GET /api/admin/trains` — List all trains for management
- `POST /api/admin/trains`, `PUT /api/admin/trains/:id`, `DELETE /api/admin/trains/:id` — Train CRUD
- `PUT /api/admin/trains/:id/route-schedule` — Update ordered stops, distances, platforms, halts, and schedules
- `PATCH /api/admin/trains/:id/status` — Update running status (`On Time`, `Delayed`, `Cancelled`, `Not Started`, `Arrived`), delay, and speed
- `POST /api/admin/stations`, `PUT /api/admin/stations/:id`, `DELETE /api/admin/stations/:id` — Station CRUD
- `GET /api/admin/feedback` — View all passenger feedback and average rating statistics
- `POST /api/admin/simulation/tick` — Trigger an immediate simulation movement tick
- `POST /api/admin/simulation/toggle` — Pause/resume simulation or simulate data source outage/recovery
