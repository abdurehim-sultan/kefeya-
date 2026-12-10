# KefayPay JU — Group 2

A campus merchant point-of-sale and student payment prototype built with React, Vite, JavaScript, Tailwind CSS, Lucide React, Framer Motion, React Router, Node.js, Express, Supabase PostgreSQL, Supabase Auth, Open Payments, QRCode, html5-qrcode, Recharts, Render and GitHub.

## Included

- Responsive campus dashboard with activity chart
- Merchant payment request form and QR generation
- Student payment review route
- QR scanning interface
- Pending verification inspector
- English, Amharic and Afaan Oromo interface labels
- Light and dark themes
- Supabase Auth sign-in and sign-up UI
- Supabase PostgreSQL schema and row-level security policies
- Open Payments Node SDK service for wallet discovery, incoming payment grant, incoming payment resource, quote grant, quote resource, interactive outgoing payment grant, grant continuation, outgoing payment resource and provider-side incoming payment verification
- Local in-memory request mode for interface development when Supabase is not configured
- Render Blueprint configuration

## Requirements

- Node.js 20 or newer
- npm
- Supabase project
- Open Payments-enabled test wallets for sender and merchant
- Open Payments client wallet address, key ID and private key registered with the relevant authorization server

## Install

```bash
npm install
npm install --prefix client
npm install --prefix server
```

## Configure frontend

Create `client/.env.local`:

```env
VITE_SUPABASE_URL=https://YOUR_PROJECT.supabase.co
VITE_SUPABASE_ANON_KEY=YOUR_SUPABASE_ANON_KEY
```

## Configure backend

Copy `server/.env.example` to `server/.env` and fill in your values. Never place the Supabase service role key or Open Payments private key in frontend environment variables. Never commit `.env` files or private keys.

For Open Payments, use the Interledger Test Wallet and its Open Payments wallet addresses. The sender and receiver wallets must support the asset you intend to transfer. Set `OPEN_PAYMENTS_ASSET_CODE` and `OPEN_PAYMENTS_ASSET_SCALE` to the receiving wallet's actual asset metadata. Do not assume ETB is supported by a test wallet. The demo UI labels its sample campus prices in ETB; actual protocol payments use the asset code and scale supported by the configured wallets.

Set `OPEN_PAYMENTS_PRIVATE_KEY_PATH` to the path of the private key PEM file. In Render, upload the private key as a secret file and set the environment variable to its mounted path.

## Database setup

Open the Supabase SQL Editor and run `supabase/schema.sql`.

Enable Email authentication in Supabase Auth. For production, set the allowed redirect URLs to your deployed Render URL and local development URL.

## Run locally

```bash
npm run dev
```

Frontend: `http://localhost:5173`

Backend: `http://localhost:4000`

Health check: `http://localhost:4000/api/health`

## Open Payments flow

1. Discover the sender and recipient wallet address resources.
2. Request an incoming-payment grant from the recipient authorization server.
3. Create an incoming-payment resource for the merchant's wallet.
4. Request a quote grant from the sender authorization server.
5. Create a quote against the incoming-payment resource.
6. Request an interactive outgoing-payment grant with a limited debit amount and redirect-based consent.
7. Redirect the student to the sender wallet authorization page.
8. Receive `interact_ref` on the callback and continue the grant.
9. Create the outgoing-payment resource from the quote.
10. Read the incoming-payment resource from the recipient side and mark the campus request paid only after provider-side completion and received-amount checks.

Open Payments coordinates payment setup and instructions. The account servicing entities and their payment rails are responsible for actual settlement. The client application must not treat QR generation, redirect return, or outgoing resource creation alone as proof of payment.

The interactive authorization continuation data is held in process memory in this hackathon starter. For a multi-instance or production deployment, move the session to a private database table or encrypted cache with strict expiry and encryption at rest. Add provider webhook signature/hash verification where the selected FSP supports it, replay protection, idempotency, and full audit logging before handling real funds.

## Build

```bash
npm run build
```

## GitHub

```bash
git init
git add .
git commit -m "Build KefayPay JU campus payments"
git branch -M main
git remote add origin https://github.com/YOUR_USERNAME/kefaypay-ju-group2.git
git push -u origin main
```

## Render deployment

1. Push the project to GitHub.
2. In Render, choose New and then Blueprint.
3. Connect the repository and select `render.yaml`.
4. Set all `sync: false` values in the Render dashboard.
5. Set `CLIENT_ORIGIN` and `APP_PUBLIC_URL` to the final Render service URL.
6. Add the Supabase project URL, anon key and service role key.
7. Upload the Open Payments private key as a Render secret file and set `OPEN_PAYMENTS_PRIVATE_KEY_PATH` to the secret file path.
8. Set wallet URLs, key ID, asset code and scale.
9. Change `OPEN_PAYMENTS_ENABLED` to `true` only after the test-wallet integration is configured and tested.
10. Deploy and test `/api/health`.

## Important scope boundary

This is a hackathon client application. It does not make KefayPay a bank, wallet provider or financial service provider. It depends on external Open Payments-enabled financial service providers for authorization and settlement. It does not create an Open Payments-compliant FSP server stack.
