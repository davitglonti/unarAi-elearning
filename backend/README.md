# UnarAi E-Learning Backend — ASP.NET Core 9 Web API

Backend services for **UnarAi** built with **ASP.NET Core 9**, **Entity Framework Core 9**, **PostgreSQL / SQLite**, and **Clean Architecture**.

---

## Solution Structure

```
backend/
├── Elearning.sln
├── src/
│   ├── Elearning.Domain/            # Domain Entities, Enums, Audit & Soft-Delete Base Classes
│   ├── Elearning.Application/       # DTOs & Service Contracts (IAuthService, IUnarHireService, etc.)
│   ├── Elearning.Infrastructure/    # Persistence (EF Core), Gemini AI, UnarHire Relay, Bunny Stream, SEO, Security
│   └── Elearning.API/               # Controllers, Middleware, Signal/SSE Streams, WebSocket Endpoints
└── tests/
    └── Elearning.UnitTests/         # xUnit + FluentAssertions unit & security test suite
```

---

## Key Backend Services

- **Auth & Sessions (`AuthService`, `TokenService`):** JWT bearer tokens, Google OAuth verification, email verification, password reset, and FIFO multi-device session capping with automatic 30-day stale session cleanup.
- **Learning & Streaming (`CourseService`, `EnrollmentService`, `BunnyStreamService`, `VideoAccessService`):** Signed HLS playback URLs, watch-time verification, quizzes/exams, and QR-verifiable certificates.
- **AI Classroom Assistant (`AiAssistantService.*`):** Per-minute video frame & audio study materials, cheat-sheets, quiz generation, and quota-enforced Q&A.
- **UnarHire Voice Interviews (`UnarHireService.*`):**
  - Georgian cascade WebSocket relay (`gemini-3.5-transcribe-live` + `gemini-3.5-flash-lite` + `gemini-3.8-flash-tts` Voice Design).
  - English live WebSocket relay (`gemini-3.8-live-extended-thinking`).
  - Anti-cheat telemetry, server-side authentic transcripts, Readiness Scorecard, AI CV, and public UnarPass profiles.
- **SEO & Sitemap (`SeoMetaService`, `SitemapService`):** Cached metadata rendering and JSON-LD injection (`unarai-page-jsonld`) for courses, instructors, and blog posts.

---

## Development Commands

```powershell
# Run API locally (uses SQLite elearning.db when PostgreSQL is not configured)
dotnet run --project backend\src\Elearning.API --launch-profile http

# Run full unit & security test suite
dotnet test backend\Elearning.sln
```
