# Alumni Tracking System

A backend system to track Management Information Systems (MIS) graduates of Istanbul University, built for the Web Programming (YBSB3001) course.

## Table of Contents
- [Tech Stack](#tech-stack)
- [Application Layers (Week 08)](#application-layers-week-08)
- [External Services / Out Services (Week 08)](#external-services--out-services-week-08)
  - [1. Mailing Service (Mailtrap.io Integration)](#1-mailing-service-mailtrapio-integration)
  - [2. Weather & Geocoding Service (Open-Meteo Public API)](#2-weather--geocoding-service-open-meteo-public-api)
  - [3. Admin Panel Service Testing & API Endpoints](#3-admin-panel-service-testing--api-endpoints)
- [Running the Project](#running-the-project)
- [Authentication & Authorization (Week 07)](#authentication--authorization-week-07)
- [Middlewares & Error Guardians (Week 06)](#middlewares--error-guardians-week-06)
- [Brand Identity & Design System](#brand-identity--design-system)
- [Database Design & The Forgetting Test](#database-design--the-forgetting-test)
- [Project Directory & MVC Architecture](#project-directory--mvc-architecture)

---

## Tech Stack

- **Backend:** Express (Node.js 22)
- **Database:** PostgreSQL 16 (integrated via `pg` connection pool)
- **Authentication & Security:** JSON Web Tokens (JWT), HTTP-only cookies, Bcrypt password hashing
- **External Services (Out Services):**
  - **Mailing:** [Mailtrap.io](https://mailtrap.io) SMTP via `nodemailer` (`MailService` -> `MailtrapProvider`)
  - **Weather & Geocoding:** [Open-Meteo API](https://open-meteo.com) (`WeatherService` -> `OpenMeteoProvider`)
- **Containerization:** Docker & Docker Compose
- **Brand Identity:** [brand.md](brand.md) (Brand Philosophy, Mission, Heritage Palette)
- **Design System:** [DESIGN.md](DESIGN.md) (UI Tokens, refero.design & awesome-design-md guidelines)
- **Data Documentation:** [dld.md](dld.md) (Data Design Documentation & Schema Specs)
- **Middlewares & Guardians:** Logger, Auth/RBAC, 404 Guardian, 5xx Guardian

---

## Application Layers (Week 08)

To keep third-party integrations decoupled from HTTP routing and business logic, the backend follows a strict **Layered Architecture**:

```text
  HTTP Request
       │
       ▼
  ┌──────────────────┐
  │  Routes & Guard  │  src/routes/* & src/middlewares/* (Logger, Auth, RBAC)
  └────────┬─────────┘
           ▼
  ┌──────────────────┐
  │   Controller     │  src/controllers/* (HTTP parsing, validation, response rendering)
  └────────┬─────────┘
           ├──────────────────────────────────────────┐
           ▼                                          ▼
  ┌──────────────────┐                       ┌──────────────────┐
  │     Model        │  src/models/*         │     Service      │  src/services/*
  │  (Persistence)   │  PostgreSQL / Pool    │ (Business Logic) │  MailService, WeatherService
  └──────────────────┘                       └────────┬─────────┘
                                                      ▼
                                             ┌──────────────────┐
                                             │     Provider     │  src/providers/*
                                             │ (Out-Service SDK)│  MailtrapProvider, OpenMeteoProvider
                                             └────────┬─────────┘
                                                      ▼
                                             ┌──────────────────┐
                                             │ External Service │  Mailtrap.io SMTP / Open-Meteo API
                                             └──────────────────┘
```

### Core Pipeline Rule: `Controller -> Service -> Provider`
- **Controller Layer (`src/controllers/`):** Handles HTTP input/output only. Never calls `nodemailer` or external HTTP URLs directly.
- **Service Layer (`src/services/`):** Owns domain logic, email templates, audit logging, and caching (e.g., `MailService.sendWelcomeEmail`, `MailService.sendPasswordResetEmail`, `WeatherService.getCityWeather`). Swapping Mailtrap for SendGrid or SES only requires replacing the provider.
- **Provider Layer (`src/providers/`):** Thin adapter that communicates directly with the external service (`MailtrapProvider` for SMTP transport; `OpenMeteoProvider` for HTTP requests to Open-Meteo).

| Layer | Directory | Responsibility |
| :--- | :--- | :--- |
| **Routes** | `src/routes/` | Maps HTTP verbs & URL paths to middlewares and controllers. |
| **Middlewares** | `src/middlewares/` | Cross-cutting concerns: terminal logging, JWT authentication, RBAC guards, 404/5xx error guardians. |
| **Controllers** | `src/controllers/` | Parses requests, coordinates models & services, returns HTML views or JSON responses. |
| **Services** | `src/services/` | Domain workflows for external integrations: `MailService`, `WeatherService`. |
| **Providers** | `src/providers/` | Low-level external API/SMTP connectors: `MailtrapProvider`, `OpenMeteoProvider`. |
| **Models** | `src/models/` | Database queries, validation rules, password hashing, and reset token management. |
| **Views** | `src/views/` | Server-side EJS templates styled with [DESIGN.md](DESIGN.md) tokens. |

---

## External Services / Out Services (Week 08)

```text
                        ┌─────────────────────────────┐
                    ┌──►│  Out Service #1: Mailtrap   │  (Welcome, Password Reset, Admin Test)
  ┌──────────────┐  │   └─────────────────────────────┘
  │ Alumni Server├──┤
  │  (Express)   │  │   ┌─────────────────────────────┐
  └──────────────┘  └──►│  Out Service #2: Open-Meteo │  (Beyazıt Campus & Job City Weather)
                        └─────────────────────────────┘
```

### 1. Mailing Service (Mailtrap.io Integration)
Outbound transactional emails are routed through **`Controller -> MailService -> MailtrapProvider`**.

- **Setup with [mailtrap.io](https://mailtrap.io):**
  1. Register a free account at **mailtrap.io** and open **Email Testing -> Inboxes -> SMTP Settings** (select *Nodemailer*).
  2. Copy `.env.example` to `.env` and fill in your sandbox SMTP credentials:
     ```env
     MAILTRAP_HOST=sandbox.smtp.mailtrap.io
     MAILTRAP_PORT=2525
     MAILTRAP_USER=your_mailtrap_user
     MAILTRAP_PASS=your_mailtrap_pass
     MAIL_FROM="IU MIS Alumni Network <no-reply@alumni.istanbul.edu.tr>"
     ```
  3. *Automatic Safe Fallback:* If `MAILTRAP_USER` / `MAILTRAP_PASS` are not set yet, `MailtrapProvider` runs in `local-sandbox` mode (using Nodemailer's JSON transport) and logs every email to `logs/mail.logs` so the app and test suites run without crashing.
- **Where Mail Sending is Applied:**
  1. **Register (`POST /register` & `POST /api/auth/register`):** Automatically sends a branded Welcome Email via `MailService.sendWelcomeEmail(user)`.
  2. **Reset Password (`POST /forgot-password` & `POST /api/auth/forgot-password`):** Generates a 1-hour cryptographic reset token, saves it to the `users` table, and emails a secure reset link (`/reset-password/:token`) via `MailService.sendPasswordResetEmail(user, resetUrl, token)`. Completing the form updates the user's hashed password and invalidates the token.
  3. **Admin Panel Mail Test (`POST /admin/mail-test` & `POST /api/admin/mail-test`):** Allows administrators to test Mailtrap SMTP connectivity directly from the Admin Control Center and inspect the live outbound email audit table.

### 2. Weather & Geocoding Service (Open-Meteo Public API)
As the second integrated external service, the platform integrates the **Open-Meteo Geocoding & Forecast API** (`Controller -> WeatherService -> OpenMeteoProvider`) with 10-minute in-memory caching and graceful offline fallback:
- **Homepage Banner (`GET /`):** Displays live weather for **Istanbul University Beyazıt Campus**.
- **Job Posting Detail (`GET /jobs/:id`):** Enriches each job listing with live temperature, humidity, and wind conditions for the job's office city.
- **Admin Control Center (`GET /admin?city=...`):** Interactive city weather tester showing live API responses.
- **Public REST Endpoints:** `GET /api/services/status` and `GET /api/services/weather?city=Istanbul`.

### 3. Admin Panel Service Testing & API Endpoints

| Method | Endpoint | Protection | Description |
| :--- | :--- | :--- | :--- |
| `POST` | `/admin/mail-test` | `requireAdmin` | Send a Mailtrap test email from Admin Panel |
| `POST` | `/api/admin/mail-test` | `requireAdmin` | Send a Mailtrap test email via JSON API |
| `GET` / `POST` | `/forgot-password` | Public | Request a password reset email |
| `GET` / `POST` | `/reset-password/:token` | Public | Verify token and set a new password |
| `POST` | `/api/auth/forgot-password` | Public | Trigger password reset email via JSON API |
| `POST` | `/api/auth/reset-password` | Public | Complete password reset using `{ token, password }` |
| `GET` | `/api/services/status` | Public | Inspect status of MailService & WeatherService |
| `GET` | `/api/services/weather?city=Istanbul` | Public | Query Open-Meteo weather through layered pipeline |

#### Sample cURL Commands (Week 08):
```bash
# 1. Check all external services & layers status
curl -s http://localhost:3000/api/services/status

# 2. Query second external service (Open-Meteo Weather)
curl -s "http://localhost:3000/api/services/weather?city=Istanbul"

# 3. Trigger Mailtrap Test Email from Admin API (requires Admin JWT)
curl -X POST http://localhost:3000/api/admin/mail-test \
  -H "Authorization: Bearer <ADMIN_TOKEN>" \
  -H "Content-Type: application/json" \
  -d '{"to":"oe.ozzdemir@gmail.com","subject":"Admin Mailtrap Test","message":"Testing Mailtrap integration"}'

# 4. Trigger Password Reset Email
curl -X POST http://localhost:3000/api/auth/forgot-password \
  -H "Content-Type: application/json" \
  -d '{"email":"ayse@example.com"}'

# 5. Complete Password Reset with Token
curl -X POST http://localhost:3000/api/auth/reset-password \
  -H "Content-Type: application/json" \
  -d '{"token":"<RESET_TOKEN>","password":"newpassword123"}'
```

---

## Running the Project

1. Clone the repository and enter the directory.

2. Set up environment variables (and add your Mailtrap SMTP credentials):
   ```bash
   cp .env.example .env
   ```

3. Start the system (App + PostgreSQL):
   ```bash
   docker compose up --build
   ```

4. Database Migrations & Seeding:
   ```bash
   npm run migrate
   npm run seed
   ```

5. Open <http://localhost:3000>. API docs (Swagger UI):
   ```
   http://localhost:3000/api/swagger
   ```
   (`/docs` redirects there; `src/docs/swagger.js` is updated with every new endpoint.)

Without Docker: `npm install && npm start`.

---

## Authentication & Authorization (Week 07)

Week 07 introduced token-based authentication and role-based access control (RBAC) across both web views and REST API endpoints:
- **Bcrypt Hashing:** Passwords are salted and hashed (10 rounds) via `User.hashPassword()`.
- **Stateless JWT Tokens:** Delivered via HTTP-only `token` cookies for web browsers and `Authorization: Bearer <jwt>` headers for REST clients.
- **Auth Middlewares (`src/middlewares/auth.js`):** `authenticate`, `requireAuth`, `requireAdmin`.
- **Admin Control Center (`/admin`):** Manage user roles (`Make Admin` / `Revoke Admin` / `Assign Admin Role to You`), delete users, test Mailtrap email delivery, and test Open-Meteo Weather.
  - Default Admin Account: `oe.ozzdemir@gmail.com` / `admin123`
  - Default Alumnus Account: `ayse@example.com` / `password123`
- **Dynamic Role-Based Navigation (`src/views/partials/header.ejs`):** Adapts navigation links based on guest, `user`, and `admin` roles.
- **User-Specific Pages (`/profile`):** View/edit profile details and manage personal job postings.

---

## Middlewares & Error Guardians (Week 06)

Ordered request pipeline:
`Request -> Logger Middleware -> Cookie & Body Parser -> Auth Middleware -> App Routes -> 404 Guardian -> 5xx Guardian`

- **Logger Middleware (`src/middlewares/logger.js`):** Logs `time method route status duration` to stdout.
- **404 Guardian (`src/middlewares/notFoundGuardian.js`):** Structured JSON 404 for API; auto-redirect `404.ejs` page for web.
- **5xx Guardian (`src/middlewares/serverErrorGuardian.js`):** Logs stack traces to `logs/error.logs` and returns structured 500 responses.

---

## Brand Identity & Design System

- **[brand.md](brand.md):** Istanbul University MIS heritage identity, Crimson & Slate palette, voice & tone.
- **[DESIGN.md](DESIGN.md):** Modern design tokens inspired by **[refero.design](https://refero.design)** and **[VoltAgent/awesome-design-md](https://github.com/VoltAgent/awesome-design-md)**.

---

## Database Design & The Forgetting Test

Full database schemas, password reset columns, relationships, and the Forgetting Test persistence procedure are documented in **[dld.md](dld.md)**.

---

## Project Directory & MVC Architecture

```text
alumni/
├── src/
│   ├── app.js                             # Express app configuration & middleware pipeline
│   ├── server.js                          # Server entry point (port binding)
│   ├── providers/                         # External service adapters (Provider Layer - Week 08)
│   │   ├── MailtrapProvider.js            # Nodemailer + Mailtrap.io SMTP transport
│   │   └── OpenMeteoProvider.js           # Open-Meteo Geocoding & Forecast HTTP client
│   ├── services/                          # Business logic for external services (Service Layer - Week 08)
│   │   ├── MailService.js                 # Welcome, Password Reset, Admin Test emails + logs
│   │   └── WeatherService.js              # Campus & job city weather formatting + caching
│   ├── middlewares/                       # Request pipeline middlewares
│   │   ├── logger.js                      # Request logger (time method route status duration)
│   │   ├── auth.js                        # Authentication (JWT, cookies, RBAC, requireAdmin)
│   │   ├── notFoundGuardian.js            # 404 Guardian with descriptive reasons / redirect
│   │   └── serverErrorGuardian.js         # 5xx Guardian with file logging to logs/error.logs
│   ├── db/                                # Database layer
│   │   ├── pool.js                        # PostgreSQL connection pool (pg)
│   │   ├── migrate.js                     # Schema migration runner (DDL: users, announcements, jobs)
│   │   └── seed.js                        # Factories and initial data seeders
│   ├── controllers/                       # Controller Layer
│   │   ├── AuthController.js              # Web auth (/login, /register, /forgot-password, /reset-password)
│   │   ├── ApiAuthController.js           # JSON API auth (/api/auth/*)
│   │   ├── AdminController.js             # Admin Panel, RBAC & Mailtrap test (/admin, /api/admin/*)
│   │   ├── ApiExternalServiceController.js# External services status & weather API (/api/services/*)
│   │   ├── ProfileController.js           # User-specific profile and personal jobs (/profile)
│   │   ├── UserController.js              # HTML pages under /users
│   │   ├── ApiUserController.js           # JSON API under /api/users
│   │   ├── AnnouncementController.js      # HTML pages under /announcements
│   │   ├── ApiAnnouncementController.js   # JSON API under /api/announcements
│   │   ├── JobPostingController.js        # HTML pages under /jobs (+ live job city weather)
│   │   └── ApiJobPostingController.js     # JSON API under /api/jobs & /api/users/:userId/jobs
│   ├── models/                            # Model Layer
│   │   ├── User.js                        # User model + bcrypt + roles + reset tokens
│   │   ├── Announcement.js                # Announcement model + validation + DB queries
│   │   └── JobPosting.js                  # JobPosting model + length rules + DB queries
│   ├── routes/                            # Route Layer
│   │   ├── auth.js                        # /register, /login, /forgot-password, /reset-password/:token, /logout
│   │   ├── admin.js                       # /admin/* -> AdminController
│   │   ├── profile.js                     # /profile -> ProfileController
│   │   ├── basic.js                       # /, /about, /hello, /hello/:name, /sum/:a/:b, /404
│   │   ├── web.js                         # /users/* -> UserController
│   │   ├── announcements.js               # /announcements/* -> AnnouncementController
│   │   ├── jobs.js                        # /jobs/* -> JobPostingController
│   │   └── api.js                         # /api/* -> All REST API controllers
│   ├── docs/
│   │   └── swagger.js                     # OpenAPI 3.0 document served at /api/swagger
│   └── views/                             # View Layer (EJS)
│       ├── partials/                      # header (dynamic role navigation), footer
│       ├── auth/                          # register, login, forgot-password, reset-password
│       ├── admin/                         # index.ejs (RBAC table, Mailtrap test, Weather tester, mail logs)
│       ├── profile/                       # index.ejs (User profile & personal jobs)
│       ├── users/                         # index, show, edit
│       ├── announcements/                 # index, show, edit
│       ├── jobs/                          # index, show (+ city weather), edit
│       ├── 404.ejs                        # Generic 404 page with auto-redirect
│       └── home (+ campus weather), about, error
├── logs/                                  # Runtime logs directory
│   ├── .gitkeep
│   ├── error.logs                         # 5xx Guardian error log destination
│   └── mail.logs                          # Outbound email delivery audit log
├── postman/                               # Postman collection
├── brand.md                               # Brand Identity Guidelines & Voice
├── DESIGN.md                              # Design System Specification
├── dld.md                                 # Data Design Documentation & Rules
├── .env.example                           # Environment variable definitions (DB, JWT, Mailtrap)
├── Dockerfile
├── docker-compose.yml
├── package.json
└── README.md
```

## Status

Work in progress — built incrementally week by week.
