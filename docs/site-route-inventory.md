# LUXE_HOMES Route Inventory

All pages are served from the project root by `server.js`. The shared header,
footer, brand styles and page behavior live in `js/luxe-store.js` and
`css/luxe-theme.css`. Legacy pages redirect before their template markup is served. `/` and
`/index.html` serve the canonical homepage without a client redirect.
`/index-2.html` remains as a compatibility copy of the same homepage.

| File / route | Disposition | Public destination or purpose |
| --- | --- | --- |
| `$.html` | Redirect | `/404.html` |
| `404.html` | Transform | Branded not-found page; server returns HTTP 404 |
| `about.html` | Transform | LUXE_HOMES business overview |
| `account-address.html` | Redirect | `/contact.html` (customer accounts are not implemented) |
| `account-addresses.html` | Redirect | `/contact.html` |
| `account-dashboard.html` | Redirect | `/contact.html` |
| `account-details.html` | Redirect | `/contact.html` |
| `account-download.html` | Redirect | `/contact.html` |
| `account-order.html` | Redirect | `/contact.html` |
| `account-orders-details.html` | Redirect | `/contact.html` |
| `account-wishlist.html` | Redirect | `/saved-items.html` |
| `admin.html` | Transform | Private quote administration; API token required |
| `blog-single.html` | Redirect | `/projects.html` (no verified journal content) |
| `blog.html` | Redirect | `/projects.html` |
| `cancellation-policy.html` | Transform | Order changes and cancellation information; terms require confirmation per order |
| `cart.html` | Transform | Quote basket; no immediate checkout or unverified prices |
| `checkout.html` | Transform | Custom quote request; does not take payment |
| `conntact.html` | Redirect | `/contact.html` (legacy misspelling) |
| `contact.html` | Transform | Enquiry form, phone, Instagram, Threads and location |
| `custom-furniture.html` | Keep | Custom furniture explanation and quote form |
| `delivery-policy.html` | Transform | Delivery availability and fee disclosure |
| `faqs.html` | Transform | Custom furniture ordering FAQs |
| `forgot-password.html` | Redirect | `/contact.html` (no customer account system) |
| `index-2.html` | Keep | Compatibility copy of the homepage |
| `index.html` | Keep | Canonical homepage file, served at `/` and `/index.html` |
| `login.html` | Redirect | `/contact.html` (no customer account system) |
| `order-received.html` | Transform | Quote status and approved-payment flow |
| `privacy-policy.html` | Transform | Website data-use notice |
| `product-single.html` | Transform | Product detail selected by `?slug=...` |
| `products.html` | Transform | Searchable/filterable quote-first furniture catalogue |
| `projects.html` | Keep | Inspiration and room-category links; no unverified portfolio claims |
| `refund-return.html` | Transform | Refund and repair terms; current order terms require confirmation |
| `saved-items.html` | Keep | Saved furniture list |
| `term-condition.html` | Transform | Quote-specific terms notice |
| `testimonials.html` | Redirect | `/projects.html` (no verified testimonials) |

## Shared component and icon findings

The original theme duplicates header and footer markup in each HTML page. The
theme has no server-side partial or build-time layout system. The LUXE runtime
now owns those shared regions in one place and replaces each template copy.
The original menu chevrons depended on the template's Font Awesome pseudo
elements. The active LUXE header uses inline SVG for its menu, search, saved-item,
basket and dropdown icons, avoiding that font dependency. Existing local
Font Awesome files remain available for template content outside the shared
header.

The stylesheet's Font Awesome URL resolves from `/css/all.min.css` to
`/webfonts/`, which Express serves from the installed Font Awesome package.
The former chevron glyphs used the legacy `FontAwesome` family alias from that
stylesheet; the visible header controls no longer depend on it.

## Local run and production paths

Use `npm start` or `npm run dev` so the Express API, SQLite storage and branded
404 behavior are available. Direct static serving can render the shared visual
brand, but cannot provide catalogue persistence, saved items, quote submission,
admin actions or payment callbacks. The current asset and canonical route setup
assumes the app is deployed at the domain root; a subpath deployment needs a
configured reverse-proxy/base-path strategy before release.

## Business confirmations

The production range of 10–28 days is supplied but should be reconfirmed before
launch. Delivery is described as available at a fee. Prices, specifications,
refund terms, warranty, payment methods, opening hours, full postal address and
email notifications are not represented as confirmed.
