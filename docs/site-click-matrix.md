# LUXE_HOMES Click Matrix

| Page / component | Interactive item | Expected behavior | Verification |
| --- | --- | --- | --- |
| All pages | LUXE_HOMES logo and favicon | Show the supplied brand mark/icon and navigate home | Verified on static preview and Express |
| All pages | Home, Shop, Custom Furniture, Projects, About, Contact | Navigate to the corresponding public page | Route crawl |
| All pages | Collections summary | Opens/closes a keyboard-operable collection menu; links apply a category | Mobile accordion verified; category links tested |
| All pages | Mobile menu button/backdrop | Opens/closes drawer, updates `aria-expanded`, locks/restores body scrolling, closes with Escape | Verified at 390px; no overflow at 320px |
| All pages | Search button/dialog | Opens native dialog; Escape/close works; submit opens shop with query | Dialog, Escape and header search verified |
| All pages | Saved items and quote basket icons | Open persistent saved list / quote basket | Favorite and cart removal verified |
| All pages | Phone, Instagram and Threads links | Open the supplied contact destination | Verify destination URLs |
| All pages | Footer explore, information and contact links | Navigate to the corresponding public route | Validate in browser |
| Static preview | Catalogue, search, favorites and quote basket | Use the seeded furniture catalogue and browser-local state | Verified under VS Code Live Server |
| Static preview | Quote and contact forms | Keep entered values; do not report success; direct the customer to call | Verified: clear not-sent status and phone link |
| Homepage | Category cards and furniture cards | Open category-filtered catalogue or a product detail | Route crawl |
| Homepage | Custom-piece and inspiration CTAs | Open custom-furniture or projects page | Validate destinations |
| Shop | Search form and header search | Filter by text and preserve query in URL | Catalogue and header search verified |
| Shop | Category checkboxes and chips | Combine/remove category filters and update URL/history | Bedroom filter verified |
| Shop | Clear filters and sort selector | Clear state or sort by recommendation/name/room | Name sorting verified |
| Shop | Product title/image | Open the product's direct `?slug=` detail route | Validate all seeded slugs |
| Shop and product detail | Save button | Persist/remove item in the visitor's saved list | Save, persistence and removal verified |
| Shop and product detail | Add to quote basket | Persist selected item and quantity without charging | Cart add, persistence and removal verified |
| Product detail | Quantity controls | Keep quantity between 1 and 20 | Increment, decrement and bounds verified |
| Product detail | Related furniture | Show other LUXE_HOMES catalogue items instead of template products | Four recommendations and product heading verified |
| Custom Furniture | Quote form | Validate fields and store a quote request; expose a private status token on the submitting device | Valid request stored and status page verified with Express |
| Contact | Enquiry form | Validate and store message; disclose that no email alert is sent | Valid enquiry stored with Express |
| Saved Items | Remove/save controls | Update the saved list | Validate against API |
| Quote Basket | Remove item / request quote | Update basket or open the quote form | Validate against API |
| Quote Request | Submit | Store the request and navigate to quote status; no payment is taken | Valid request stored; no payment taken |
| Quote Status | Refresh / Pay | Refresh pending status or start Paystack only for an approved quote | Requires configured Paystack credentials for payment |
| Projects | Room-category cards and custom CTA | Open the relevant catalogue filter or custom request page | Validate destinations |
| FAQs | Accordion buttons | Expand/collapse answers by keyboard or pointer | Validate after page load |
| Policies | Contact CTA / phone link | Open contact page or dial the supplied phone | Validate destinations |
| 404 | Home, Shop and Contact CTAs | Navigate to working public pages | Validate destinations |
| Admin | Token form / approve quote | Retrieve requests and approve quote using protected API | Requires valid private admin token |

No newsletter signup is shown because the application does not send newsletter
emails. Product images supplied by the template are illustrative and are not
identified as verified LUXE_HOMES customer work.

The product-detail recommendation strip is populated from the LUXE_HOMES
catalogue; no template jewellery content is displayed.
