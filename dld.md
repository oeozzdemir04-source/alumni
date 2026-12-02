# Data Design Documentation (DLD)

This document describes the database design, schema specifications, migration strategy, validation rules, authentication architecture, password recovery tokens, and data persistence verification for the **Alumni Tracking System**.

Refer to [README.md](README.md) for general project setup, layered architecture (`Controller -> Service -> Provider`), external services, and API endpoint documentation.

---

## 1. Relational Database Management System

- **Database Engine:** PostgreSQL 16
- **Driver:** `pg` (node-postgres) connection pool
- **Configuration:** Managed via `.env` / `DATABASE_URL`

---

## 2. Table Schemas & Validation Rules

### 2.1. `users` Table (Updated with Authentication, RBAC & Password Reset - Weeks 07–08)

Stores registered graduate accounts, administrative credentials, and password recovery tokens for the Istanbul University MIS Alumni register.

| Column | Type | Constraints | Description |
| :--- | :--- | :--- | :--- |
| `id` | `SERIAL` | `PRIMARY KEY` | Auto-incrementing unique identifier |
| `name` | `VARCHAR(255)` | `NOT NULL` | Full name of the graduate |
| `email` | `VARCHAR(255)` | `NOT NULL`, `UNIQUE` | Contact & login email address |
| `password_hash` | `VARCHAR(255)` | `NOT NULL` | Bcrypt hashed account password (10 salt rounds) |
| `role` | `VARCHAR(50)` | `DEFAULT 'user'` | Access control role: `'user'` or `'admin'` |
| `reset_token` | `VARCHAR(255)` | `NULL` | Cryptographic hex token sent via Mailtrap for password recovery |
| `reset_token_expires` | `TIMESTAMPTZ` | `NULL` | Expiration timestamp for password reset token (1 hour TTL) |
| `graduation_year` | `INTEGER` | `NOT NULL` | Year of graduation (e.g. 2024) |
| `department` | `VARCHAR(255)` | `NOT NULL` | Faculty / Department name |
| `created_at` | `TIMESTAMPTZ` | `DEFAULT CURRENT_TIMESTAMP` | Record creation timestamp |

```sql
CREATE TABLE IF NOT EXISTS users (
  id SERIAL PRIMARY KEY,
  name VARCHAR(255) NOT NULL,
  email VARCHAR(255) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  role VARCHAR(50) DEFAULT 'user',
  reset_token VARCHAR(255),
  reset_token_expires TIMESTAMP WITH TIME ZONE,
  graduation_year INTEGER NOT NULL,
  department VARCHAR(255) NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Backward-compatible column additions for existing databases
ALTER TABLE users ADD COLUMN IF NOT EXISTS password_hash VARCHAR(255);
ALTER TABLE users ADD COLUMN IF NOT EXISTS role VARCHAR(50) DEFAULT 'user';
ALTER TABLE users ADD COLUMN IF NOT EXISTS reset_token VARCHAR(255);
ALTER TABLE users ADD COLUMN IF NOT EXISTS reset_token_expires TIMESTAMP WITH TIME ZONE;
```

#### Validation & Security Rules for `User`:
- `name`: **Required**. String, trimmed.
- `email`: **Required**. Valid email format, case-insensitive, must be unique across the system.
- `password`: **Required on registration/creation**. Minimum 6 characters. Automatically hashed using `bcrypt` (10 rounds) before persistence; plaintext password is never stored or returned.
- `role`: Restricted to `'user'` or `'admin'`. Defaults to `'user'`.
- `reset_token` / `reset_token_expires`: Generated via `crypto.randomBytes(24).toString('hex')` with a 1-hour expiry window; cleared (`NULL`) immediately upon successful password reset.
- `graduation_year`: **Required**. Must be a valid integer.
- `department`: **Required**. String, trimmed.

---

### 2.2. `announcements` Table

Stores bulletins, news, and career notices for alumni.

| Column | Type | Constraints | Description |
| :--- | :--- | :--- | :--- |
| `id` | `SERIAL` | `PRIMARY KEY` | Auto-incrementing unique identifier |
| `title` | `VARCHAR(255)` | `NOT NULL` | Subject / title of the announcement |
| `content` | `TEXT` | `NOT NULL` | Full announcement text |
| `author` | `VARCHAR(255)` | `NOT NULL` | Creator / department posting notice |
| `category` | `VARCHAR(100)` | `DEFAULT 'General'` | Category (e.g. Event, Job, General) |
| `created_at` | `TIMESTAMPTZ` | `DEFAULT CURRENT_TIMESTAMP` | Creation timestamp |

```sql
CREATE TABLE IF NOT EXISTS announcements (
  id SERIAL PRIMARY KEY,
  title VARCHAR(255) NOT NULL,
  content TEXT NOT NULL,
  author VARCHAR(255) NOT NULL,
  category VARCHAR(100) DEFAULT 'General',
  created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);
```

---

### 2.3. `job_postings` Table (Week 06)

Stores career and job opportunities posted by or for graduates.

| Column | Type | Constraints | Description |
| :--- | :--- | :--- | :--- |
| `id` | `SERIAL` | `PRIMARY KEY` | Auto-incrementing unique identifier |
| `title` | `VARCHAR(120)` | `NOT NULL` | Job title (Max 120 characters) |
| `company` | `VARCHAR(255)` | `NOT NULL` | Hiring company or organization |
| `city` | `VARCHAR(100)` | `NULL` | Office location or Remote (Optional; enriched with Open-Meteo Weather) |
| `description` | `TEXT` | `NULL` | Detailed job requirements (Optional) |
| `user_id` | `INTEGER` | `FOREIGN KEY (users.id)` | Optional link to posting alumnus |
| `created_at` | `TIMESTAMPTZ` | `DEFAULT CURRENT_TIMESTAMP` | Posting creation timestamp |

```sql
CREATE TABLE IF NOT EXISTS job_postings (
  id SERIAL PRIMARY KEY,
  title VARCHAR(120) NOT NULL,
  company VARCHAR(255) NOT NULL,
  city VARCHAR(100),
  description TEXT,
  user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);
```

---

## 3. Authentication & Authorization Architecture (Weeks 07–08)

The system implements stateless JWT (JSON Web Token) authentication paired with HTTP-only cookies for web browser sessions and `Authorization: Bearer <token>` headers for REST API clients.

### 3.1. Client <-> Server Authentication & Mail Recovery Flow

```
   CLIENT                                                    SERVER                       MAILTRAP.IO
     |                                                         |                               |
     | ----- 1. POST /register (user details) ---------------> |                               |
     |                                                         | -- Welcome Email (SMTP) ----> |
     | <---- 2. Set-Cookie: token=<jwt> + Response ----------- |                               |
     |                                                         |                               |
     | ----- 3. POST /forgot-password { email } -------------> |                               |
     |                                                         | -- Reset Link + Token ------> |
     | <---- 4. Confirmation Message ------------------------- |                               |
     |                                                         |                               |
     | ----- 5. POST /reset-password/:token { password } ----> |                               |
     | <---- 6. Password Updated (Token Invalidated) --------- |                               |
```

### 3.2. Role-Based Access Control (RBAC) Matrix

| Resource / Action | Guest (Unauthenticated) | Alumnus (`user`) | Administrator (`admin`) |
| :--- | :---: | :---: | :---: |
| View Public Overview, About, Jobs, Announcements | Yes | Yes | Yes |
| Register Account (`/register`) + Welcome Email | Yes | Redirect to Profile | Redirect to Admin |
| Forgot & Reset Password (`/forgot-password`, `/reset-password/:token`) | Yes | Yes | Yes |
| Sign In (`/login`) | Yes | Redirect to Profile | Redirect to Admin |
| My Profile (`/profile`) | Redirect to Login | View & Edit Own Profile | View & Edit Own Profile |
| Admin Control Center (`/admin`) | Redirect to Login | 403 Forbidden | Full Access |
| Admin Mailtrap Test (`/admin/mail-test`, `/api/admin/mail-test`) | Denied | 403 Forbidden | Full Access |
| Manipulate User Roles (`/admin/users/:id/role`) | Denied | Denied | Can promote / demote any user |

---

## 4. Migrations & Seeding

### 4.1. Migration Runner
- Location: `src/db/migrate.js`
- Command: `npm run migrate`
- Creates all relational tables (`users`, `announcements`, `job_postings`) and adds authentication and password-reset columns safely (`ADD COLUMN IF NOT EXISTS`).

### 4.2. Factory & Seed
- Location: `src/db/seed.js`
- Command: `npm run seed`
- Seeds initial accounts (`oe.ozzdemir@gmail.com` / `admin123` as `admin`; demo alumni accounts with `password123`), announcements, and job postings.

---

## 5. The Forgetting Test (Persistence Verification)

The **Forgetting Test** verifies that data and user accounts are permanently stored in the PostgreSQL volume rather than lost in ephemeral memory:

1. **Step 1 - Create / Register a Record:**
   ```bash
   curl -X POST http://localhost:3000/api/auth/register \
     -H "Content-Type: application/json" \
     -d '{"name":"Persistence Test","email":"persist@istanbul.edu.tr","password":"securepassword123","graduation_year":2024,"department":"MIS"}'
   ```
2. **Step 2 - Tear Down Containers:**
   ```bash
   docker compose down
   ```
3. **Step 3 - Re-launch System:**
   ```bash
   docker compose up -d
   ```
4. **Step 4 - Verify Persistence:**
   ```bash
   curl -X POST http://localhost:3000/api/auth/login \
     -H "Content-Type: application/json" \
     -d '{"email":"persist@istanbul.edu.tr","password":"securepassword123"}'
   ```
   *Expected Result:* Login succeeds and returns a valid JWT token, confirming database persistence through container teardown.
