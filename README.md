# PropNexa – AI-Powered Real Estate Platform

PropNexa is a full-stack MERN real estate marketplace featuring role-based access control (Buyer, Owner, Admin), Cloudinary property image management, admin property verification, advanced geospatial property search, and **Gemini-powered natural-language property search** with factual match explanations and conversational refinement.

## Project Status

- **Phase 1:** Project Foundation & Setup — Complete
- **Phase 2:** Authentication & Authorization (JWT, Refresh Tokens, RBAC) — Complete
- **Phase 3:** Property Management & Admin Verification — Complete
- **Phase 4:** Buyer/User Module (Dashboard, Favorites, Inquiries, Activity History) — Complete
- **Phase 5:** Advanced Property Search, Filters, Sorting, Geospatial Search & Pagination — Complete
- **Phase 6 (6.1–6.8):** AI-Powered Natural Language Property Search (Gemini Integration, UI, Prompt Engineering, Query Parsing API, Phase 5 Integration, Factual Explanations, Conversational Refinement, Testing & Security) — Complete

## Tech Stack

### Frontend (`Frontend/`)
- React.js, Vite, Tailwind CSS
- React Router DOM, Axios, Lucide React

### Backend (`Backend/`)
- Node.js (`>= 22` required for `@google/genai`), Express.js
- MongoDB Atlas & Mongoose (with `2dsphere` geospatial index)
- Google Gemini API (`@google/genai` Interactions API)
- Cloudinary & Multer
- JWT, Refresh Tokens, `bcryptjs`, `express-validator`, `helmet`, `express-rate-limit`

## Key API Endpoints

- **Health:** `GET /api/health`
- **Auth:** `POST /api/auth/register`, `POST /api/auth/login`, `POST /api/auth/refresh`, `POST /api/auth/logout`, `GET /api/auth/me`
- **Properties:** `GET /api/properties`, `GET /api/properties/:id`, `POST /api/properties`, `PUT /api/properties/:id`, `DELETE /api/properties/:id`
- **Admin Verification:** `GET /api/properties/admin/pending`, `PATCH /api/properties/admin/:id/approve`, `PATCH /api/properties/admin/:id/reject`
- **Favorites:** `GET /api/favorites`, `POST /api/favorites`, `DELETE /api/favorites/:propertyId`
- **Inquiries:** `POST /api/inquiries`, `GET /api/inquiries/my`, `GET /api/inquiries/received`, `PATCH /api/inquiries/:id/status`
- **Activity:** `GET/POST/DELETE /api/activity/recently-viewed`, `GET/POST/DELETE /api/activity/search-history`
- **AI Search:** `POST /api/ai/search`, `POST /api/ai/refine`

See `Backend/docs/` for full API documentation and Phase 6.3–6.8 specifications.

## Environment Variables (Names Only)

### Backend (`Backend/.env` — never commit real values)
- `PORT`
- `MONGODB_URI`
- `CLIENT_URL`
- `JWT_ACCESS_SECRET` (and optional `JWT_ACCESS_EXPIRES_IN`, `JWT_REFRESH_EXPIRES_DAYS`)
- `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`
- `ADMIN_PASSWORD` (for `seedAdmin.js`)
- `GEMINI_API_KEY`
- `GEMINI_MODEL` (verified model: `gemini-3.5-flash-lite`)

### Frontend (`Frontend/.env`)
- `VITE_API_URL` (pointing to your backend API URL — **never** place `GEMINI_API_KEY` in the frontend)

## Local Setup

### Backend

```bash
cd Backend
npm install
npm start
```

### Frontend

```bash
cd Frontend
npm install
npm run dev
```

## Verification Scripts

```bash
# Deterministic mocked AI search contract & security tests (no API quota used)
npm --prefix Backend run test:ai

# Live Gemini API connectivity verification (requires Backend/.env credentials)
npm --prefix Backend run test:gemini

# Frontend lint & production build
npm --prefix Frontend run lint
npm --prefix Frontend run build
```

## Deployment Notes (Vercel + Render)

- **Backend (Render):** Set root directory to `Backend`, start command `npm start`, Node.js `>= 22`, and configure all Backend environment variables (including `CLIENT_URL`, `GEMINI_API_KEY`, `GEMINI_MODEL`) in the Render dashboard.
- **Frontend (Vercel):** Set root directory to `Frontend`, build command `npm run build`, output directory `dist`, and configure `VITE_API_URL` to your Render backend URL.
