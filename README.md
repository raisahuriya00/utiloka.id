# Utiloka — Playful Campus Supply Store

> **Good things go around.**  
> *Borrow it. Rent it. Buy it. Pass it on.*

Utiloka is a campus community marketplace built with Next.js (App Router), TypeScript, Tailwind CSS, and Supabase. Students can borrow, rent, or buy academic, lab, creative, tech, and daily supplies from fellow students around campus.

---

## Tech Stack

- **Framework:** Next.js 16 (App Router, TypeScript)
- **Styling:** Tailwind CSS v4 (Space Grotesk headings, DM Sans body)
- **Icons:** Lucide React
- **Backend / Database / Auth / Storage:** Supabase (PostgreSQL, Auth, Storage, Row Level Security)

---

## Visual Identity

| Token | Hex | Usage |
|---|---|---|
| Electric Blue | `#3049C7` | Primary buttons, active states, links |
| Lime Pop | `#D8F36A` | Highlights, Borrow badges, secondary CTA |
| Warm Cream | `#F7F1E7` | Main background |
| Coral | `#F08062` | Buy badges, notification accents |
| Butter Yellow | `#F2C75C` | Rating stars, subtle accents |
| Ink | `#252A36` | Primary text |

---

## Getting Started

### 1. Install Dependencies

```bash
cd utiloka
npm install
```

### 2. Configure Supabase & Environment Variables

Copy `.env.local.example` to `.env.local` and fill in your Supabase project credentials:

```env
NEXT_PUBLIC_SUPABASE_URL=your-supabase-project-url
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-supabase-anon-key
SUPABASE_SERVICE_ROLE_KEY=your-service-role-key
NEXT_PUBLIC_APP_URL=http://localhost:3000
```

> **Note:** Never expose `SUPABASE_SERVICE_ROLE_KEY` in client-side code.

### 3. Set Up Database & Storage

1. Open your Supabase Dashboard → **SQL Editor**.
2. Run the full schema and RLS policies from [`supabase/schema.sql`](supabase/schema.sql).
3. Go to **Storage** in Supabase Dashboard and create two **public** buckets:
   - `listing-images`
   - `avatars`
4. Add storage policies allowing authenticated users to upload (`INSERT`) and update (`UPDATE`) files in those buckets.

### 4. Run Development Server

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

---

## Implemented Features & Routes

### Public & Marketplace Pages
- `/` — Homepage (Hero, Search, Category Corners, Popular Picks, How It Works, Become a Lister CTA)
- `/shop` — Catalog with search, category, transaction type (`BORROW` / `RENT` / `BUY`), condition filters, and sorting
- `/listings/[id]` — Listing detail with photo gallery, separate Borrow/Rent/Buy offers, owner card, and request CTA
- `/profile/[id]` — Public user profile with active listings and reviews received

### Authentication
- `/login` — Sign in with email & password
- `/register` — Create account (auto-creates profile via database trigger)
- `/forgot-password` — Password reset email flow
- `/auth/callback` — Supabase auth callback route

### Authenticated User Flows
- `/profile` — Edit display name, bio, campus, general location, and avatar upload
- `/listings/new` — Create listing with multiple photos and separate Borrow/Rent/Buy offers
- `/listings/[id]/edit` — Edit listing details and status (`PUBLISHED`, `PAUSED`, `DRAFT`)
- `/listings/[id]/request` — Submit a Borrow, Rent, or Buy request with date validation
- `/my-listings` — Manage own listings (edit, pause/publish, archive)
- `/transactions` — View outgoing requests and incoming requests for own listings
- `/transactions/[id]` — Transaction status tracking, timeline events, handover/return/completion actions, and post-completion reviews
- `/wishlist` — View saved listings
- `/notifications` — In-app notifications for new requests and status updates
- `/report` — Report a listing or user

### Admin Dashboard (`/admin`)
- `/admin` — Overview metrics (users, published listings, transactions, open reports)
- `/admin/listings` — Moderate listings (pause, publish, archive)
- `/admin/users` — Manage users (suspend/unsuspend, toggle admin role)
- `/admin/reports` — Review open reports (dismiss or action)

### API Route Handlers
- `GET /api/listings`, `POST /api/listings`
- `GET /api/listings/[id]`, `PATCH /api/listings/[id]`, `DELETE /api/listings/[id]`
- `GET /api/transactions`, `POST /api/transactions`
- `PATCH /api/transactions/[id]/status`
- `GET /api/wishlist`, `POST /api/wishlist`, `DELETE /api/wishlist/[listingId]`
- `POST /api/reports`
- `GET /api/admin/reports`, `PATCH /api/admin/reports`

---

## Production Build

```bash
npm run build
npm run start
```

---

## Sample Listings & Development Fallback Mode

When Supabase credentials (`.env.local`) are not configured, Utiloka automatically runs in **Development Fallback Mode**:

- **Sample Listings (`src/lib/sample-listings.ts`):** 14 realistic campus listings across all 7 categories (`Lab Essentials`, `Study Supplies`, `Tech & Gadgets`, `Creative Tools`, `Daily Essentials`, `Books & Notes`, `Pre-loved Finds`) with distinct product illustrations in `public/images/samples/` and `Borrow` / `Rent` / `Buy` offers. Sample items are clearly labeled with a **Sample** badge and kept separate from user-created listings.
- **Dev Auth (`Demo Student Sign In`):** Available on `/login` via `/api/dev-auth` using an HTTP cookie (`utiloka_dev_user`) so you can test authenticated owner and requester flows locally.
- **Local Dev Store (`src/lib/dev-store.ts`):** User-created listings, edits, pause/archive state, and transaction requests are persisted to `.dev-data.json` (gitignored).

### Development Fallback Limitations
- Data in `.dev-data.json` is local to the running machine and not backed by PostgreSQL or Supabase Row Level Security (RLS).
- Uploaded images in dev mode are stored as inline Data URLs instead of Supabase Storage buckets.
- Multi-user real-time auth, password reset emails, and admin moderation require a live Supabase project configured via `.env.local`.
