# Demo Store — Food Delivery Platform

Demo Store is a sample food brand with one or many branches: customer website, admin dashboard, branch dashboard and rider app.

| Part | Stack |
|---|---|
| Backend | Django 5 + Django REST Framework, JWT (SimpleJWT), MySQL |
| Frontend | React 18 + Vite + Tailwind CSS, TanStack Query, Zustand |
| Login | Email/password + **Continue with Google** |
| Maps | Google Maps JS API + Places (address search, pin drop, live tracking) |
| Payments | Cash on delivery, bKash (Tokenized Checkout), Nagad / Rocket / Visa / Mastercard (via SSLCommerz) |
| Animation | GSAP (hero, scroll reveals), Framer Motion (cards, cart drawer, modals), CSS |

---

## 1. Run it locally

### Backend

```bash
cd backend
python -m venv .venv && source .venv/bin/activate      # Windows: .venv\Scripts\activate
pip install -r requirements.txt
cp .env.example .env                                   # then edit .env
```

Create the MySQL database (utf8mb4):

```sql
CREATE DATABASE bhoj CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
```

Put the MySQL user/password in `.env`, then:

```bash
python manage.py migrate
python manage.py seed          # demo branches, 32 dishes, coupons, staff, riders, 80 past orders
python manage.py runserver     # http://localhost:8000
```

> The backend uses SQLite (`backend/db.sqlite3`) for local development.

### Frontend

```bash
cd frontend
npm install
cp .env.example .env           # add your Google keys (optional for a first run)
npm run dev                    # http://localhost:5173
```

### Demo logins (after `seed`)

| Role | Email | Password | Opens |
|---|---|---|---|
| Admin | admin@bhoj.test | Admin@12345 | `/admin` |
| Branch manager (Gulshan) | gulshan@bhoj.test | Manager@123 | `/branch` |
| Rider | rider1@bhoj.test | Rider@123 | `/rider` |
| Customer | customer@bhoj.test | Customer@123 | `/` |

Coupons: `DEMO40` (40% off first order, max ৳150), `FREEDEL` (free delivery over ৳500), `SAVE100` (৳100 off over ৳800).

---

## 2. Keys you need for production

| Feature | Where to get it | Put it in |
|---|---|---|
| Continue with Google | Google Cloud Console → APIs & Services → Credentials → OAuth client ID (Web). Add `http://localhost:5173` and your domain to *Authorized JavaScript origins*. | `GOOGLE_CLIENT_ID` (backend) **and** `VITE_GOOGLE_CLIENT_ID` (frontend) — same value |
| Google Maps | Google Cloud Console → enable *Maps JavaScript API*, *Places API*, *Geocoding API* → API key (restrict to your domain) | `VITE_GOOGLE_MAPS_KEY` |
| bKash | bKash merchant onboarding (Tokenized Checkout) | `BKASH_*` |
| Nagad, Rocket, Visa/Mastercard | SSLCommerz merchant account (sandbox store available) | `SSLCZ_*` |

Without keys the app still works: Google login button shows disabled, maps fall back to "use my location"/typed address, and with `PAYMENT_MOCK=True` online payments go through a built-in test payment page.

**Going live with payments:** set `PAYMENT_MOCK=False`, fill the gateway keys, set `BACKEND_URL` to your public API URL (gateways call back to it), and `SSLCZ_SANDBOX=False` / the live bKash base URL. Test each method once in the gateway sandbox first — the adapters follow bKash Tokenized Checkout and SSLCommerz v4, but confirm field names against the docs your merchant account gives you.

---

## 3. How it works

### Single brand, many branches
* One central menu (`FoodItem`); each branch has its own availability and optional price (`BranchMenu`).
* Orders go to the **nearest open branch whose delivery radius covers the address**, unless the customer picks a branch.
* Admin → Website settings → "We have more than one branch" off = single-kitchen mode (branch section and picker are hidden).

### Order lifecycle
```
pending_payment → placed → accepted → preparing → ready → picked_up → delivered
                      ↘ rejected (branch)   ↘ cancelled (customer before acceptance, or admin)
```
* Online payments start at `pending_payment` and move to `placed` only after the server confirms the payment with the gateway.
* A rider is auto-assigned (nearest online, free rider) when the branch accepts; admin can reassign.
* The rider must enter the customer's 4-digit code to mark an order delivered. COD orders are marked paid on delivery.
* Paid orders that are cancelled/rejected become `refund_pending`; admin marks the refund done.

### Delivery fee
Distance bands from **Admin → Delivery charges** (seeded: 0–2 km ৳29, 2–5 km ৳49, 5 km+ ৳49 + ৳10/km), plus optional surge fee, free-delivery threshold and platform fee from Website settings.

### Homepage food feed
Shows 32 dishes (8 rows), and when the customer reaches the last row it waits 2.5 s and loads 12 more (3 rows), repeating until every dish is shown (`/api/foods/?offset=&limit=`).

---

## 4. API overview

| Area | Endpoints |
|---|---|
| Auth | `POST /api/auth/register/`, `/login/`, `/google/`, `/refresh/`, `/logout/`; `GET/PATCH /api/auth/me/`; `/api/auth/addresses/` |
| Public | `/api/site/`, `/api/categories/`, `/api/foods/` (filters: `category, search, branch, min_rating, max_price, max_prep, offers, is_veg, ordering`), `/api/branches/`, `/api/branches/nearest/?lat&lng`, `/api/reviews/`, `/api/contact/`, `/api/pages/<slug>/` |
| Orders | `POST /api/orders/quote/`, `POST /api/orders/`, `GET /api/orders/`, `GET /api/orders/<code>/`, `POST /api/orders/<code>/cancel/` |
| Payments | `POST /api/payments/<code>/init/`, bKash callback, SSLCommerz return + IPN |
| Branch | `/api/branch/orders/` (+ `/status/`), `/api/branch/menu/`, `/api/branch/foods/`, `/api/branch/profile/`, `/api/branch/report/` |
| Rider | `/api/rider/me/`, `/api/rider/orders/` (+ `/status/`), `/api/rider/history/`, `/api/rider/earnings/` |
| Admin | `/api/admin/overview/`, `/api/admin/settings/`, and CRUD for `orders, branches, categories, foods, users, riders, coupons, delivery-rules, payments, banners, pages, messages, reviews` |

Django's own admin is also available at `/django-admin/`.

---

## 5. Tests

```bash
cd backend
pytest
```
Covers registration, Google-login config guard, menu + branch availability, price/coupon/delivery maths, the full COD lifecycle (branch → rider → OTP delivery → earnings → review), the online-payment flow, cancellation, COD limit, and role permissions.

---

## 6. Deploying

* **Backend:** `DEBUG=False`, a strong `SECRET_KEY`, real `ALLOWED_HOSTS`, `CORS_ALLOWED_ORIGINS`, `CSRF_TRUSTED_ORIGINS`; run `python manage.py collectstatic` and serve with `gunicorn config.wsgi` behind Nginx with HTTPS. Serve `/media/` (uploaded photos) from Nginx or S3-compatible storage.
* **Frontend:** `npm run build` and host `frontend/dist` on any static host (Nginx, Netlify, Vercel). Route all paths to `index.html`.
* Live updates use polling (orders every 5–15 s), so no WebSocket server is needed. Django Channels can be added later if you want push updates.
