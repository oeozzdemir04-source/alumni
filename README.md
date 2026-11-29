# Alumni Tracking System

A backend system to track Management Information Systems (MIS) graduates of Istanbul University, built for the Web Programming (YBSB3001) course.

## Table of Contents
- [Tech Stack](#tech-stack)
- [Project Decisions](#project-decisions)
- [Running the Project](#running-the-project)
- [Authentication & Authorization (Week 07)](#authentication--authorization-week-07)
  - [Client-Server Authentication Flow](#1-client--server-authentication-flow)
  - [Password Security & JWT Tokens](#2-password-security--jwt-tokens)
  - [Auth Middlewares](#3-auth-middlewares)
  - [Admin Control Center & Role Assignment](#4-admin-control-center--role-assignment)
  - [Dynamic Role-Based Navigation](#5-dynamic-role-based-navigation)
  - [User-Specific Pages](#6-user-specific-pages)
  - [Auth API Endpoints & Testing](#7-auth-api-endpoints--testing)
- [Middlewares & Error Guardians (Week 06)](#middlewares--error-guardians-week-06)
- [Brand Identity & Design System](#brand-identity--design-system)
- [Database Design & The Forgetting Test](#database-design--the-forgetting-test)
- [MVC Architecture](#mvc-architecture)

---

## Tech Stack

- **Backend:** Express (Node.js 22)
- **Database:** PostgreSQL 16 (integrated via `pg` connection pool)
- **Authentication & Security:** JSON Web Tokens (JWT), HTTP-only cookies, Bcrypt password hashing
- **Containerization:** Docker & Docker Compose
- **Brand Identity:** [brand.md](brand.md) (Brand Philosophy, Mission, Heritage Palette)
- **Design System:** [DESIGN.md](DESIGN.md) (UI Tokens, refero.design & awesome-design-md guidelines)
- **Data Documentation:** [dld.md](dld.md) (Data Design Documentation & Schema Specs)
- **Middlewares & Guardians:** Logger, 404 Guardian, 5xx Guardian, Auth Middlewares

---

## Project Decisions

- **Language: JavaScript (Node.js 22) with Express.** Why: unified stack from routes to views, lightweight and readable.
- **Database: PostgreSQL.** Why: relational schema with strong constraints (graduates, announcements, job postings). Data is persisted in the named volume `pgdata`, passing the *Forgetting Test*.
- **Authentication & RBAC:** Dual authentication via secure HTTP-only cookies for web browsers and `Authorization: Bearer <token>` for REST clients, paired with role-based access control (`admin`, `user`).
- **Middlewares (The Processing Line):**
  - **Logger Middleware:** Logs every incoming request to the terminal in the exact format: `time method route status duration` (e.g. `10:20:30 POST /users 201 18ms`).
  - **Auth Middleware (`authenticate`, `requireAuth`, `requireAdmin`):** Decodes JWTs, injects active user context into `req.user` and `res.locals.currentUser`, and enforces route guards.
  - **404 Guardian Middleware:** Catches unmapped routes and returns structured 404 responses with reasons. For web clients, renders a generic 404 page with an automatic countdown redirect.
  - **5xx Guardian Middleware:** Central error-handling middleware that catches server exceptions, writes errors and stack traces into `logs/error.logs`, and returns a safe 500 JSON/HTML response with the reason.
- **Views: EJS** server-side templates with responsive layouts and partials adhering to [DESIGN.md](DESIGN.md).

---

## Running the Project

1. Get the project folder (clone the repository and `cd` into it).

2. Set up environment variables:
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
   (`/docs` redirects there; the document in `src/docs/swagger.js` is updated with every new endpoint)

Without Docker: `npm install && npm start`.

---

## Authentication & Authorization (Week 07)

Week 07 introduces end-to-end token-based authentication and role-based access control (RBAC) across both the web interface and REST API.

### 1. Client $\leftrightarrow$ Server Authentication Flow

```text
   CLIENT (Browser / API Client)                     SERVER (Express + JWT)
          |                                                     |
          | ----- 1. POST /login or /register (credentials) --> |
          |          { email: "...", password: "..." }          |
          |                                                     | (Verifies bcrypt hash /
          |                                                     |  creates user; signs JWT)
          | <---- 2. Set-Cookie: token=<jwt> + Response JSON -- |
          |                                                     |
          |                                                     |
          | ----- 3. Request + Token (Cookie or Bearer) ------> |
          |                                                     | (Auth Middleware extracts token,
          |                                                     |  verifies JWT, loads user & role)
          | <---- 4. 200 OK / Render View (Authorized) -------- |
          |          (or 401 / 403 / Redirect if Denied)        |
```

### 2. Password Security & JWT Tokens
- **Bcrypt Hashing:** Passwords are never stored in plaintext. They are salted and hashed (10 rounds) before database storage via `User.hashPassword()` and verified using `bcrypt.compareSync()`.
- **Stateless Tokens:** Signed JWT tokens store the user's `id`, `email`, `name`, and `role` with a 7-day expiration.
- **Dual Transport:**
  - **Web Browsers:** Automatically stored in a secure `token` cookie (`httpOnly: true, sameSite: 'lax'`).
  - **REST API:** Supported both via cookie and `Authorization: Bearer <jwt>` header.

### 3. Auth Middlewares (`src/middlewares/auth.js`)
- **`authenticate`:** Global middleware applied to every request. Checks cookies and `Authorization` headers. If valid, attaches sanitized user to `req.user` and `res.locals.currentUser` for EJS views; otherwise sets them to `null`.
- **`requireAuth`:** Route guard requiring an active session. Redirects web guests to `/login?returnTo=...` and returns `401 Unauthorized` for JSON API requests.
- **`requireAdmin`:** Role guard requiring `req.user.role === 'admin'`. Renders a styled 403 Forbidden page for web users and returns `403 Forbidden` JSON for API requests.

### 4. Admin Control Center & Role Assignment
The Admin Panel is accessible at `/admin` (protected by `requireAdmin`):
- **Metrics Dashboard:** Real-time counts of Total Users, System Administrators, Announcements, and Job Postings.
- **User Role Management:** Full tabular directory of registered graduates with quick toggle buttons:
  - **Make Admin:** Promotes a standard alumnus to `admin` (`POST /admin/users/:id/role`).
  - **Revoke Admin:** Demotes an administrator to standard `user`.
  - **Delete Account:** Permanently removes a user record (`POST /admin/users/:id/delete`).
- **"Assign Admin Role to You" Action:** Dedicated quick action button (`POST /admin/claim-admin`) that immediately promotes the active session to `admin` and refreshes the JWT token.
- **Pre-configured Admin Account:**
  - **Email:** `oe.ozzdemir@gmail.com`
  - **Password:** `admin123`

### 5. Dynamic Role-Based Navigation
The top navigation bar (`src/views/partials/header.ejs`) dynamically updates based on the authenticated user's role:
- **Guests (Unauthenticated):** See public links plus `Sign In` and `Join Alumni` (Register) action pills.
- **Alumni Members (`role: 'user'`):** See public links, `Jobs`, `Announcements`, `My Profile`, user initial avatar, and a `Logout` button.
- **Administrators (`role: 'admin'`):** See all alumni links plus a highlighted **★ Admin Panel** badge and an `Admin` status indicator next to their name.

### 6. User-Specific Pages
- **Profile Center (`/profile`):** Protected by `requireAuth`.
  - Displays graduate details (Name, Email, Department, Class Year, Role Badge).
  - Form to update personal details and change account password.
  - **My Job Postings:** Lists career opportunities posted by the logged-in graduate with quick Edit and Delete controls.

### 7. Auth API Endpoints & Testing

| Method | Endpoint | Protection | Description |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/auth/register` | Public | Register new graduate account, returns JWT and user |
| `POST` | `/api/auth/login` | Public | Authenticate with email/password, returns JWT |
| `GET` | `/api/auth/me` | `requireAuth` | Fetch authenticated user profile |
| `POST` | `/api/auth/logout` | Public | Clears authentication cookie |
| `GET` | `/api/admin/users` | `requireAdmin` | List all registered users and roles |
| `PATCH` | `/api/admin/users/:id/role` | `requireAdmin` | Update user role (`{ "role": "admin" }`) |
| `DELETE` | `/api/admin/users/:id` | `requireAdmin` | Delete user account |

#### Sample cURL Commands:
```bash
# 1. Register an account
curl -X POST http://localhost:3000/api/auth/register \
  -H "Content-Type: application/json" \
  -d '{"name":"Berk Yılmaz","email":"berk@istanbul.edu.tr","password":"securepassword","graduation_year":2024,"department":"MIS"}'

# 2. Login as Administrator
curl -X POST http://localhost:3000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"oe.ozzdemir@gmail.com","password":"admin123"}'

# 3. Access current profile with Bearer Token
curl -X GET http://localhost:3000/api/auth/me \
  -H "Authorization: Bearer <TOKEN>"

# 4. Promote user to Admin
curl -X PATCH http://localhost:3000/api/admin/users/2/role \
  -H "Authorization: Bearer <ADMIN_TOKEN>" \
  -H "Content-Type: application/json" \
  -d '{"role":"admin"}'
```

---

## Middlewares & Error Guardians (Week 06)

The application follows an ordered request pipeline:
`Request -> Logger Middleware -> Cookie & Body Parser -> Auth Middleware -> App Routes -> 404 Guardian -> 5xx Guardian`

### 1. Logger Middleware (`src/middlewares/logger.js`)
Prints every completed request to stdout:
```text
10:20:30 POST /users 201 18ms
10:20:35 GET /api/users 200 4ms
10:20:40 POST /api/jobs 400 6ms
```

### 2. 404 Guardian Middleware (`src/middlewares/notFoundGuardian.js`)
- **API requests:** Returns JSON with status, path, timestamp, and a human-readable reason.
- **Web requests:** Renders `src/views/404.ejs` with a 5-second automatic countdown redirect to `/users`.

### 3. 5xx Guardian Middleware (`src/middlewares/serverErrorGuardian.js`)
- Catches errors passed via `next(err)`.
- Appends full stack traces with timestamps to `logs/error.logs`.
- Returns a structured 500 response with reason to prevent leaking internals while keeping errors debuggable.
- Test endpoint: `GET /api/test-error`.

---

## Brand Identity & Design System

The visual language, brand values, and UI components are documented in dedicated specification files:

- **[brand.md](brand.md):** Defines Istanbul University MIS heritage identity, Crimson & Slate color palette, voice & tone, and academic-industry mission.
- **[DESIGN.md](DESIGN.md):** Implements modern design tokens inspired by **[refero.design](https://refero.design)** and curated repositories from **[VoltAgent/awesome-design-md](https://github.com/VoltAgent/awesome-design-md)** (colors, elevation shadows, typography scales, buttons, forms, and cards).

---

## Database Design & The Forgetting Test

Full database schemas, tables, relationships, and migration details are documented in **[dld.md](dld.md)**.

### Job Posting Rules:
- `title`: Required, max 120 characters.
- `company`: Required.
- `city`, `description`: Optional.
- `user_id`: Optional foreign key to `users(id)`.

### The Forgetting Test
Data persistence is tested across container restarts:
1. Create a record via `POST /api/auth/register`.
2. Run `docker compose down`.
3. Run `docker compose up -d`.
4. Verify authentication succeeds via `POST /api/auth/login`.

---

## MVC Architecture

```text
alumni/
├── src/
│   ├── app.js                          # Express app configuration & middleware pipeline
│   ├── server.js                       # Server entry point (port binding)
│   ├── middlewares/                    # Request pipeline middlewares
│   │   ├── logger.js                   # Request logger (time method route status duration)
│   │   ├── auth.js                     # Authentication (JWT, cookies, RBAC, requireAdmin)
│   │   ├── notFoundGuardian.js          # 404 Guardian with descriptive reasons / redirect
│   │   └── serverErrorGuardian.js       # 5xx Guardian with file logging to logs/error.logs
│   ├── db/                             # Database layer
│   │   ├── pool.js                     # PostgreSQL connection pool (pg)
│   │   ├── migrate.js                  # Schema migration runner (DDL: users, announcements, jobs)
│   │   └── seed.js                     # Factories and initial data seeders (admin & demo users)
│   ├── controllers/
│   │   ├── AuthController.js           # Web authentication (/login, /register, /logout)
│   │   ├── ApiAuthController.js        # JSON API authentication (/api/auth/*)
│   │   ├── AdminController.js          # Admin Control Center & role manipulation (/admin, /api/admin/*)
│   │   ├── ProfileController.js        # User-specific profile and personal jobs (/profile)
│   │   ├── UserController.js           # HTML pages under /users
│   │   ├── ApiUserController.js        # JSON API under /api/users
│   │   ├── AnnouncementController.js   # HTML pages under /announcements
│   │   ├── ApiAnnouncementController.js# JSON API under /api/announcements
│   │   ├── JobPostingController.js     # HTML pages under /jobs
│   │   └── ApiJobPostingController.js  # JSON API under /api/jobs & /api/users/:userId/jobs
│   ├── models/
│   │   ├── User.js                     # User model + bcrypt hashing + roles + DB queries
│   │   ├── Announcement.js             # Announcement model + validation + DB queries
│   │   └── JobPosting.js               # JobPosting model + length rules + DB queries
│   ├── routes/
│   │   ├── auth.js                     # /register, /login, /logout
│   │   ├── admin.js                    # /admin/* -> AdminController
│   │   ├── profile.js                  # /profile -> ProfileController
│   │   ├── basic.js                    # /, /about, /hello, /hello/:name, /sum/:a/:b, /404
│   │   ├── web.js                      # /users/* -> UserController
│   │   ├── announcements.js            # /announcements/* -> AnnouncementController
│   │   ├── jobs.js                     # /jobs/* -> JobPostingController
│   │   └── api.js                      # /api/* -> All REST API controllers
│   ├── docs/
│   │   └── swagger.js                  # OpenAPI 3.0 document served at /api/swagger
│   └── views/                          # View layer (EJS)
│       ├── partials/                   # header (dynamic role navigation), footer
│       ├── auth/                       # register.ejs, login.ejs
│       ├── admin/                      # index.ejs (Admin control center & role table)
│       ├── profile/                    # index.ejs (User profile & user's jobs)
│       ├── users/                      # index, show, edit
│       ├── announcements/              # index, show, edit
│       ├── jobs/                       # index, show, edit
│       ├── 404.ejs                     # Generic 404 page with auto-redirect
│       └── home, about, error
├── logs/                               # Error logs directory
│   ├── .gitkeep
│   └── error.logs                      # Runtime error log destination
├── postman/                            # Postman collection
├── brand.md                            # Brand Identity Guidelines & Voice
├── DESIGN.md                           # Design System Specification (refero.design inspired)
├── dld.md                              # Data Design Documentation & Rules
├── .env.example                        # Environment variable definitions
├── Dockerfile
├── docker-compose.yml
├── package.json
└── README.md
```

| Layer | Location | Responsibility |
| --- | --- | --- |
| **Middlewares** | `src/middlewares/` (`logger`, `auth`, `notFoundGuardian`, `serverErrorGuardian`) | Cross-cutting concerns: terminal logging, JWT authentication, RBAC authorization, 404 error interceptor, and 5xx exception catchers with file logging. |
| **Model** | `src/models/` (`User`, `Announcement`, `JobPosting`) | Relational persistence with PostgreSQL connection pool (`src/db/pool.js`), Bcrypt password hashing, DLD validation rules, and CRUD queries. |
| **View** | `src/views/` (`home`, `about`, `auth/*`, `admin/*`, `profile/*`, `users/*`, `announcements/*`, `jobs/*`, `404`) | User-facing HTML templates rendered with EJS, including dynamic role navigation and admin controls. |
| **Controller** | `src/controllers/` | Handles HTTP requests, enforces validation errors, verifies passwords, manages JWT tokens, queries models, and serves responses. |

## Status

Work in progress — built incrementally week by week.
