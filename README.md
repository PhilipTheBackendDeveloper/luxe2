# LUXE_HOMES

The site keeps the selected multipage template arrangement and serves `index-2.html` as the canonical home page. The Node/Express server provides a SQLite-backed made-to-order catalogue, visitor favorites and quote basket, quote requests and contact enquiries.

## Run locally

1. Use Node.js 22.5 or newer.
2. Install dependencies with `npm install`.
3. Copy `.env.example` to `.env`.
4. Set `ADMIN_API_TOKEN` to a private random value of at least 32 characters.
5. Run `npm run dev`, then open `http://localhost:3000`.

Use the Express server URL for full development and order processing. VS Code
Live Server can display the site and its catalogue; search, favorites and the
quote basket work in that browser using local storage. Quote and contact forms
are only sent and stored when the Express server is running. The site keeps the
form content on screen and offers the business phone number if a form cannot be
sent, rather than claiming that a local preview submission was received.

The SQLite database is created at `data/luxe-homes.sqlite`. The database and environment file are excluded from version control.

The public page inventory and route dispositions are in
[`docs/site-route-inventory.md`](docs/site-route-inventory.md). The interactive
control checklist is in [`docs/site-click-matrix.md`](docs/site-click-matrix.md).

## Quotes and payments

Furniture is listed as **Request a Quote** because verified catalogue prices were not supplied. Catalogue names and images are illustrative starting points, not confirmed current inventory or specifications. Customers submit a quote request at `/checkout.html` or `/custom-furniture.html`; the request is stored in SQLite. LUXE_HOMES can review and approve a GHS total at `/admin.html` using `ADMIN_API_TOKEN`. The same page lists contact enquiries. Customers can then use their quote status page to pay the approved amount through Paystack.

To enable Paystack, configure `PAYSTACK_SECRET_KEY` and set `BASE_URL` to the public HTTPS origin. Register `${BASE_URL}/api/paystack/webhook` as a Paystack webhook. Payment amounts are set only by an authorized admin and verified against Paystack before an order is marked paid. Do not put secret keys in browser code or commit them.

The quote status token is kept in the submitting browser's local storage. Customers should return to that browser to check approval and pay. No customer account/password flow is used.

Set `PUBLIC_SITE_URL` to the actual production origin to enable canonical/Open
Graph URLs and a generated `/sitemap.xml`. The generated `/robots.txt` excludes
the admin page and API. Do not publish a development hostname in these settings.

## Catalog content

The starter catalogue is seeded in `server.js` and intentionally has no fixed prices. Replace the template photography with original LUXE_HOMES assets that the business has rights and customer consent to publish. Confirm product details, delivery terms, timing and policies with the business before publishing them as guarantees. The supplied 10–28 day production estimate is pending reconfirmation.

The shop supports URL-backed search and combined room/category filters, for
example `/products.html?q=sofa&category=Living%20Room`. Search checks product
names, categories and descriptions. Sorting is limited to recommendation,
name and room because verified numeric prices are not available.
