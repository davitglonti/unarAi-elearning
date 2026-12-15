# UnarAi — AI-Powered E-Learning & Career Acceleration Platform

[![ASP.NET Core](https://img.shields.io/badge/ASP.NET%20Core-9.0-6C2BFF.svg)](https://dotnet.microsoft.com/)
[![React](https://img.shields.io/badge/React-19.0-blue.svg)](https://react.dev/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind%20CSS-v3-7C3AED.svg)](https://tailwindcss.com/)
[![Entity Framework Core](https://img.shields.io/badge/EF%20Core-9.0-512BD4.svg)](https://learn.microsoft.com/ef/)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL-17-336791.svg)](https://www.postgresql.org/)

**UnarAi** ([unarai.com](https://unarai.com)) is an interactive, bilingual (Georgian & English) online learning and career-readiness platform built with a **React 19 + Vite** frontend and an **ASP.NET Core 9 Clean Architecture** backend backed by **PostgreSQL**, **Bunny Stream CDN**, and **Google Gemini** multimodal AI.

---

## Key Capabilities

- **Interactive Video Classroom (`BunnyPlayer` + AI Study Studio)**
  - HLS adaptive streaming via Bunny Stream with HMAC-signed playback URLs and watch-time enforcement.
  - Real-time **AI Hand-Raise Mentor**: pause any frame of a lecture and ask context-aware questions grounded in the video/lesson transcript.
  - Auto-generated study materials, cheat-sheets, interactive flashcards seeded from quiz mistakes, personal lesson notes, and live Q&A.
  - Real-time lesson ratings streamed over SSE.

- **UnarHire — Live AI Technical Voice Interviews & UnarPass**
  - **Georgian High-Fluency Voice Cascade**: Real-time `gemini-3.5-transcribe-live` (`ka-GE` + English IT terminology) -> fast reasoning Brain -> `gemini-3.8-flash-tts` with custom `ka-GE` Voice Design persona, smart mid-thought pause grace, and anti-cheat telemetry (silence watchdog + tab-switch focus guard).
  - **English Live Native Audio**: Low-latency bidirectional WebSocket relay on `gemini-3.8-live-extended-thinking`.
  - **Readiness Scorecard & Verified UnarPass**: Automatic 0–100 scoring across Technical Depth, Practical Thinking, and Communication, direct weak-lesson links, AI-generated CV summary, and opt-in public **UnarPass** employer links (`/pass/{slug}`).

- **Gamification, Certificates & Personalized Onboarding**
  - **UnarFox** animated mascot across onboarding, AI mentor, quiz celebrations, and achievement milestones.
  - Dynamic **UnarFox Roadmap Quiz** matching learners to published courses by category, difficulty level, and rating.
  - 5-tier XP level emblems (`Level` progression badges), streak tracking, and QR-verified digital certificates (`/certificate/{id}`).

- **Subscriptions, B2B Teams & Instructor / Admin Studios**
  - **UnarAi Pro** subscriptions, promo codes (`UNARAI`, `UNARAI2026`, `WELCOME50`, `STUDENT10`), single-course purchases, and **UnarAi Business** corporate portals with seat licensing and invoicing.
  - Full **Admin Dashboard** for CMS landing customization, course approvals, Bunny Stream sync, AI quota & model configuration, UnarHire candidate review, and security/device session telemetry.

- **Security & SEO Architecture**
  - JWT Bearer authentication + Google OAuth + multi-device FIFO session cap (auto-retires oldest inactive sessions after 30 days) + strict disposable email blocking.
  - SSR metadata, JSON-LD schema (`unarai-page-jsonld`), and dynamic XML sitemap generation for `/courses/{slug}`, `/blog/{slug}`, and `/instructor/{slug}`.
  - Server-enforced AI quotas, SSRF/path-traversal guards, Caddy TLS reverse proxy, and Nginx rate limiting.

---

## Architecture

```
elearning/
├── src/                               # React 19 + Vite Frontend
│   ├── components/
│   │   ├── admin/                     # Admin CMS, Bunny, AI Settings, UnarHire, Security tabs
│   │   ├── common/                    # UnarPortalShell, ErrorBoundary, NotificationBell, Auth menus
│   │   ├── hire/                      # UnarHireCallModal (WebAudio 16k/24k PCM + live subtitles)
│   │   ├── player/                    # BunnyPlayer, AI Mentor tabs, Exam proctoring, Notes, Q&A
│   │   └── student/                   # Dashboard widgets, Achievements, UnarFox Roadmap Quiz
│   ├── pages/                         # Landing, Courses, Player, UnarHire, UnarPass, Business, Admin
│   ├── context/                       # AuthContext, SettingsContext (live CMS configuration)
│   └── services/api/                  # Modular HTTP & WebSocket API clients
│
├── backend/                           # ASP.NET Core 9 Clean Architecture
│   ├── Elearning.sln
│   ├── src/
│   │   ├── Elearning.Domain/          # Entities (User, Course, Order, UnarHireInterview, UnarPassProfile, ...)
│   │   ├── Elearning.Application/     # DTOs, Service Interfaces
│   │   ├── Elearning.Infrastructure/  # EF Core DbContext, SeedData, Gemini AI, UnarHire, Bunny, Email, SEO
│   │   └── Elearning.API/             # Controllers, Middleware, WebSocket Relay, Health Checks
│   └── tests/Elearning.UnitTests/     # xUnit + FluentAssertions test suite
│
├── docker/postgres/                   # Least-privilege DB initialization script
├── docker-compose.yml                 # Production stack (postgres, db-migrate, backend, frontend, caddy)
├── Caddyfile                          # TLS termination & edge routing
└── nginx.conf                         # SPA routing, SSE limits, and WebSocket proxy
```

---

## Quick Start (Local Development)

### Prerequisites
- [Node.js](https://nodejs.org/) (v20+)
- [.NET 9 SDK](https://dotnet.microsoft.com/download/dotnet/9.0)

### 1. Start the Backend API
```powershell
cd backend
dotnet restore
dotnet run --project src/Elearning.API --launch-profile http
```
- **API Base URL:** `http://localhost:5000`
- **Swagger (Development only):** `http://localhost:5000/swagger`

### 2. Start the Frontend
```powershell
npm install
npm run dev
```
- **Frontend URL:** `http://localhost:5173`

### 3. Run Tests & Production Build
```powershell
dotnet test backend\Elearning.sln
npm run build
```

---

## Production Deployment (Docker Compose)

Configure `.env` (based on `.env.example` with strong generated secrets) and launch:
```bash
docker compose up -d --build
```
The stack initializes PostgreSQL with least-privilege runtime credentials, runs EF Core migrations automatically via `db-migrate`, starts the API + Vite/Nginx frontend, and provisions HTTPS via Caddy.

---

## Development Demo Accounts
*(Seeded in `Development` environment only via [SeedData.cs](backend/src/Elearning.Infrastructure/Data/SeedData.cs))*

| Role | Email | Password |
|---|---|---|
| **Student** | `student@unarai.com` | `Password123!` |
| **Instructor** | `lina@unarai.com` | `Password123!` |
| **Instructor** | `marcus@unarai.com` | `Password123!` |
| **Instructor** | `sophia@unarai.com` | `Password123!` |
