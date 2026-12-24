# ABN BizHub frontend: handoff to the backend developer

Read this with the three original briefs (Claude prompt, design system, project spec). They are NOT in this zip. The spec remains the contract.

## Run
    npm install
    npm run dev
    npm run build

Seller: ability@abnbizhub.demo / Demo@1234
Admin (/admin/login): admin@abnbizhub.demo / Admin@1234
"Demo controls" (bottom right) moves the trial clock or resets the data.

Stack: Vite, React 19, TypeScript, react-router 7, zustand, plain CSS.

## What is built
- Marketing home with animation, pricing, comparison, FAQ
- Register, login, forgot-password notice, plan choice, trial, pay now, expiry lock
- Seller: dashboard with chart, products (add, edit, publish, delete, undo), sales (filters, detail, refund, totals, CSV for Pro), expenses, online store, subscription history, settings
- Storefront: product list, product page, guest checkout (simulated), receipt
- Admin: totals, revenue by month, plan split, payments, search, suspend, extend trial
- Dark mode, sidebar layout

## Tested (headless Chromium)
TypeScript check and production build pass. Browser run passed: register and trial, expiry lock, pay to unlock, add and publish product, guest purchase, sale reaching the seller, seller pages loading, admin login, no sideways page scroll at 360px on five pages.
Google Fonts could not load in the test sandbox.
Not tested: CSV, settings and password changes, expense editing, product editing, refunds, undo, suspend, trial extension, dark mode, other browsers.

## Not built
- Live mode: screens read and write `src/store.ts` directly. `src/api.ts` is a starting client that nothing calls yet, so screens must be rewired (react-query) with loading and error states.
- Real Paystack inline, webhooks, emails, real password reset
- Scheduled downgrade, receipt modal, admin status/plan filter controls, detail drawer for businesses (a page instead), refresh-token handling, route code-splitting
- Product grid/table toggle and sorting, top products, recent sales, quick actions, account delete and data export per NDPA
- Sparklines, donut charts, count-up, scroll reveal, parallax, icons, skeletons, paywall overlay, full design-system components and tokens
- Full seed data (12 products with photos, 28 orders, 9 expenses)

## Move these to the server (demo code is not secure)
- Passwords are plain text in localStorage, and admin login is checked in the browser
- Trial, expiry, suspension and the 25-product cap are enforced only in the UI
- Prices, stock and payment status must be computed and verified server-side; make stock updates atomic
- Validate slugs, image and logo URLs, and phone numbers

## Where the demo differs from the spec
- Money is in kobo, but fields are `price`, `cost`, `amount`, `total` (spec: `priceKobo` etc.)
- One product per order (spec has OrderItem); no pending or failed status
- Upgrading keeps remaining days (spec: new 30-day period); plan changes apply at once
- A Pro accent colour stays after moving to Starter

## Suggested order
Follow milestones M1 to M6 in the spec: auth and subscription state, products and public store, seller checkout and webhooks, expenses, analytics and billing, admin, hardening.

## PWA
The production build is installable and opens offline (vite-plugin-pwa; config in `vite.config.ts`). Test with `npm run build && npm run preview`, not `npm run dev`. Installing on a phone needs HTTPS.
Android/Chrome: menu, then "Install app". iPhone/Safari: Share, then "Add to Home Screen". There is no in-app install button or push notification.
Backend: API responses are not cached, and `/api` is excluded from the offline page fallback. If the API sits on another path, keep that true.

## Latest changes
In-app install button, photo uploads (stored in the browser for now: move to file storage), Pro sales/profit report (opens WhatsApp or the email app; the user presses send), Pro store banner, redesigned storefront. Backend: automatic scheduled reports need server-side email or WhatsApp. Report profit uses the current cost price matched by product name; store cost on each order instead.

## Messaging (backend work needed)
- Inbox, admin inbox and 3-day reminder work in one browser only. Add message storage, live delivery, and email or SMS reminders on the server.
- Social channels: handles are saved only. Needs each platform's official business API, webhooks and app review.
- Translate opens Google Translate. In-app translation needs a server-side service.
- The assistant is keyword rules. A real AI agent must run on the server so its key stays secret.
- The new endpoints in `src/api.ts` are additions to the spec.

## Chat, AI and social setup
Server environment variables (Vercel): APP_KEY (long random string, also typed into Inbox > Social channels), ANTHROPIC_API_KEY, META_PAGE_ID, META_PAGE_TOKEN, META_IG_ID (Instagram account id).
Demo limits: chats and notifications live in one browser. The shared APP_KEY and single Meta page suit one test business only; replace with per-business logins and tokens.

## Firebase
1. Create a project, enable Email/Password sign-in and Firestore, add a web app.
2. Copy .env.example to .env.local and fill it in. 3. Paste firestore.rules into Firestore > Rules.
