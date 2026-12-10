# Surya 3 Star Tea: website, store and business dashboard

A complete Next.js 16 website for Surya Foods (Surya 3 Star Tea and One Horse): public site, online store with order requests, customer tracking, and a full business dashboard: counter, phone and wholesale sales, GST invoices, payments and customer dues, expenses, accounts and GST reports, team logins with roles, and two-step sign-in. WhatsApp automation is **prepared but not switched on**; see below.

## What is in it

**Public site**
- Home, Store (search, flavour/brand filters, sort), product pages, cart, checkout, About, Contact (+FAQ), policy pages.
- **Track order** (`/track`): order number + mobile number. The order page shows a progress timeline, courier and tracking link.
- WhatsApp consent tick-box at checkout. Prices are always worked out on the server. The shop’s cost prices never reach the public pages.

**Admin** (`/admin`; see **Security**). What you see depends on your role: **Owner** everything; **Manager** sales, products, accounts and website content; **Staff** sales only.
| Page | What it does |
|---|---|
| Overview | Sales today and this month, money owed, profit, new orders, messages, low stock, go-live checklist |
| **New sale** | Counter, phone or wholesale sale in one screen: find or add the customer, pick teas, change the price if agreed, discount, delivery, GST included or on top, money received now, goods handed over. Takes stock off and makes the invoice |
| Orders | Website and shop orders together: filter by status, payment, sold-by, date; search by order or invoice number; balance owed; invoice (print / PDF); payments ledger; cancel; courier + tracking |
| Customers | Database by mobile number, with shop name, GSTIN, retail/wholesale, credit limit, what they owe, full ledger, **Receive payment** (settles oldest unpaid orders first); delete only with the owner’s permission and the typed name |
| Accounts & GST | Sales register, HSN summary, GST collected, dues ageing, collections, profit, with CSV exports for your accountant |
| Expenses | Record what the business spends; monthly totals; CSV |
| Billing & GST | GST on/off (needs a valid GSTIN), state, default rate and HSN, prices incl./excl. GST, tax on delivery, round-off, invoice prefix, bank/UPI/terms, low-stock level |
| Team | Add staff and managers, change role, switch off, reset password or 2-step, sign out, delete |
| Security | Change password, two-step sign-in (authenticator app + recovery codes), encrypted backup, sign out everywhere, activity log |
| Messages, Enquiries | WhatsApp outbox (one click each); contact-form messages |
| Products, Price & stock, Pictures | Catalogue with HSN, GST rate and your cost price per pack; up to 8 pictures each; bulk price/stock editing |
| Content, Policies, Settings | Website text and policies; company details, Google preview, message wording |

## GST and invoices
- Each sale freezes its tax details on the invoice, so changing rates later never alters an old invoice.
- Invoice numbers run in order per financial year (April to March), for example `SF/26-27/0001`, with no gaps and no reuse. A cancelled order keeps its number and shows as cancelled.
- In-state sales split into CGST + SGST; other-state sales use IGST. Delivery is taxed like the tea, or not at all (your setting). Discount is shared across items. Optional round-off to the rupee.
- GST starts **off** and can only be switched on once a valid GSTIN is saved. The default 5% rate and HSN 0902 for tea are starting values: **confirm the rates, HSN and delivery treatment with your accountant**.
- Not included: e-invoicing (IRN/QR) and e-way bills, GST return filing, credit notes (cancel and re-issue instead), purchase and supplier records.

## Pictures and automatic compression
Every uploaded picture is checked by its real contents, rotated upright, stripped of camera/GPS data, limited to 2000 px, and saved as WebP (typically 60–90% smaller, no visible loss). The site then serves each visitor a right-sized AVIF/WebP copy and caches it for a year. The upload screen shows the saving (e.g. “60 KB → 11 KB, 82% smaller”).

## Run it
```bash
npm install
cp .env.example .env.local   # then edit
npm run dev                  # http://localhost:3000
npm test                     # unit + permission tests
npm run build && npm start
```

## Security
What is protected, and what is not:
- **Passwords** are stored only as salted scrypt hashes. Sign-in is limited per address and overall, with a delay on every wrong try. Sessions are signed, `HttpOnly`, `SameSite=Strict`, `Secure` on HTTPS, last 6 hours, and end everywhere on a password change or “sign out everywhere”.
- **Two-step sign-in** (authenticator app, standard TOTP) with single-use recovery codes. Each code works once. Secrets are stored encrypted.
- **Roles**: every page, button, server action, upload and export is checked on the server against the person’s role (a test fails the build if any admin page or action lacks a check). Staff cannot see profit, accounts, cost prices, settings, the team or exports, and cannot delete.
- **Data file encryption**: with `DATA_ENCRYPTION_KEY` set, `db.json` and its daily copies are AES-256-GCM encrypted on disk. Lose the key and the data is gone, so keep it safe and separate (see DEPLOY.md).
- **Encrypted backups**: the owner downloads a file locked with a passphrase (scrypt + AES-256-GCM) with sign-in secrets removed. Opening one: `node scripts/decrypt-backup.mjs`.
- **Audit log**: sign-ins, failures, payments, invoices, exports, backups and every change, with who did it.
- **Public pages** never include cost prices; order and invoice links carry a private token, are `no-store`, `noindex` and send no referrer. Customers can only look up an order with order number plus their mobile number (rate limited).
- **Headers**: strict Content-Security-Policy, HSTS, no framing, no sniffing; uploads check real file contents and the request origin.
- **Honest limits**: nothing can promise “no leaks”. This design makes a stolen disk or backup unreadable, keeps staff to what they need, and records what happens. It cannot stop someone who has your password and phone, a rogue person with owner access, or a compromised server. Keep the server updated, use a long owner password, turn on two-step sign-in, give people the lowest role that works, and remove people when they leave.

## Search engines (SEO)
Done in code: a unique title and description for every page (editable for each tea), canonical addresses, Open Graph / Twitter previews, `sitemap.xml` (with product pictures), `robots.txt`, web manifest and icons, and structured data that Google reads for search results (Organization, WebSite, Product with prices only when a price exists, breadcrumbs, FAQ-style contact and about pages). Filtered store views are `noindex`. Renaming a tea’s address leaves a permanent redirect from the old one.

After going live: (1) add the site in Google Search Console and Bing Webmaster Tools, paste the verification codes in Admin → Settings, (2) submit `https://your-domain/sitemap.xml`, (3) claim and complete the Google Business Profile (Rajahmundry address, phone, hours), (4) check the page in Google’s Rich Results Test. Results appear over days to weeks; nobody can promise a ranking.

## Environment variables
| Name | Purpose |
|---|---|
| `DOMAIN` | Your domain, for Docker/Caddy HTTPS |
| `SITE_URL` | Public address (canonical links, sitemap, WhatsApp and order links); read when the server starts |
| `SESSION_SECRET` | Optional. Long random value that signs sign-ins and order links |
| `ADMIN_PASSWORD` | Optional. Only if you want the server to decide the owner password |
| `DATA_ENCRYPTION_KEY` | Recommended. Encrypts the data file; keep a copy safely (DEPLOY.md) |
| `DATA_DIR` | Persistent folder for `db.json`, `uploads/` and daily `backups/` (`/data` in Docker) |

## Deploying
See **DEPLOY.md** (copy the folder to a server, point your domain at it, `docker compose up -d --build`). The data is stored in files under `DATA_DIR`, so host it where that folder **persists** (a VPS, Render/Railway/Fly with a disk); it will **not** keep data on serverless hosts such as Vercel. Run one server instance. A copy of the database is saved automatically once a day (30 kept) and Settings has a one-click download. To move to PostgreSQL later, replace `src/lib/db.ts`.

## How orders stay correct
Browser prices are ignored; each order is re-priced from the catalogue inside one serialised transaction; stock is checked and reduced; the same checkout key can’t create two orders; cancelling puts stock back once; order pages need a private signed link (or order number + phone); admin pages, uploads, exports and backups all require the admin sign-in.

## WhatsApp: ready for later
Customers can agree to WhatsApp updates at checkout; every status change writes a message (wording editable in Settings) into the outbox (`notifications` in the database, status `queued`/`sent`/`skipped`). Today the team opens each with one click. To automate: add a small sender that reads `queued` rows, sends them with the WhatsApp Business Cloud API, and marks them `sent` (`setNotificationStatus` in `src/lib/notifications.ts`). Nothing else changes. Customers who did not agree are `skipped`.

## Payments
No online payment gateway is connected. Orders are requests confirmed by phone; payments are recorded by hand (cash, UPI, card, bank, cheque), part by part, and the order shows paid, partial or pending. `src/lib/payments.ts` is the place to add a gateway. Never mark an order paid from a redirect URL; use the gateway’s signed server notification.

## Still needed from you (shown as placeholders, nothing invented)
- Prices and cost prices for every pack size, real pack sizes and stock
- GSTIN (if registered), FSSAI number, bank/UPI details and invoice terms, confirmed with your accountant
- Delivery charge and free-delivery rule (or keep “confirmed by phone”)
- Final privacy, terms, shipping and returns text (drafts contain `[To confirm …]` items)
- Business WhatsApp number, social links, Google Maps link
- Ingredients checked against the printed packs (tick per product)
- Your domain and server (the site has not been put online for you)

## Not included
Online payment gateway, automatic WhatsApp sending (prepared), e-invoicing and e-way bills, GST return filing, credit notes and returns, suppliers and purchase orders, customer accounts, a mode that works with no internet at all (the shop needs a connection to use the dashboard).

## Brand assets
Logos and packaging photos in `public/brand` and `public/images` are the supplied originals (resized/optimised only). Replace them from there if the brand updates.
