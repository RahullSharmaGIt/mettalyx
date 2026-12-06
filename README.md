# METTALYX

**On-Demand Industrial Manufacturing & RFQ Marketplace**

METTALYX connects **OEMs / Traders** who need custom precision parts manufactured with **Verified Vendors / Workshops**, overseen by **Admins / Coordinators** who verify suppliers, approve RFQs, enforce price/lead-time guardrails, and manage job fulfillment.

---

## Table of Contents

- [Core Value Proposition](#core-value-proposition)
- [System Architecture](#system-architecture)
- [End-to-End Job Lifecycle](#end-to-end-job-lifecycle)
- [Real-Time Notification Flow (Socket.IO + PostgreSQL)](#real-time-notification-flow-socketio--postgresql)
- [Role-Based Capabilities](#role-based-capabilities)
- [Tech Stack](#tech-stack)
- [Database Schema Overview](#database-schema-overview)
- [Project Structure](#project-structure)
- [Local Development Setup](#local-development-setup)
- [Production Deployment (Vercel + Socket Server)](#production-deployment-vercel--socket-server)

---

## Core Value Proposition

| Pillar | How METTALYX Solves It |
| :--- | :--- |
| **Verified Supply Base** | Multi-step vendor onboarding with certifications, capabilities, tolerances, and Admin verification before marketplace access. |
| **Admin-Gated RFQs** | OEM jobs enter `PENDING_REVIEW`, are vetted by Admins (who set target prices and minimum price floors), and only then open to eligible vendors. |
| **Capability Matching** | Jobs are matched to verified, onboarded vendors based on their registered `VendorCapability` profiles. |
| **Real-Time + Durable Alerts** | Online vendors receive instant Socket.IO modal alerts (`job:new`), while offline vendors catch up via `VendorNotification` records in PostgreSQL. |
| **Secure CAD / File Handling** | Presigned AWS S3 uploads and authenticated download routes with `FileAccessLog` audit trails—S3 object keys are never leaked to clients. |

---

## System Architecture

Because Vercel hosts Next.js App Router as stateless serverless functions, persistent WebSocket connections are offloaded to a dedicated standalone **Express + Socket.IO** service (`mettalyx-socket`), while **PostgreSQL** remains the single source of truth.

```mermaid
flowchart LR
    OEM["OEM Browser"] -->|Server Actions / HTTPS| Next["Next.js App Router (Vercel)"]
    Admin["Admin Browser"] -->|Approve / Assign| Next
    Vendor["Vendor Browser"] -->|REST / Server Actions| Next

    Next <-->|Prisma ORM| DB[("PostgreSQL")]
    Next <-->|Presigned URLs| S3[("AWS S3")]

    Next -->|"POST /internal/emit-job (x-internal-secret)"| Socket["mettalyx-socket (Express + Socket.IO)"]
    Socket <-->|"WebSocket / Polling (vendor:<userId> rooms)"| Vendor
```

---

## End-to-End Job Lifecycle

```mermaid
stateDiagram-v2
    [*] --> PENDING_REVIEW: OEM posts job (postJob)
    PENDING_REVIEW --> OPEN: Admin approves & sets price floor (approveJob)
    PENDING_REVIEW --> CANCELLED: Admin rejects (rejectJob)
    OPEN --> ASSIGNED: Admin assigns winning vendor
    ASSIGNED --> IN_PROGRESS: Vendor starts production
    IN_PROGRESS --> QC: Quality check
    QC --> COMPLETED: Inspection passed
    COMPLETED --> PAID: Offline payment confirmed
    PAID --> [*]
```

---

## Real-Time Notification Flow (Socket.IO + PostgreSQL)

METTALYX follows the **`Database = Source of Truth, Socket = Realtime Signal`** pattern—only `{ jobId }` is sent over Socket.IO, never full database payloads.

```mermaid
sequenceDiagram
    autonumber
    participant OEM as OEM Dashboard
    participant Next as Next.js Server
    participant DB as PostgreSQL (Prisma)
    participant Sock as mettalyx-socket
    participant V as Vendor Dashboard

    OEM->>Next: Submit RFQ (postJob)
    Next->>DB: Create Job (status: PENDING_REVIEW)
    Note over Next,V: Vendors are NOT notified yet

    Next->>DB: Admin calls approveJob() -> status: OPEN
    Next->>DB: findEligibleVendorIds(job)
    Next->>DB: Insert VendorNotification rows (isRead: false)
    Next->>Sock: POST /internal/emit-job { jobId, vendorIds }
    Sock-->>V: Emit "job:new" { jobId } to vendor:<userId> rooms

    V->>Next: GET /api/vendor/jobs/[jobId]
    Next->>DB: Fetch OPEN job details (OEM identity hidden)
    Next-->>V: Return job specs
    V->>V: Auto-open NewJobAlertModal + update Bell badge

    Note over Sock,V: If Vendor was offline or reconnects:
    V->>Next: GET /api/vendor/notifications
    Next->>DB: Load missed notifications
    V->>Next: PATCH /api/vendor/notifications (mark read)
```

---

## Role-Based Capabilities

### OEM (`/oem/*`)
* Post new manufacturing RFQs with material, grade, quantity, tolerance, surface finish, deadline, and location (with automatic geocoding).
* Upload CAD/engineering drawings directly to S3 via presigned URLs.
* Track job progress through a live stage stepper and promised delivery timeline at `/oem/jobs/[id]`.

### Vendor (`/vendor/*`)
* Complete structured onboarding (`/vendor/onboarding`) with company details, capabilities, tolerances, and compliance documents.
* Receive real-time RFQ modal popups and navbar bell notifications for approved, capability-matched jobs.
* Browse Open RFQs (`/vendor/jobs`), submit competitive bids constrained by Admin `minPriceFloor` and dynamic lead-time thresholds, and manage won jobs (`/vendor/won-jobs`).

### Admin (`/admin/*`)
* Verify or reject vendor profiles and compliance documents (`/admin/vendors`).
* Review OEM job submissions, set `targetVendorPrice` and `minPriceFloor`, and publish RFQs to eligible vendors (`/admin/oem`).
* Oversee bids, unlock locked bids on request, and assign jobs to winning vendors.

---

## Tech Stack

| Layer | Technology |
| :--- | :--- |
| **Framework** | Next.js 16 (App Router), React 19, TypeScript |
| **Styling & UI** | Tailwind CSS v4, Radix UI, Lucide Icons, Framer Motion |
| **Database & ORM** | PostgreSQL, Prisma ORM v6 |
| **Authentication** | NextAuth.js v5 (Auth.js) with JWT strategy & role-based guards (`ADMIN`, `OEM`, `VENDOR`) |
| **Validation** | Zod + React Hook Form |
| **Real-Time** | Standalone Express + Socket.IO server (`mettalyx-socket`) & `socket.io-client` |
| **File Storage** | AWS S3 (`@aws-sdk/client-s3`, `@aws-sdk/s3-request-presigner`) |

---

## Database Schema Overview

```mermaid
erDiagram
    User ||--o| VendorProfile : has
    User ||--o{ Job : "creates (OEM)"
    User ||--o{ Job : "assigned (Vendor)"
    User ||--o{ Bid : submits
    User ||--o{ VendorNotification : receives

    VendorProfile ||--o| VendorCapability : defines
    VendorProfile ||--o{ VendorCertification : holds
    VendorProfile ||--o{ VendorDocument : uploads

    Job ||--o{ Bid : receives
    Job ||--o{ JobFile : attaches
    Job ||--o{ JobStatusLog : tracks
    Job ||--o{ VendorNotification : triggers
```

---

## Project Structure

```text
MAIN_Metal/
├── mettalyx/                          # Next.js App Router application
│   ├── actions/                       # Server Actions (post-job, vendor-bids, etc.)
│   ├── app/
│   │   ├── admin/                     # Admin verification, OEM approval & job assignment
│   │   ├── api/
│   │   │   ├── admin/                 # Admin REST endpoints
│   │   │   ├── auth/                  # NextAuth handlers
│   │   │   ├── files/                 # Presigned S3 upload/confirm/download routes
│   │   │   └── vendor/                # Vendor profile, jobs/[jobId], notifications APIs
│   │   ├── oem/                       # OEM dashboard, post-job, job progress pages
│   │   └── vendor/                    # Vendor dashboard, onboarding, RFQ marketplace, won-jobs
│   ├── components/
│   │   ├── ui/                        # Reusable UI primitives
│   │   └── vendor/                    # VendorSocketProvider, NewJobAlertModal, Bid modals, Navbar
│   ├── lib/
│   │   ├── prisma.ts                  # Prisma client singleton
│   │   ├── s3.ts                      # S3 presign helpers
│   │   ├── socket.ts                  # Typed Socket.IO client singleton
│   │   ├── socket-emitter.ts          # Server-side HTTP emitter -> mettalyx-socket
│   │   └── vendor-matching.ts         # Capability-based vendor eligibility filter
│   ├── prisma/
│   │   └── schema.prisma              # PostgreSQL schema
│   ├── auth.ts & auth.config.ts       # Auth.js configuration
│   └── schemas/                       # Zod validation schemas
│
└── mettalyx-socket/                   # Standalone Express + Socket.IO server
    ├── server.ts                      # Auth middleware, vendor rooms, /internal/emit-job, /health
    ├── tsconfig.json
    ├── .env.example
    └── package.json
```

---

## Local Development Setup

### Prerequisites
* Node.js 20+
* PostgreSQL database
* AWS S3 bucket (for CAD/document uploads)

### 1. Configure & Run `mettalyx` (Next.js App)

```bash
cd mettalyx
npm install
```

Create `mettalyx/.env`:
```env
DATABASE_URL="postgresql://user:password@localhost:5432/mettalyx"
NEXTAUTH_SECRET="your-nextauth-secret"

# Socket.IO Integration
NEXT_PUBLIC_SOCKET_URL="http://localhost:4000"
SOCKET_SERVER_URL="http://localhost:4000"
SOCKET_INTERNAL_SECRET="dev-internal-secret"

# AWS S3 (if using file uploads)
AWS_REGION="ap-south-1"
AWS_ACCESS_KEY_ID="..."
AWS_SECRET_ACCESS_KEY="..."
AWS_S3_BUCKET="..."
```

Push the Prisma schema and start the dev server:
```bash
npx prisma db push
npm run dev
```
App runs at `http://localhost:3000`.

### 2. Configure & Run `mettalyx-socket` (Realtime Server)

```bash
cd mettalyx-socket
npm install
```

Create `mettalyx-socket/.env` (or use defaults locally):
```env
PORT=4000
CLIENT_URL="http://localhost:3000"
SOCKET_INTERNAL_SECRET="dev-internal-secret"
```

Start the socket server:
```bash
npm run dev
```
Socket server runs at `http://localhost:4000` (health check at `GET /health`).

---

## Production Deployment (Vercel + Socket Server)

1. **Deploy `mettalyx-socket`** to a persistent Node host (**Render**, **Railway**, or **Fly.io**):
   * **Build Command:** `npm run build`
   * **Start Command:** `npm run start`
   * **Environment Variables:**
     * `NODE_ENV=production`
     * `CLIENT_URL=https://your-app.vercel.app` *(comma-separated if multiple)*
     * `SOCKET_INTERNAL_SECRET=<strong-random-secret>`

2. **Deploy `mettalyx`** to **Vercel**:
   * **Environment Variables:**
     * `DATABASE_URL` *(managed PostgreSQL, e.g., Neon / Supabase / RDS)*
     * `NEXTAUTH_SECRET`
     * `NEXT_PUBLIC_SOCKET_URL=https://your-socket-server.onrender.com`
     * `SOCKET_SERVER_URL=https://your-socket-server.onrender.com`
     * `SOCKET_INTERNAL_SECRET=<same-strong-random-secret>`
