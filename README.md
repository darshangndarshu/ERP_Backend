# School ERP Backend (Express.js + Prisma + PostgreSQL)

Industry-standard REST API backend built in pure **JavaScript (CommonJS)** for the **Akkhor School Management ERP** frontend (`school-erp-frontend`).

## Tech Stack
- **Runtime:** Node.js (v20+ / v22 LTS)
- **Framework:** Express.js
- **ORM:** Prisma ORM v6
- **Database:** PostgreSQL
- **Auth & Security:** JWT (Access + Rotating HTTP-Only Refresh Tokens), bcrypt (12 rounds), Helmet, CORS, Rate Limiting, Zod Validation, Audit Trail
- **Logging:** Winston + Morgan

## Folder Architecture
```text
school-erp-backend/
├── prisma/
│   ├── schema.prisma          # Normalized PostgreSQL schema
│   └── seed.js                # Idempotent seed matching frontend data
├── src/
│   ├── config/                # env validation, Prisma singleton, Winston logger
│   ├── constants/             # Role & status enums
│   ├── middlewares/           # auth, RBAC authorize, Zod validate, error, rate limit
│   ├── utils/                 # ApiError, ApiResponse, asyncHandler, jwt, password, pagination, grading
│   ├── modules/               # Feature-sliced clean modules (validation -> service -> controller -> routes)
│   │   ├── auth/
│   │   ├── dashboard/
│   │   ├── academics/
│   │   ├── students/
│   │   ├── teachers/
│   │   ├── attendance/
│   │   ├── exams/
│   │   ├── fees/
│   │   ├── timetable/
│   │   ├── notices/
│   │   └── audit/
│   ├── routes/index.js        # Versioned API router (/api/v1) + health check
│   ├── app.js                 # Express app configuration
│   └── server.js              # HTTP server bootstrap & graceful shutdown
├── .env.example
└── jsconfig.json
```

## Quick Start in VS Code

1. **Create `.env` from template**
   ```powershell
   Copy-Item .env.example .env
   ```
   Update `DATABASE_URL` in `.env` with your local PostgreSQL credentials.

2. **Install dependencies**
   ```powershell
   npm install
   ```

3. **Create database tables & seed demo data**
   Make sure PostgreSQL has a database named `school_erp` (or let Prisma create it during migrate), then run:
   ```powershell
   npx prisma generate
   npx prisma migrate dev --name init
   npm run prisma:seed
   ```

4. **Start the development server**
   ```powershell
   npm run dev
   ```
   Server runs at `http://localhost:5000/api/v1` (Health check: `GET /api/v1/health`).

5. **Inspect Database with Prisma Studio** (optional)
   ```powershell
   npm run prisma:studio
   ```

## Seeded Demo Accounts
| Role | Email | Login ID | Password |
| :--- | :--- | :--- | :--- |
| **Admin** | `admin@akkhor.edu.in` | `ADM001` | `Admin@123` |
| **Teacher** | `jennyfar.lopez@akkhor.edu.in` | `TCH01` | `Teacher@123` |
| **Parent** | `kazifahim93@gmail.com` | `PAR901` | `Parent@123` |
| **Student** | `richi.hassan@akkhor.edu.in` | `1250` | `Student@123` |

## API Endpoints Overview (`/api/v1`)
- **Health:** `GET /health`
- **Auth:** `POST /auth/login`, `POST /auth/refresh`, `POST /auth/logout`, `GET /auth/me`, `POST /auth/change-password`, `POST /auth/register` (Admin)
- **Dashboard:** `GET /dashboard/admin`, `GET /dashboard/teacher`, `GET /dashboard/parent`
- **Academics:** `GET|POST /academics/classes`, `POST /academics/sections`, `PATCH /academics/sections/:id`, `GET|POST /academics/subjects`, `PATCH|DELETE /academics/subjects/:id`
- **Students:** `GET|POST /students`, `GET /students/my-children`, `POST /students/promote`, `GET|PATCH|DELETE /students/:id`
- **Teachers:** `GET|POST /teachers`, `GET|PATCH|DELETE /teachers/:id`
- **Attendance:** `GET /attendance`, `POST /attendance/bulk`, `GET /attendance/alerts`, `GET /attendance/student/:studentId`
- **Exams:** `GET|POST /exams`, `PATCH /exams/:id`, `PATCH /exams/:id/publish`, `GET|POST /exams/:id/marks`, `GET /exams/:examId/report-card/:studentId`
- **Fees:** `GET /fees/summary`, `GET|POST /fees`, `GET /fees/:id`, `POST /fees/:id/pay`, `GET /fees/receipts/:receiptNumber`, `GET|POST /fees/expenses`
- **Timetable:** `GET /timetable`, `GET /timetable/teacher/:teacherId`, `POST /timetable`, `PATCH|DELETE /timetable/:id`
- **Notices:** `GET|POST /notices`, `GET|PATCH|DELETE /notices/:id`
- **Audit Logs:** `GET /audit-logs` (Admin)

## Standard JSON Response Envelope
Success:
```json
{
  "success": true,
  "message": "Students fetched successfully",
  "data": [],
  "meta": { "total": 8, "page": 1, "limit": 20, "totalPages": 1 }
}
```
Error:
```json
{
  "success": false,
  "code": "VALIDATION_ERROR",
  "message": "Request validation failed",
  "errors": [{ "location": "body", "field": "email", "message": "Invalid email" }]
}
```
