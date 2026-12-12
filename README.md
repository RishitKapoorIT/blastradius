# BlastRadius

**Live Demo:** https://blastradius-self.vercel.app

**BlastRadius** is a MERN-stack service dependency registry, blast-radius analyzer, and deployment approval-gate tracker built for engineering and DevOps teams.

Before deploying a change to a service, teams can see every direct and indirect downstream dependent that could be affected, compute a deterministic risk score, and enforce separation-of-duties approval gates for medium- and high-risk releases.

---

## Features & Functionality

- **Public Welcome Page & Interactive Local Demo (`/`)**
  - Unauthenticated visitors land on an interactive Welcome page explaining why BlastRadius goes beyond single-repo GitHub PRs, with a `localStorage`-backed demo sandbox to test dependency graphs and risk scoring before signing in.
- **Overview Dashboard & Role-Based UX (`developer` / `approver`)**
  - Role-aware `/` Overview front page with workspace stats, 3-step workflow guide, and recent deployments.
  - **Developer**: creates/edits/deletes services, inspects blast radius, requests deployments (directly while creating a service or from Service Detail), completes peer reviews for other developers, and triggers deploy/rollback on their own releases.
  - **Approver**: read-only service catalog and blast-radius inspection, approves/rejects pending releases, and can trigger deploy/rollback.
- **Deployment Requests, Peer Pre-Check, Timestamps & Exports**
  - Supports two routing modes: **Direct to Approver** (`pending`, or auto-approved on `low` risk) or **Peer Developer Check First** (`peer_review → pending → approved | rejected → deployed → rolled_back`).
  - Records lifecycle timestamps (`createdAt`, `peerReviewedAt`, `approvedAt`, `deployedAt`, `rolledBackAt`).
  - **Role-Scoped CSV & PDF Export**: Developers export their own deployments; Approvers export all team deployments.
  - **Light / Dark Theme & Responsive UI**: Persistent Light/Dark mode toggle and mobile-responsive layout (`<= 768px`).
- **Authentication & Role-Based Access**
  - JWT-based authentication (`/api/auth/register`, `/api/auth/login`, `/api/auth/me`).
  - Public registration is locked to the `developer` role; `approver` accounts are seeded or provisioned separately.
- **Service Registry & Dependency Graph**
  - Create, list, filter (`?search=`, `?tier=`), edit, and delete services with `critical` (weight 5), `standard` (weight 2), and `low` (weight 1) tiers.
  - **Cycle Detection (`409`)**: Prevents self-dependencies and indirect cycles (e.g., `A → B → C → A`) when updating `dependsOn`.
  - **Delete Guard (`409`)**: Blocks deleting a service if other services depend on it or if it has deployment history.
- **Reverse-BFS Impact & Risk Scoring**
  - `GET /api/services/:id/impact` traverses the reverse dependency graph using BFS to separate **direct** (1-hop) and **indirect** (2+ hops) dependents.
  - Risk score = target tier weight + sum of affected dependents' tier weights (`< 5` = `low`, `5–9` = `medium`, `>= 10` = `high`).
- **Deployment Requests, Timestamps & Approval State Machine**
  - `POST /api/deployments` captures an immutable impact snapshot at request time. `low`-risk deployments are **auto-approved**; `medium` and `high`-risk deployments start as `pending`.
  - Records lifecycle timestamps (`createdAt`, `approvedAt`, `deployedAt`, `rolledBackAt`) and displays them in the Deployments and Overview tables.
  - Enforces valid state transitions (`pending → approved | rejected`, `approved → deployed`, `deployed → rolled_back`) with `409` on invalid jumps.
  - **Separation of Duties (`403`)**: Only `approver` users can approve/reject, and requesters cannot approve or reject their own deployment.

---

## Technologies Used

- **Frontend**: React 19, React Router 7, Vite 6
- **Backend**: Node.js (ESM), Express 5, Zod 4, JSON Web Tokens (`jsonwebtoken`), `bcryptjs`
- **Database**: MongoDB Atlas with Mongoose 9
- **Testing**: Jest 30, Supertest 7, `mongodb-memory-server` 12

---

## Application Architecture

```text
blastradius/
├── client/                      # React + Vite frontend
│   └── src/
│       ├── api/client.js        # Centralized fetch wrapper + token & error handling
│       ├── context/AuthContext.jsx
│       ├── components/          # Layout, RiskBadge, ServiceForm
│       └── pages/               # LoginPage, OverviewPage, ServicesPage, ServiceDetailPage, DeploymentsPage
└── server/                      # Express + Mongoose API
    ├── scripts/seed.js          # Demo users, service graph, and sample deployments
    ├── tests/                   # Jest + Supertest + mongodb-memory-server integration tests
    └── src/
        ├── app.js               # Express app factory (importable by tests)
        ├── server.js            # DB connection + HTTP listener
        ├── config/              # env.js, db.js
        ├── models/              # User, Service, Deployment
        ├── services/            # risk.js, impact.js (reverse BFS + cycle detection)
        ├── validators/          # Zod request schemas
        ├── middleware/          # auth.js, validate.js, errorHandler.js
        ├── controllers/         # authController, serviceController, deploymentController
        └── routes/              # /api/auth, /api/services, /api/deployments
```

### Deployment State Machine

```mermaid
flowchart LR
  pending -->|"approver (not requester)"| approved
  pending -->|"approver (not requester)"| rejected
  approved --> deployed
  deployed --> rolled_back
```

---

## Setup & Installation

### Prerequisites
- Node.js 20+
- A MongoDB Atlas cluster (or local MongoDB instance)

### 1. Backend Setup (`server/`)

```powershell
cd server
npm install
Copy-Item .env.example .env
```

Edit `server/.env` and set:
- `MONGODB_URI` — your MongoDB connection string
- `JWT_SECRET` — a long random secret (e.g. `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`)
- `PORT=5000`
- `CLIENT_ORIGIN=http://localhost:5173`

### 2. Seed Demo Data (Optional)

```powershell
cd server
npm run seed
```

Demo accounts created by `seed.js`:
- **Developer**: `dev@blastradius.dev` / `password123`
- **Approver**: `approver@blastradius.dev` / `password123`

### 3. Frontend Setup (`client/`)

```powershell
cd client
npm install
```

---

## Running the Application

Start the backend and frontend in two terminals:

```powershell
# Terminal 1 — API (http://localhost:5000)
cd server
npm run dev

# Terminal 2 — React UI (http://localhost:5173)
cd client
npm run dev
```

Vite proxies `/api/*` requests to `http://localhost:5000`.

### Running Tests

Tests run completely isolated against `mongodb-memory-server` (no Atlas connection required):

```powershell
cd server
npm test
```

---

## API Endpoints

| Method | Endpoint | Auth | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/health` | Public | Health check |
| `POST` | `/api/auth/register` | Public | Register a `developer` account |
| `POST` | `/api/auth/login` | Public | Authenticate and receive JWT |
| `GET` | `/api/auth/me` | Bearer | Get current user profile |
| `GET` | `/api/services` | Bearer | List services (`?search=`, `?tier=`) |
| `POST` | `/api/services` | Bearer | Create a service |
| `GET` | `/api/services/:id` | Bearer | Get service details |
| `PATCH` | `/api/services/:id` | Bearer | Update service (with cycle check) |
| `DELETE` | `/api/services/:id` | Bearer | Delete service (blocked if dependents/deployments exist) |
| `GET` | `/api/services/:id/impact` | Bearer | Compute reverse-BFS blast radius & risk score |
| `GET` | `/api/deployments` | Bearer | List deployments (`?status=`, `?service=`) |
| `POST` | `/api/deployments` | Bearer | Request deployment (snapshots impact; auto-approves `low`) |
| `PATCH` | `/api/deployments/:id/status` | Bearer | Transition status (`approver` required for approve/reject) |

---

## Screenshots / Demo

- **Live Application:** https://blastradius-self.vercel.app
- **Demo Accounts** (password: `password123`):
  - Developer: `dev@blastradius.dev`
  - Approver: `approver@blastradius.dev`
  - *Public demo. Data may be reset. Please use a throwaway password.*

### Welcome Page & Interactive Local Demo
![Welcome Page and Local Demo](docs/screenshots/01-welcome-demo.jpg)

### Developer Workflow
| Overview | Services Catalog |
| :---: | :---: |
| ![Developer Overview](docs/screenshots/02-developer-overview.png) | ![Developer Services](docs/screenshots/03-developer-services.png) |

| Service Impact & Deployment Request | Developer Deployments & My CSV/PDF Export |
| :---: | :---: |
| ![Service Impact](docs/screenshots/04-service-impact.png) | ![Developer Deployments](docs/screenshots/05-developer-deployments.png) |

### Approver Workflow
| Approver Overview | Read-Only Services Catalog |
| :---: | :---: |
| ![Approver Overview](docs/screenshots/06-approver-overview.png) | ![Approver Services](docs/screenshots/07-approver-services.png) |

### Approver Deployments & Full Audit Export
![Approver Deployments](docs/screenshots/08-approver-deployments.png)

### Code0 Workspace Views (Module Graph & Git Tree)
| Code0 Module Dependency Graph | Code0 Git Tree |
| :---: | :---: |
| ![Code0 Module Graph](docs/screenshots/09-code0-graph.png) | ![Code0 Git Tree](docs/screenshots/10-code0-git-tree.png) |

---

## AI Development Experience (Code0)

During development, the **Code0 VS Code Extension (`frigga.code0`)** was used across **5 targeted tasks** (including its specialized **Test Writer** and **Security Reviewer** agents):

1. **Auth Edge-Case Review (`server/src/controllers/authController.js`, `server/src/middleware/auth.js`)**
   - *How Code0 helped*: Highlighted strict case-sensitive `Bearer ` prefix matching, generic `jwt.verify` error messages, and `requireRole()` edge cases.
   - *Independently verified*: Cross-checked Code0's claim about missing email/password validation against `server/src/routes/auth.js` and confirmed Zod validation was already wired there; also confirmed locking `/register` to `developer` is an intentional security control rather than a bug.
   - *Outcome*: Updated `middleware/auth.js` to accept case-insensitive `Bearer` headers and distinguish `TokenExpiredError` from malformed tokens.

2. **Cycle-Detection & Delete-Guard Integration Tests (`server/tests/services.cycle.test.js`)**
   - *How Code0 helped*: Generated 4 Jest + Supertest integration tests covering self-dependency (`409`), indirect cycles (`A → B → C → A`, `409`), delete conflict when dependents exist (`409`), and successful deletion after removing dependents (`200`).
   - *Independently verified*: Reviewed the test payloads against `validators/services.js` (`owner` and `tier` required) and ran `npm test` to confirm all 7 service/impact/cycle tests passed.
   - *Outcome*: Added full cycle-check and delete-guard test coverage in `server/tests/services.cycle.test.js`.

3. **Reusable `ServiceForm` Component Extraction (`client/src/components/ServiceForm.jsx`, `client/src/pages/ServicesPage.jsx`)**
   - *How Code0 helped*: Extracted the inline create form from `ServicesPage.jsx` into a reusable `ServiceForm` supporting both Create and Edit modes, pre-filling populated `dependsOn` IDs, and preventing self-selection in the dependency list.
   - *Independently verified*: Inspected `ServiceForm.jsx` state reset/pre-fill logic and ran `npm run build` in `client/` to verify the Vite production bundle compiled cleanly.
   - *Outcome*: Clean, reusable Create/Edit service form wired into `ServicesPage.jsx`.

4. **Peer-Review Workflow Tests — Code0 `Test Writer` (`server/tests/deployments.test.js`)**
   - *How Code0 helped*: Added integration test coverage for `reviewMode: 'peer_first'`, verifying `peer_review` initial status, `403` blocks on self-peer-review and approver-peer-review, and forwarding `peer_review → pending → approved` by a second developer and approver.
   - *Independently verified*: Ran Jest against `deployments.test.js` and confirmed all 4 deployment tests passed.
   - *Outcome*: Verified two-stage peer-review + approver gate enforcement.

5. **Deployment & Export Security Audit — Code0 `Security Reviewer` (`server/src/controllers/deploymentController.js`, `client/src/utils/exportDeployments.js`)**
   - *How Code0 helped*: Audited authorization, state-machine transitions, CSV formula injection, and PDF HTML escaping. Confirmed `csvSafeCell` and `escapeHtml` were safe, and flagged two real server-side improvements: missing ownership/role guard on `deployed` transitions and unnecessary `email` exposure in populated user fields.
   - *Independently verified*: Kept `GET /api/deployments` readable by developers so peer reviewers can see `peer_review` requests, while applying the requester-or-approver guard on `deployed`/`rolled_back` and removing `email` from `populateDeployment`.
   - *Outcome*: Tightened `deploymentController.js` authorization and minimized PII in API responses.

---

## Known Limitations

- **Login Rate Limiting**: Login attempts (`POST /api/auth/login`) are not rate-limited against brute-force retries.
- **Email Enumeration on Registration**: `POST /api/auth/register` returns `409` when an email already exists, which reveals whether an email is registered.
- **Dependency Graph Visualization**: Impact is displayed as structured Direct/Indirect lists and risk badges rather than an interactive node-edge canvas.
- **Role Provisioning**: Public registration only creates `developer` accounts; `approver` accounts are created via `npm run seed` or directly in MongoDB.
- **Pagination**: `GET /api/services` and `GET /api/deployments` return full filtered lists without cursor/page pagination (sufficient for small-to-medium service catalogs).
- **Single-Node In-Memory Graph Check**: Cycle detection loads service IDs and `dependsOn` edges into memory per update, which is fast for typical microservice registries but would need an adjacency query for tens of thousands of services.
