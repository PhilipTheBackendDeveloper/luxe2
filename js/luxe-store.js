(function () {
    'use strict';

    const phone = '+233539576025';
    const storeKey = 'luxe_visitor_id';
    const visitorId = getVisitorId();
    const localFavoritesKey = `luxe_favorites_${visitorId}`;
    const localCartKey = `luxe_cart_${visitorId}`;
    const file = location.pathname.split('/').pop() || 'index.html';
    const brandDescription = 'Custom furniture and interior design in Ablekuma, Accra. Explore made-to-order furniture and request a tailored quote from LUXE_HOMES.';
    const routeRedirects = {
        '$.html': '/404.html',
        'conntact.html': '/contact.html',
        'testimonials.html': '/projects.html',
        'blog.html': '/projects.html',
        'blog-single.html': '/projects.html',
        'login.html': '/contact.html',
        'forgot-password.html': '/contact.html',
        'account-address.html': '/contact.html',
        'account-addresses.html': '/contact.html',
        'account-dashboard.html': '/contact.html',
        'account-details.html': '/contact.html',
        'account-download.html': '/contact.html',
        'account-order.html': '/contact.html',
        'account-orders-details.html': '/contact.html',
        'account-wishlist.html': '/saved-items.html'
    };
    const productCategories = ['Living Room', 'Bedroom', 'Dining', 'Storage', 'Interior Projects'];
    const localCatalog = [
        { id: 'LH-001', slug: 'made-to-measure-sofa', name: 'Made-to-Measure Sofa', category: 'Living Room', image: 'product-image-1.jpg', description: 'A custom sofa shaped around your room, preferred dimensions and upholstery. Final specifications and price are confirmed by quote.' },
        { id: 'LH-002', slug: 'custom-lounge-chair', name: 'Custom Lounge Chair', category: 'Living Room', image: 'product-image-2.jpg', description: 'A made-to-order lounge chair. Share a reference and preferred fabric or finish to receive a tailored quote.' },
        { id: 'LH-003', slug: 'upholstered-bed', name: 'Upholstered Bed', category: 'Bedroom', image: 'product-image-3.jpg', description: 'A bedroom centrepiece built to your selected size and finish. Request a quote for your preferred dimensions.' },
        { id: 'LH-004', slug: 'custom-dining-set', name: 'Custom Dining Set', category: 'Dining', image: 'product-image-4.jpg', description: 'Dining furniture designed for your home. Configuration, materials and pricing are confirmed individually.' },
        { id: 'LH-005', slug: 'made-to-fit-wardrobe', name: 'Made-to-Fit Wardrobe', category: 'Storage', image: 'product-image-5.jpg', description: 'Storage made around your available space. Send room measurements and a reference for a custom quote.' },
        { id: 'LH-006', slug: 'tv-console', name: 'Custom TV Console', category: 'Storage', image: 'product-image-6.jpg', description: 'A console designed around your equipment, wall dimensions and storage needs. Request your custom quote.' },
        { id: 'LH-007', slug: 'bedside-dresser', name: 'Bedside & Dresser Pieces', category: 'Bedroom', image: 'product-image-7.jpg', description: 'Complementary bedroom storage tailored to your room and chosen finish. Price on request.' },
        { id: 'LH-008', slug: 'custom-interior-project', name: 'Interior Furniture Project', category: 'Interior Projects', image: 'product-image-8.jpg', description: 'Tell us about your room or complete interior project. We will discuss the scope and prepare a tailored quote.' }
    ];
    const categoryAliases = {
        sofa: 'Living Room', sofas: 'Living Room', couch: 'Living Room', couches: 'Living Room',
        'living room': 'Living Room', 'living-room': 'Living Room',
        bed: 'Bedroom', beds: 'Bedroom', 'bedroom furniture': 'Bedroom',
        'dining room': 'Dining', 'dining-room': 'Dining', 'dining tables': 'Dining',
        'built-ins': 'Storage', 'built ins': 'Storage', 'storage units': 'Storage',
        'interior design': 'Interior Projects', 'interior project': 'Interior Projects'
    };
    const catalogSorts = ['featured', 'name-asc', 'name-desc', 'category'];
    let catalogRequest = 0;
    let backendState = document.documentElement.dataset.luxeStaticMode === 'true' ? 'unavailable' : 'unknown';
    let searchDebounce;
    const escapeHtml = value => String(value ?? '').replace(/[&<>"']/g, char => ({
        '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    })[char]);

    function setMetaContent(selector, attribute, key, content) {
        let meta = document.querySelector(selector);
        if (!meta) {
            meta = document.createElement('meta');
            meta.setAttribute(attribute, key);
            document.head.append(meta);
        }
        meta.content = content;
    }

    function readLocalList(key) {
        const value = localStorage.getItem(key);
        if (!value) return [];
        try {
            const parsed = JSON.parse(value);
            return Array.isArray(parsed) ? parsed : [];
        } catch {
            localStorage.removeItem(key);
            return [];
        }
    }

    function writeLocalList(key, value) {
        localStorage.setItem(key, JSON.stringify(value));
    }

    function isBackendUnavailable(error) {
        return error?.code === 'BACKEND_UNAVAILABLE';
    }

    function backendUnavailableError(cause) {
        const error = new Error('This action is temporarily unavailable. Please call 053 957 6025 for help.', { cause });
        error.code = 'BACKEND_UNAVAILABLE';
        return error;
    }

    function setPageMetadata(title, description) {
        document.title = title;
        setMetaContent('meta[name="description"]', 'name', 'description', description);
        setMetaContent('meta[property="og:title"]', 'property', 'og:title', title);
        setMetaContent('meta[property="og:description"]', 'property', 'og:description', description);
        setMetaContent('meta[property="og:type"]', 'property', 'og:type', 'website');
        setMetaContent('meta[name="twitter:card"]', 'name', 'twitter:card', 'summary');
        setMetaContent('meta[name="twitter:title"]', 'name', 'twitter:title', title);
        setMetaContent('meta[name="twitter:description"]', 'name', 'twitter:description', description);
        setMetaContent('meta[property="og:image"]', 'property', 'og:image', `${location.origin}/luxe-mark.svg`);
    }

    function getVisitorId() {
        let value = localStorage.getItem(storeKey);
        if (!value) {
            value = crypto.randomUUID();
            localStorage.setItem(storeKey, value);
        }
        return value;
    }

    function replacePageContent(markup) {
        const pageHeader = document.querySelector('.page-header');
        const footer = document.querySelector('footer');
        if (!pageHeader || !footer) return;
        let current = pageHeader.nextElementSibling;
        while (current && current !== footer) {
            const next = current.nextElementSibling;
            current.remove();
            current = next;
        }
        pageHeader.insertAdjacentHTML('afterend', markup);
    }

    function setPageHeading(title) {
        const heading = document.querySelector('.page-header h1');
        if (heading) heading.textContent = title;
        const breadcrumb = document.querySelector('.page-header nav[aria-label="Breadcrumb"] ol, .page-header ol.breadcrumb');
        if (breadcrumb) breadcrumb.innerHTML = `<li class="breadcrumb-item"><a href="/">Home</a></li><li class="breadcrumb-item active" aria-current="page">${escapeHtml(title)}</li>`;
    }

    function normalizeDeadLinks() {
        document.querySelectorAll('a[href="#"], a[href^="javascript:void(0)"]').forEach(link => {
            if (link.closest('.product-category-filter-clear-btn')) {
                const button = document.createElement('button');
                button.type = 'button';
                button.className = link.className;
                button.textContent = link.textContent.trim() || 'Clear filters';
                button.dataset.clearCatalog = '';
                link.replaceWith(button);
                button.addEventListener('click', () => updateCatalogUrl({ categories: [], search: '', sort: 'featured' }));
                return;
            }
            if (!link.textContent.trim() && !link.getAttribute('aria-label')) {
                link.setAttribute('aria-label', link.querySelector('img')?.alt || 'Explore furniture');
            }
            link.href = '/products.html';
        });
    }

    function renderAbout() {
        if (file !== 'about.html') return;
        setPageHeading('About LUXE_HOMES');
        replacePageContent(`<section class="page-about-us"><div class="container">
                <div class="row align-items-center about-intro"><div class="col-lg-7 about-copy"><span class="section-sub-title">Ablekuma · Accra · Ghana</span>
                    <h2>Custom furniture, made around your space.</h2><p>Based in Ablekuma, Accra, LUXE_HOMES creates custom furniture and interiors for your home. Each project starts with your room, dimensions, style and finish preferences.</p>
                    <p>We discuss your requirements and confirm the specifications, quote, production estimate and delivery arrangements before you commit.</p>
                    <a class="btn-default btn-accent" href="/products.html">Explore furniture</a></div>
                    <div class="col-lg-5 about-image"><img src="/images/approach-item-image-1.jpg" alt="Furniture and interior design inspiration" loading="lazy"></div></div>
                <div class="row about-values"><div class="col-md-4"><article><h3>Made to order</h3><p>Share the piece, size and finish you have in mind.</p></article></div>
                <div class="col-md-4"><article><h3>Quote first</h3><p>We confirm the details and cost before taking payment.</p></article></div>
                <div class="col-md-4"><article><h3>Direct conversation</h3><p>Get in touch by phone or the website enquiry form.</p></article></div></div>
            </div></section>`);
    }

    function renderFaqs() {
        if (file !== 'faqs.html') return;
        setPageHeading('Custom Furniture FAQs');
        const container = document.querySelector('.page-faqs');
        if (!container) return;
        const faqs = [
            ['How do I request a custom quote?', 'Choose items from the catalogue or describe your idea. Include your room dimensions, preferred finish and location, then submit the request. LUXE_HOMES will review and confirm the quote.'],
            ['Are catalogue prices shown?', 'No fixed prices are published because dimensions, materials and finishes can change the price. You will receive a quote before committing to an order.'],
            ['How long does production take?', 'The supplied profile snapshot stated a typical 10–28 day production window. Confirm the current estimate for your specific piece in writing before ordering.'],
            ['Is delivery available?', 'The supplied profile indicates delivery is available for a separate fee. Confirm the delivery cost, installation and access arrangements in your written quote.'],
            ['What deposit or cancellation terms apply?', 'These terms have not been independently confirmed. Ask for the current payment, cancellation, refund and warranty terms in writing before paying.'],
            ['Where is LUXE_HOMES located?', 'The business identifies its location as Ablekuma, Accra. Request the exact address or GhanaPost GPS location before visiting.'],
            ['Which channels are official?', 'The supplied official channels are Instagram @luxe_homes__ and phone 053 957 6025. Threads is listed as @luxe_homes__. Confirm orders and payments through channels verified directly with the business.']
        ];
        container.innerHTML = `<div class="container luxe-padded-container"><div class="section-title"><span class="section-sub-title">Before you order</span><h2>Answers for your custom furniture request</h2></div>
                <div class="accordion" id="luxe-faqs">${faqs.map((faq, index) => `<div class="accordion-item">
                    <h2 class="accordion-header"><button class="accordion-button ${index ? 'collapsed' : ''}" type="button" data-bs-toggle="collapse" data-bs-target="#luxe-faq-${index}" aria-expanded="${index ? 'false' : 'true'}">${escapeHtml(faq[0])}</button></h2>
                    <div id="luxe-faq-${index}" class="accordion-collapse collapse ${index ? '' : 'show'}" data-bs-parent="#luxe-faqs"><div class="accordion-body">${escapeHtml(faq[1])}</div></div>
                </div>`).join('')}</div><p style="margin-top:24px"><a class="btn-default btn-accent" href="/contact.html">Ask a question</a></p></div>`;
    }

    async function api(url, options = {}) {
        if (backendState === 'unavailable') throw backendUnavailableError();
        let response;
        try {
            response = await fetch(url, {
                ...options,
                headers: { 'Content-Type': 'application/json', ...(options.headers || {}) }
            });
        } catch (error) {
            backendState = 'unavailable';
            throw backendUnavailableError(error);
        }
        if (response.status >= 500) {
            backendState = 'unavailable';
            throw backendUnavailableError(new Error('The server-side API is unavailable.'));
        }
        if (!response.headers.get('content-type')?.includes('application/json')) {
            backendState = 'unavailable';
            throw backendUnavailableError();
        }
        let payload;
        try {
            payload = await response.json();
        } catch (error) {
            backendState = 'unavailable';
            throw backendUnavailableError(error);
        }
        backendState = 'available';
        if (!response.ok) throw new Error(payload.error || 'The request could not be completed.');
        return payload;
    }

    function notify(message, error = false) {
        let toast = document.querySelector('.luxe-toast');
        if (!toast) {
            toast = document.createElement('div');
            toast.className = 'luxe-toast';
            toast.setAttribute('role', 'status');
            document.body.append(toast);
        }
        toast.textContent = message;
        toast.style.background = error ? '#8b2f27' : '';
        window.setTimeout(() => toast.remove(), 3500);
    }

    function configureBrand() {
        document.documentElement.lang = 'en';
        let icon = document.querySelector('link[rel="icon"]');
        if (!icon) {
            icon = document.createElement('link');
            icon.rel = 'icon';
            document.head.append(icon);
        }
        icon.href = '/luxe-icon.svg';
        icon.type = 'image/svg+xml';
        const pageTitles = {
            'index.html': 'Custom Furniture & Interior Design in Accra | LUXE_HOMES',
            'index-2.html': 'Custom Furniture & Interior Design in Accra | LUXE_HOMES',
            'products.html': 'Shop Custom Furniture | LUXE_HOMES',
            'product-single.html': 'Custom Furniture | LUXE_HOMES',
            'custom-furniture.html': 'Custom Furniture in Accra | LUXE_HOMES',
            'projects.html': 'Furniture Inspiration | LUXE_HOMES',
            'about.html': 'About LUXE_HOMES',
            'contact.html': 'Contact LUXE_HOMES',
            'faqs.html': 'Custom Furniture FAQs | LUXE_HOMES',
            'delivery-policy.html': 'Delivery Information | LUXE_HOMES',
            'refund-return.html': 'Refunds & Repairs | LUXE_HOMES',
            'cancellation-policy.html': 'Order Changes & Cancellations | LUXE_HOMES',
            'privacy-policy.html': 'Privacy Notice | LUXE_HOMES',
            'term-condition.html': 'Terms of Service | LUXE_HOMES',
            'account-wishlist.html': 'Saved Furniture | LUXE_HOMES',
            'saved-items.html': 'Saved Furniture | LUXE_HOMES',
            'cart.html': 'Quote Basket | LUXE_HOMES',
            'checkout.html': 'Request a Quote | LUXE_HOMES',
            'order-received.html': 'Quote Status | LUXE_HOMES',
            'admin.html': 'Quote Administration | LUXE_HOMES'
        };
        const title = pageTitles[file] || `${document.querySelector('.page-header h1')?.textContent.trim() || 'LUXE_HOMES'} | LUXE_HOMES`;
        setPageMetadata(title, brandDescription);
        if (['admin.html', 'saved-items.html', 'cart.html', 'checkout.html', 'order-received.html', '404.html'].includes(file)) {
            setMetaContent('meta[name="robots"]', 'name', 'robots', 'noindex, nofollow');
        }
        const pageHeadings = {
            'products.html': 'Custom Furniture',
            'custom-furniture.html': 'Custom Furniture',
            'projects.html': 'Projects & Inspiration',
            'saved-items.html': 'Saved Items',
            'cart.html': 'Quote Basket',
            'checkout.html': 'Request a Quote',
            'order-received.html': 'Quote Status',
            'contact.html': 'Contact LUXE_HOMES',
            'about.html': 'About LUXE_HOMES',
            'faqs.html': 'Custom Furniture FAQs',
            '404.html': 'Page not found'
        };
        if (pageHeadings[file]) setPageHeading(pageHeadings[file]);
        const home = file === 'index.html' || file === 'index-2.html' || file === '';
        const shop = ['products.html', 'product-single.html'].includes(file);
        const custom = file === 'custom-furniture.html';
        const projects = ['projects.html', 'testimonials.html'].includes(file);
        const about = file === 'about.html';
        const contact = ['contact.html', 'faqs.html'].includes(file);
        const navLink = (href, label, active, key) =>
            `<a href="${href}"${active ? ' aria-current="page"' : ''}${key ? ` data-nav="${key}"` : ''}>${label}</a>`;
        const header = document.querySelector('header');
        if (header) {
            header.className = 'luxe-site-header';
            header.innerHTML = `<div class="luxe-announcement">Made to order · Ablekuma, Accra · Delivery available at a fee</div>
                <div class="luxe-header-inner">
                    <a class="luxe-brand" href="/" aria-label="LUXE_HOMES home"><img src="/luxe-mark.svg" alt="LUXE_HOMES"></a>
                    <button class="luxe-menu-toggle" type="button" aria-expanded="false" aria-controls="luxe-primary-nav">
                        <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M3 6h18M3 12h18M3 18h18"/></svg><span class="luxe-visually-hidden">Open navigation</span>
                    </button>
                    <nav class="luxe-primary-nav" id="luxe-primary-nav" aria-label="Main navigation">
                        <ul>
                            <li>${navLink('/', 'Home', home, 'home')}</li>
                            <li>${navLink('/products.html', 'Shop', shop, 'shop')}</li>
                            <li class="luxe-collection-menu"><details><summary>Collections<svg viewBox="0 0 16 16" aria-hidden="true" focusable="false"><path d="m3 6 5 5 5-5"/></svg></summary>
                                <ul class="luxe-dropdown-panel">
                                    <li><a href="/products.html?category=Living%20Room">Living room</a></li>
                                    <li><a href="/products.html?category=Bedroom">Bedroom</a></li>
                                    <li><a href="/products.html?category=Dining">Dining</a></li>
                                    <li><a href="/products.html?category=Storage">Storage & built-ins</a></li>
                                </ul></details></li>
                            <li>${navLink('/custom-furniture.html', 'Custom Furniture', custom, 'custom')}</li>
                            <li>${navLink('/projects.html', 'Projects', projects, 'projects')}</li>
                            <li>${navLink('/about.html', 'About', about, 'about')}</li>
                            <li>${navLink('/contact.html', 'Contact', contact, 'contact')}</li>
                        </ul>
                    </nav>
                    <div class="luxe-header-actions">
                        <button class="luxe-icon-button" type="button" data-open-search aria-haspopup="dialog" aria-controls="luxe-search-dialog" aria-label="Search furniture">
                            <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><circle cx="10.8" cy="10.8" r="6.8"/><path d="m16 16 5 5"/></svg>
                        </button>
                        <a class="luxe-icon-button" href="/saved-items.html" aria-label="Saved items">
                            <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M20.8 8.7c0 5-8.8 11-8.8 11s-8.8-6-8.8-11a4.7 4.7 0 0 1 8.8-2.2 4.7 4.7 0 0 1 8.8 2.2Z"/></svg>
                        </a>
                        <a class="luxe-icon-button" href="/cart.html" aria-label="Quote basket">
                            <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M3 4h2l2.2 11.2a2 2 0 0 0 2 1.6h8.9a2 2 0 0 0 1.9-1.4L22 8H6"/><circle cx="10" cy="21" r="1"/><circle cx="18" cy="21" r="1"/></svg>
                        </a>
                        <a class="luxe-call-link" href="tel:${phone}">Call <span>053 957 6025</span></a>
                    </div>
                </div>
                <button class="luxe-nav-backdrop" type="button" aria-label="Close navigation" hidden></button>
                <dialog class="luxe-search-dialog" id="luxe-search-dialog" aria-labelledby="luxe-search-title">
                    <div class="luxe-search-heading"><h2 id="luxe-search-title">Find furniture</h2><button type="button" data-close-search aria-label="Close search">×</button></div>
                    <form id="luxe-search-form" role="search"><label class="luxe-visually-hidden" for="luxe-search-input">Search furniture</label>
                        <input id="luxe-search-input" type="search" name="q" placeholder="Sofa, dining, bedroom…" autocomplete="off">
                        <button type="submit">Search</button></form>
                </dialog>`;
        }

        const footer = document.querySelector('footer');
        if (footer) {
            footer.className = 'luxe-site-footer';
            footer.innerHTML = `<div class="luxe-footer-inner">
                <div class="luxe-footer-brand"><a href="/" aria-label="LUXE_HOMES home"><img src="/luxe-mark.svg" alt="LUXE_HOMES"></a>
                    <p>Custom furniture and interior design, tailored to your space.</p>
                    <a href="https://www.instagram.com/luxe_homes__/" target="_blank" rel="noopener">Instagram</a>
                    <a href="https://www.threads.net/@luxe_homes__" target="_blank" rel="noopener">Threads</a></div>
                <div><h2>Explore</h2><a href="/products.html">Shop furniture</a><a href="/custom-furniture.html">Custom furniture</a><a href="/projects.html">Projects & inspiration</a><a href="/about.html">About</a></div>
                <div><h2>Information</h2><a href="/faqs.html">FAQs</a><a href="/delivery-policy.html">Delivery information</a><a href="/refund-return.html">Refunds & repairs</a><a href="/cancellation-policy.html">Changes & cancellations</a><a href="/privacy-policy.html">Privacy notice</a><a href="/term-condition.html">Terms of service</a></div>
                <div><h2>Get in touch</h2><p>Ablekuma, Accra, Ghana</p><a href="tel:${phone}">053 957 6025</a><a href="/contact.html">Send an enquiry</a><p>Delivery is available at a fee. Confirm timing and costs in your quote.</p></div>
            </div><div class="luxe-footer-bottom"><span>© ${new Date().getFullYear()} LUXE_HOMES</span><a href="/saved-items.html">Saved items</a><a href="/cart.html">Quote basket</a></div>`;
        }
        document.querySelectorAll('.product-single-payment-method, .footer-payment-options, #newslettersForm').forEach(element => element.remove());
        document.querySelector('.topbar')?.remove();

        const nav = document.querySelector('#luxe-primary-nav');
        const toggle = document.querySelector('.luxe-menu-toggle');
        const backdrop = document.querySelector('.luxe-nav-backdrop');
        const searchDialog = document.querySelector('#luxe-search-dialog');
        const closeMobileNav = returnFocus => {
            nav?.classList.remove('is-open');
            toggle?.setAttribute('aria-expanded', 'false');
            toggle?.querySelector('.luxe-visually-hidden')?.replaceChildren('Open navigation');
            backdrop?.setAttribute('hidden', '');
            document.body.classList.remove('luxe-nav-lock');
            if (returnFocus) toggle?.focus();
        };
        toggle?.addEventListener('click', () => {
            const opening = toggle.getAttribute('aria-expanded') !== 'true';
            toggle.setAttribute('aria-expanded', String(opening));
            toggle.querySelector('.luxe-visually-hidden').textContent = opening ? 'Close navigation' : 'Open navigation';
            nav?.classList.toggle('is-open', opening);
            backdrop?.toggleAttribute('hidden', !opening);
            document.body.classList.toggle('luxe-nav-lock', opening);
            if (opening) nav?.querySelector('a, summary')?.focus();
        });
        backdrop?.addEventListener('click', () => closeMobileNav(true));
        nav?.querySelectorAll('a').forEach(link => link.addEventListener('click', () => closeMobileNav(false)));
        nav?.querySelectorAll('details').forEach(details => {
            let closeTimer;
            details.addEventListener('pointerenter', () => {
                if (window.matchMedia('(min-width: 992px)').matches) {
                    window.clearTimeout(closeTimer);
                    details.open = true;
                }
            });
            details.addEventListener('pointerleave', () => {
                if (window.matchMedia('(min-width: 992px)').matches) {
                    closeTimer = window.setTimeout(() => {
                        if (!details.contains(document.activeElement)) details.open = false;
                    }, 120);
                }
            });
        });
        document.addEventListener('click', event => {
            if (nav && !nav.contains(event.target) && !event.target.closest('.luxe-menu-toggle')) {
                nav.querySelectorAll('details[open]').forEach(details => { details.open = false; });
            }
        });
        document.addEventListener('keydown', event => {
            if (event.key === 'Escape') {
                if (searchDialog?.open) searchDialog.close();
                const openDetails = nav?.querySelectorAll('details[open]') || [];
                openDetails.forEach(details => { details.open = false; });
                if (toggle?.getAttribute('aria-expanded') === 'true') closeMobileNav(true);
            }
            if (event.key === 'Tab' && toggle?.getAttribute('aria-expanded') === 'true') {
                const focusable = [toggle, ...nav.querySelectorAll('a, summary')]
                    .filter(element => element.getClientRects().length > 0);
                const first = focusable[0];
                const last = focusable[focusable.length - 1];
                if (event.shiftKey && document.activeElement === first) {
                    event.preventDefault();
                    last.focus();
                } else if (!event.shiftKey && document.activeElement === last) {
                    event.preventDefault();
                    first.focus();
                }
            }
        });
        window.addEventListener('resize', () => {
            if (window.matchMedia('(min-width: 992px)').matches && toggle?.getAttribute('aria-expanded') === 'true') closeMobileNav(false);
        });
    }

    function productCard(product) {
        const productUrl = `/product-single.html?slug=${encodeURIComponent(product.slug)}`;
        return `<div class="product-item luxe-product-card" data-product-id="${escapeHtml(product.id)}">
            <div class="product-item-header">
                <div class="product-item-image"><a href="${productUrl}"><figure><img src="/images/${escapeHtml(product.image)}" alt="${escapeHtml(product.name)}" loading="lazy"></figure></a></div>
                <div class="product-item-action"><ul>
                    <li><button type="button" class="luxe-favorite" data-product-id="${escapeHtml(product.id)}" aria-label="Save ${escapeHtml(product.name)} to favorites"><img src="/images/icon-wishlist-primary.svg" alt=""></button></li>
                    <li><button type="button" class="luxe-add-cart" data-product-id="${escapeHtml(product.id)}" aria-label="Add ${escapeHtml(product.name)} to quote cart"><img src="/images/icon-cart-primary.svg" alt=""></button></li>
                </ul></div>
            </div>
            <div class="product-item-body"><div class="product-item-content">
                <h2 class="product-item-title"><a href="${productUrl}">${escapeHtml(product.name)}</a></h2>
                <span class="luxe-product-meta">${escapeHtml(product.category)} · Made to order</span>
            </div><div class="product-item-price"><h3>Request a Quote</h3></div></div>
        </div>`;
    }

    function normalizeCategory(value) {
        const category = value.trim().replace(/_/g, ' ');
        return categoryAliases[category.toLocaleLowerCase()] ||
            productCategories.find(item => item.toLocaleLowerCase() === category.toLocaleLowerCase()) ||
            category;
    }

    async function getProducts(query = '') {
        try {
            return await api(`/api/products${query}`);
        } catch (error) {
            if (!isBackendUnavailable(error)) throw error;
            const params = new URLSearchParams(query);
            const categories = [...params.getAll('category'), ...params.getAll('categories')]
                .flatMap(value => value.split(','))
                .map(normalizeCategory);
            const search = (params.get('q') || params.get('search') || '')
                .normalize('NFD')
                .replace(/\p{Diacritic}/gu, '')
                .toLocaleLowerCase()
                .trim();
            const synonyms = { sofas: 'sofa', couches: 'couch', tables: 'dining', beds: 'bed', chairs: 'chair', wardrobes: 'wardrobe', cupboards: 'storage', cabinets: 'storage' };
            const terms = search.split(/\s+/).filter(Boolean).map(term => synonyms[term] || term);
            return localCatalog.filter(product => {
                if (categories.length && !categories.some(category => product.category.toLocaleLowerCase() === category.toLocaleLowerCase())) return false;
                const searchable = `${product.name} ${product.slug} ${product.category} ${product.description}`
                    .normalize('NFD')
                    .replace(/\p{Diacritic}/gu, '')
                    .toLocaleLowerCase();
                return terms.every(term => searchable.includes(term));
            });
        }
    }

    async function renderProductList() {
        const grid = document.querySelector('.page-products .product-item-list');
        if (!grid) return;

        const params = new URLSearchParams(location.search);
        const selectedCategories = [...new Set(
            params.getAll('category').flatMap(value => value.split(','))
                .map(value => value.trim())
                .filter(Boolean)
                .map(normalizeCategory)
        )];
        const search = (params.get('q') || params.get('search') || '').trim();
        const sort = catalogSorts.includes(params.get('sort')) ? params.get('sort') : 'featured';
        const requestId = ++catalogRequest;
        const restoreSearchFocus = document.activeElement?.id === 'luxe-catalog-query';
        const searchSelection = restoreSearchFocus
            ? [document.activeElement.selectionStart, document.activeElement.selectionEnd]
            : null;

        try {
            const query = new URLSearchParams();
            if (selectedCategories.length) query.set('categories', selectedCategories.join(','));
            if (search) query.set('q', search);
            let products = await getProducts(`?${query}`);
            if (requestId !== catalogRequest) return;

            if (sort === 'name-asc') products.sort((a, b) => a.name.localeCompare(b.name));
            if (sort === 'name-desc') products.sort((a, b) => b.name.localeCompare(a.name));
            if (sort === 'category') products.sort((a, b) =>
                a.category.localeCompare(b.category) || a.name.localeCompare(b.name)
            );
            if (sort === 'featured' && search) {
                const normalizedSearch = search.toLocaleLowerCase();
                products.sort((a, b) => {
                    const score = product => product.name.toLocaleLowerCase().startsWith(normalizedSearch) ? 0
                        : product.name.toLocaleLowerCase().includes(normalizedSearch) ? 1 : 2;
                    return score(a) - score(b) || a.name.localeCompare(b.name);
                });
            }

            grid.innerHTML = products.length ? products.map(productCard).join('') :
                `<div class="luxe-empty" role="status"><h2>No matching furniture found</h2><p>Try a different search or remove a filter.</p><button class="btn-default btn-accent" type="button" data-clear-catalog>Clear filters</button></div>`;
            grid.querySelector('[data-clear-catalog]')?.addEventListener('click', () =>
                updateCatalogUrl({ categories: [], search: '', sort: 'featured' })
            );

            const heading = document.querySelector('.product-item-list-box .product-category-filter-title h2');
            if (heading) heading.textContent = `${products.length} ${products.length === 1 ? 'design' : 'designs'} found`;
            const pageTitle = search
                ? `Search: ${search}`
                : selectedCategories.length === 1
                    ? `${selectedCategories[0]} Furniture`
                    : selectedCategories.length ? 'Filtered Furniture' : 'Custom Furniture';
            setPageHeading(pageTitle);
            setPageMetadata(`${pageTitle} | LUXE_HOMES`, brandDescription);

            const resultInfo = document.querySelector('.product-category-result-info');
            if (resultInfo) {
                resultInfo.innerHTML = `<span class="luxe-result-count" aria-live="polite">${products.length} ${products.length === 1 ? 'item' : 'items'}</span>
                    <label class="luxe-sort-control" for="sorting_list">Sort by
                        <select name="sorting_list" class="form-control form-select" id="sorting_list">
                            <option value="featured">Recommended</option>
                            <option value="name-asc">Name: A to Z</option>
                            <option value="name-desc">Name: Z to A</option>
                            <option value="category">Room</option>
                        </select>
                    </label>
                    <button class="luxe-filter-toggle" type="button" aria-expanded="false" aria-controls="luxe-filter-panel">Filters</button>`;
                resultInfo.querySelector('#sorting_list').value = sort;
            }

            const pagination = document.querySelector('.product-category-result-pagination');
            if (pagination) pagination.remove();
            document.querySelector('.product-learn-more-btn')?.remove();
            const filters = document.querySelector('.product-category-item-list');
            if (filters) {
                filters.id = 'luxe-filter-panel';
                filters.innerHTML = `<div class="luxe-filter-panel-heading"><h2>Filter furniture</h2><button type="button" class="luxe-filter-close" aria-label="Close filters">×</button></div>
                    <form id="luxe-catalog-search" role="search">
                        <label for="luxe-catalog-query">Search catalogue</label>
                        <div class="luxe-filter-search"><input id="luxe-catalog-query" name="q" type="search" value="${escapeHtml(search)}" placeholder="Sofa, dining, bedroom…" autocomplete="off">
                        <button type="submit">Search</button></div>
                    </form>
                    <fieldset class="luxe-category-filter"><legend>Room / category</legend>
                        ${productCategories.map(name => `<label><input type="checkbox" name="category" value="${escapeHtml(name)}" ${selectedCategories.includes(name) ? 'checked' : ''}><span>${escapeHtml(name)}</span></label>`).join('')}
                    </fieldset>
                    <div class="luxe-active-filters" aria-live="polite">${[
                        ...selectedCategories.map(category => `<button type="button" class="luxe-filter-chip" data-clear-category="${escapeHtml(category)}">${escapeHtml(category)} <span aria-hidden="true">×</span></button>`),
                        ...(search ? [`<button type="button" class="luxe-filter-chip" data-clear-search>Search: ${escapeHtml(search)} <span aria-hidden="true">×</span></button>`] : [])
                    ].join('')}</div>
                    <button type="button" class="luxe-clear-filters" data-clear-catalog>Clear all filters</button>
                    <p class="luxe-product-meta">Furniture names and catalogue images are illustrative starting points, not confirmed active inventory or specifications. Each request is quoted to your selected dimensions and finish.</p>`;

                const catalogForm = filters.querySelector('#luxe-catalog-search');
                const searchField = catalogForm.elements.q;
                catalogForm.addEventListener('submit', event => {
                    event.preventDefault();
                    updateCatalogUrl({ search: searchField.value.trim() });
                });
                searchField.addEventListener('input', () => {
                    window.clearTimeout(searchDebounce);
                    searchDebounce = window.setTimeout(() => updateCatalogUrl({ search: searchField.value.trim() }, true), 300);
                });
                filters.querySelectorAll('input[name="category"]').forEach(input => {
                    input.addEventListener('change', () => {
                        const categories = Array.from(filters.querySelectorAll('input[name="category"]:checked'), item => item.value);
                        updateCatalogUrl({ categories });
                    });
                });
                filters.querySelectorAll('[data-clear-category]').forEach(button => {
                    button.addEventListener('click', () => updateCatalogUrl({
                        categories: selectedCategories.filter(category => category !== button.dataset.clearCategory)
                    }));
                });
                filters.querySelector('[data-clear-search]')?.addEventListener('click', () => updateCatalogUrl({ search: '' }));
                filters.querySelectorAll('[data-clear-catalog]').forEach(button => {
                    button.addEventListener('click', () => updateCatalogUrl({ categories: [], search: '', sort: 'featured' }));
                });
                filters.querySelector('.luxe-filter-close')?.addEventListener('click', closeFilterPanel);
            }

            resultInfo?.querySelector('#sorting_list')?.addEventListener('change', event => updateCatalogUrl({ sort: event.target.value }));
            const filterToggle = resultInfo?.querySelector('.luxe-filter-toggle');
            filterToggle?.setAttribute('aria-expanded', String(Boolean(document.querySelector('.page-single-sidebar')?.classList.contains('luxe-filter-open'))));
            filterToggle?.addEventListener('click', openFilterPanel);
            if (restoreSearchFocus && searchSelection) {
                const nextSearchField = document.querySelector('#luxe-catalog-query');
                nextSearchField?.focus();
                nextSearchField?.setSelectionRange(...searchSelection);
            }
        } catch (error) {
            if (requestId !== catalogRequest) return;
            grid.innerHTML = `<div class="luxe-empty"><h2>Furniture could not be loaded</h2><p>Please try again or call <a href="tel:${phone}">053 957 6025</a> for help.</p></div>`;
        }
    }

    function updateCatalogUrl({ categories, search, sort } = {}, replace = false) {
        window.clearTimeout(searchDebounce);
        const params = new URLSearchParams(location.search);
        if (categories !== undefined) {
            params.delete('category');
            params.delete('categories');
            categories.forEach(category => params.append('category', category));
        }
        if (search !== undefined) {
            params.delete('q');
            params.delete('search');
            if (search) params.set('q', search);
        }
        if (sort !== undefined) {
            if (sort === 'featured') params.delete('sort');
            else params.set('sort', sort);
        }
        const query = params.toString();
        const url = `${location.pathname}${query ? `?${query}` : ''}`;
        history[replace ? 'replaceState' : 'pushState']({}, '', url);
        renderProductList();
    }

    function openFilterPanel() {
        const sidebar = document.querySelector('.page-single-sidebar');
        if (!sidebar) return;
        sidebar.classList.add('luxe-filter-open');
        document.body.classList.add('luxe-filter-lock');
        document.querySelector('.luxe-filter-toggle')?.setAttribute('aria-expanded', 'true');
    }

    function closeFilterPanel() {
        document.querySelector('.page-single-sidebar')?.classList.remove('luxe-filter-open');
        document.body.classList.remove('luxe-filter-lock');
        document.querySelector('.luxe-filter-toggle')?.setAttribute('aria-expanded', 'false');
    }

    async function loadFavorites() {
        try {
            return await api(`/api/favorites/${visitorId}`);
        } catch (error) {
            if (!isBackendUnavailable(error)) throw error;
            const savedIds = new Set(readLocalList(localFavoritesKey));
            return localCatalog.filter(product => savedIds.has(product.id));
        }
    }

    async function saveFavorite(id) {
        try {
            return await api(`/api/favorites/${visitorId}/${encodeURIComponent(id)}/toggle`, { method: 'POST', body: '{}' });
        } catch (error) {
            if (!isBackendUnavailable(error)) throw error;
            const savedIds = new Set(readLocalList(localFavoritesKey));
            const favorite = !savedIds.has(id);
            if (favorite) savedIds.add(id);
            else savedIds.delete(id);
            writeLocalList(localFavoritesKey, [...savedIds]);
            return { favorite };
        }
    }

    async function loadCart() {
        try {
            return await api(`/api/cart/${visitorId}`);
        } catch (error) {
            if (!isBackendUnavailable(error)) throw error;
            return readLocalList(localCartKey).flatMap(item => {
                const product = localCatalog.find(candidate => candidate.id === item.id);
                return product ? [{ ...product, quantity: Math.max(1, Math.min(20, Number(item.quantity) || 1)) }] : [];
            });
        }
    }

    async function setCart(items) {
        try {
            return await api(`/api/cart/${visitorId}`, { method: 'PUT', body: JSON.stringify({ items }) });
        } catch (error) {
            if (!isBackendUnavailable(error)) throw error;
            const cart = items.flatMap(item => {
                const id = item.productId || item.id;
                const product = localCatalog.find(candidate => candidate.id === id);
                return product ? [{ id, quantity: Math.max(1, Math.min(20, Number(item.quantity) || 1)) }] : [];
            });
            writeLocalList(localCartKey, cart);
            return cart;
        }
    }

    async function addCartItem(id, quantity = 1) {
        const items = await loadCart();
        const current = items.find(item => item.id === id);
        if (current) current.quantity = Math.min(20, current.quantity + quantity);
        else items.push({ id, quantity });
        await setCart(items.map(item => ({ productId: item.id, quantity: item.quantity })));
        notify('Added to your quote cart.');
    }

    async function renderHome() {
        const productsGrid = document.querySelector('.our-products .product-item-list');
        if (productsGrid) {
            try {
                const products = await getProducts();
                productsGrid.innerHTML = products.slice(0, 4).map(productCard).join('');
                const note = document.createElement('p');
                note.className = 'luxe-product-meta';
                note.textContent = 'Catalogue photographs are illustrative. Confirm exact specifications and pricing in your quote.';
                productsGrid.before(note);
            } catch (error) {
                productsGrid.innerHTML = `<div class="luxe-empty">${escapeHtml(error.message)}</div>`;
            }
        }
        document.querySelectorAll('.our-categories .category-item').forEach((item, index) => {
            const names = ['Living Room', 'Bedroom', 'Dining', 'Storage', 'Interior Projects'];
            const link = item.querySelector('.category-item-content a');
            if (link) {
                const category = names[index];
                link.textContent = category ? `${category} Furniture` : 'Plan a custom piece';
                link.href = category
                    ? `/products.html?category=${encodeURIComponent(category)}`
                    : '/custom-furniture.html';
            }
            const count = item.querySelector('.category-item-info p');
            if (count) count.textContent = 'Made to order';
        });
        document.querySelectorAll('.product-offer-item').forEach((item, index) => {
            const copy = [
                ['Furniture made to measure', 'Share the dimensions and finish you have in mind.'],
                ['Designed for your room', 'Tell us about the space and how you want to use it.'],
                ['A quote for your project', 'Specifications and pricing are confirmed individually.']
            ][index % 3];
            item.className = 'luxe-promo-card';
            item.innerHTML = `<span>Made to order</span><h3>${copy[0]}</h3><p>${copy[1]}</p><a href="/custom-furniture.html">Plan a custom piece</a>`;
        });
        const hero = document.querySelector('.hero .section-title h1');
        if (hero) hero.textContent = 'Furniture Made For Your Space';
        const heroTag = document.querySelector('.hero .section-sub-title');
        if (heroTag) heroTag.textContent = 'Custom Furniture · Ablekuma, Accra';
        const heroButton = document.querySelector('.hero .hero-content-btn a');
        if (heroButton) heroButton.textContent = 'Explore Our Furniture';
        document.querySelectorAll('.our-testimonials').forEach(section => {
            section.innerHTML = `<div class="container"><div class="section-title section-title-center">
                <span class="section-sub-title">Made to order in Accra</span>
                <h2>Designed around your room, style and dimensions.</h2>
                <p>Share your idea and reference images with LUXE_HOMES for a tailored conversation and quote.</p>
                <a class="btn-default btn-highlighted" href="contact.html">Start a conversation</a>
            </div></div>`;
        });
        document.querySelectorAll('.our-arrivals').forEach(section => {
            section.innerHTML = `<div class="container"><div class="luxe-inspiration-panel">
                <p class="luxe-eyebrow">Made to order · Ablekuma, Accra</p>
                <h2>Furniture shaped around your space</h2>
                <p>Discuss dimensions, finishes and delivery in a tailored quote. The supplied 10–28 day production estimate should be reconfirmed for each order.</p>
                <a class="btn-default btn-accent" href="/custom-furniture.html">Explore custom furniture</a>
            </div></div>`;
        });
        document.querySelectorAll('.our-best-seller').forEach(section => {
            section.innerHTML = `<div class="container"><div class="luxe-inspiration-panel">
                <p class="luxe-eyebrow">Made for your home</p><h2>Start with a furniture idea</h2>
                <p>Browse the quote-first catalogue, or tell us about a piece that needs to be made around your room.</p>
                <div class="luxe-action-row"><a class="btn-default btn-accent" href="/products.html">Browse furniture</a><a class="btn-default" href="/custom-furniture.html">Request a tailored quote</a></div>
            </div></div>`;
        });
        document.querySelectorAll('.our-blog').forEach(section => {
            section.innerHTML = `<div class="container"><div class="section-title section-title-center">
                <span class="section-sub-title">Start with your space</span>
                <h2>Have a piece in mind?</h2>
                <p>Share your room dimensions, preferred finish and reference details to begin a custom furniture conversation.</p>
                <div class="luxe-action-row" style="justify-content:center"><a class="btn-default btn-accent" href="/custom-furniture.html">Plan a custom piece</a>
                <a class="btn-default" href="/projects.html">Furniture inspiration</a></div>
            </div></div>`;
        });
    }

    function renderCustomFurniture() {
        const container = document.querySelector('[data-luxe-page="custom-furniture"]');
        if (!container) return;
        container.innerHTML = `<section class="luxe-content-section"><div class="luxe-content-narrow">
            <p class="luxe-eyebrow">Made for your space · Ablekuma, Accra</p>
            <h2>Custom furniture, shaped around your room.</h2>
            <p>Tell us what you need, where it will go and what you have in mind. LUXE_HOMES will review the details and confirm specifications and pricing before you commit.</p>
            <div class="luxe-info-grid"><article><h2>1. Share your idea</h2><p>Describe the furniture, room, preferred style and any reference details.</p></article>
                <article><h2>2. Confirm measurements</h2><p>Add width, depth and height if you know them. We can discuss any missing measurements with you.</p></article>
                <article><h2>3. Review a written quote</h2><p>Price, finish, production estimate, delivery fee and payment terms are confirmed for your request.</p></article></div>
            <p class="luxe-notice">The supplied business profile states a typical 10–28 day production period. Confirm the current estimate for your order in writing. Delivery is available at a fee.</p>
            <h2>Request a tailored quote</h2><p>Reference images are not uploaded by this form. Please describe them here, then share files directly with LUXE_HOMES by phone or Instagram if needed.</p>
            ${quoteFormMarkup()}
        </div></section>`;
        bindQuoteForm();
    }

    function renderContact() {
        if (file !== 'contact.html') return;
        setPageHeading('Contact LUXE_HOMES');
        replacePageContent(`<section class="luxe-content-section"><div class="luxe-content-narrow">
            <p class="luxe-eyebrow">Ablekuma, Accra · Ghana</p><h2>Tell us what you have in mind.</h2>
            <div class="luxe-contact-layout">
                <div class="luxe-contact-details"><h2>Contact details</h2>
                    <p><strong>Phone</strong><br><a href="tel:${phone}">053 957 6025</a></p>
                    <p><strong>Location</strong><br>Ablekuma, Accra, Ghana. Ask for the confirmed visit location before travelling.</p>
                    <p><strong>Social</strong><br><a href="https://www.instagram.com/luxe_homes__/" target="_blank" rel="noopener">Instagram @luxe_homes__</a><br>
                    <a href="https://www.threads.net/@luxe_homes__" target="_blank" rel="noopener">Threads @luxe_homes__</a></p>
                    <p>Enquiries are stored for LUXE_HOMES to review in the private admin page. Email notifications are not configured, so call for urgent requests.</p>
                </div>
                <form id="contactForm" class="luxe-form-grid">
                    <div class="luxe-form-field"><label for="contact-fname">First name *</label><input id="contact-fname" name="fname" autocomplete="given-name" required maxlength="100"></div>
                    <div class="luxe-form-field"><label for="contact-lname">Last name</label><input id="contact-lname" name="lname" autocomplete="family-name" maxlength="100"></div>
                    <div class="luxe-form-field"><label for="contact-email">Email *</label><input id="contact-email" name="email" type="email" autocomplete="email" required maxlength="254"></div>
                    <div class="luxe-form-field"><label for="contact-phone">Phone (optional)</label><input id="contact-phone" name="phone" type="tel" autocomplete="tel" maxlength="40"></div>
                    <div class="luxe-form-field full"><label for="contact-message">How can we help? *</label><textarea id="contact-message" name="message" required maxlength="3000"></textarea></div>
                    <div class="luxe-form-field full"><button class="btn-default btn-accent" type="submit">Send enquiry</button><p id="msgSubmit" class="luxe-status" role="status" aria-live="polite"></p></div>
                </form>
            </div>
        </div></section>`);
    }

    function renderProjects() {
        const container = document.querySelector('[data-luxe-page="projects"]');
        if (!container) return;
        container.innerHTML = `<section class="luxe-content-section"><div class="luxe-content-narrow">
            <p class="luxe-eyebrow">Furniture inspiration</p><h2>Projects & inspiration</h2>
            <p>We are preparing a gallery of completed LUXE_HOMES work with the business owner’s approval. The existing theme photographs are illustrative only and are not represented as client projects.</p>
            <div class="luxe-info-grid"><a href="/products.html?category=Living%20Room"><h2>Living spaces</h2><p>Explore made-to-order living room furniture.</p></a>
                <a href="/products.html?category=Bedroom"><h2>Bedrooms</h2><p>Browse bedroom furniture ideas.</p></a>
                <a href="/products.html?category=Dining"><h2>Dining</h2><p>See dining furniture options.</p></a>
                <a href="/products.html?category=Storage"><h2>Storage & built-ins</h2><p>Discuss furniture designed around your available space.</p></a></div>
            <a class="btn-default btn-accent" href="/custom-furniture.html">Discuss a custom piece</a>
        </div></section>`;
    }

    function renderNotFound() {
        if (file !== '404.html') return;
        setPageHeading('Page not found');
        replacePageContent(`<section class="luxe-content-section"><div class="luxe-content-narrow luxe-message">
            <p class="luxe-eyebrow">404 · LUXE_HOMES</p><h2>We could not find that page.</h2>
            <p>The link may be out of date. Browse the furniture collection or contact us for help.</p>
            <div class="luxe-action-row"><a class="btn-default btn-accent" href="/">Home</a><a class="btn-default" href="/products.html">Shop furniture</a><a class="btn-default" href="/contact.html">Contact</a></div>
        </div></section>`);
    }

    async function renderProduct() {
        const container = document.querySelector('.page-product-single-content');
        if (!container) return;
        const slug = new URLSearchParams(location.search).get('slug') || 'made-to-measure-sofa';
        try {
            let product;
            try {
                product = await api(`/api/products/${encodeURIComponent(slug)}`);
            } catch (error) {
                if (!isBackendUnavailable(error)) throw error;
                product = localCatalog.find(item => item.slug === slug);
                if (!product) throw new Error('Furniture item not found.');
            }
            container.innerHTML = `<div class="product-single-breadcrumb-list"><nav><ol class="breadcrumb">
                <li class="breadcrumb-item"><a href="/">Home</a></li><li class="breadcrumb-item"><a href="/products.html">Furniture</a></li>
                <li class="breadcrumb-item active">${escapeHtml(product.name)}</li></ol></nav></div>
                <div class="product-single-info-box">
                    <div class="product-single-image-box"><div class="product-single-image-item"><div class="swiper-wrapper"><div class="swiper-slide"><figure><img src="/images/${escapeHtml(product.image)}" alt="${escapeHtml(product.name)}"></figure></div></div></div></div>
                    <div class="product-single-info-content">
                        <div class="product-single-title"><h1>${escapeHtml(product.name)}</h1><span>${escapeHtml(product.category)}</span></div>
                        <div class="product-single-description"><p>${escapeHtml(product.description)}</p><p>Catalogue image and item name are illustrative starting points, not confirmation of current inventory or specifications. Dimensions, materials, finish, production timing and delivery costs are confirmed in your quote.</p></div>
                        <div class="product-single-price"><h2>Request a Quote</h2><span>No unverified catalogue pricing</span></div>
                        <div class="product-single-content-body"><div class="qty-box"><button type="button" class="qty-btn minus" aria-label="Decrease quantity">−</button><input type="number" class="qty-input" value="1" min="1" max="20"><button type="button" class="qty-btn plus" aria-label="Increase quantity">+</button></div>
                            <div class="product-single-content-btn"><button type="button" class="btn-default btn-accent luxe-add-cart" data-product-id="${escapeHtml(product.id)}">Add to Quote Cart</button></div>
                            <div class="product-single-action"><button type="button" class="btn-default luxe-favorite" data-product-id="${escapeHtml(product.id)}">Save to Favorites</button></div>
                        </div>
                        <div class="product-single-details-list"><ul><li><span>Category:</span> ${escapeHtml(product.category)}</li><li><span>Availability:</span> Made to order</li><li><span>Lead time:</span> Confirmed with quote</li></ul></div>
                        <a class="btn-default" href="tel:${phone}">Call about this piece</a>
                    </div>
                </div>`;
            setPageHeading(product.name);
            setPageMetadata(`${product.name} | LUXE_HOMES`, product.description);
            const relatedSection = document.querySelector('.related-products');
            if (relatedSection) {
                try {
                    const relatedProducts = (await getProducts())
                        .filter(item => item.id !== product.id)
                        .sort((a, b) => Number(b.category === product.category) - Number(a.category === product.category))
                        .slice(0, 4);
                    relatedSection.innerHTML = `<div class="container">
                        <div class="section-row"><div class="section-title section-title-center">
                            <span class="section-sub-title">Made to order</span>
                            <h2>Explore more furniture</h2>
                        </div></div>
                        <div class="product-item-list luxe-related-grid">${relatedProducts.map(productCard).join('')}</div>
                    </div>`;
                    if (!relatedProducts.length) {
                        relatedSection.querySelector('.luxe-related-grid').innerHTML =
                            '<p class="luxe-product-meta">There are no other catalogue items available right now.</p>';
                    }
                } catch (error) {
                    relatedSection.innerHTML = '<div class="container"><p class="luxe-product-meta">Explore all made-to-order furniture in our <a href="/products.html">catalogue</a>.</p></div>';
                }
            }
        } catch (error) {
            container.innerHTML = `<div class="luxe-empty"><h1>Furniture item unavailable</h1><p>We could not find this item. Browse the current catalogue or call <a href="tel:${phone}">053 957 6025</a>.</p><a class="btn-default" href="/products.html">Browse furniture</a></div>`;
        }
    }

    async function renderFavorites() {
        const container = document.querySelector('.wishlist-content-box');
        if (!container) return;
        try {
            const favorites = await loadFavorites();
            container.innerHTML = favorites.length ? `<h2>Your saved furniture</h2><div class="product-item-list">${favorites.map(productCard).join('')}</div>` :
                '<div class="luxe-empty"><h2>No favorites saved yet</h2><p>Browse furniture and tap the heart to keep it here.</p><a class="btn-default" href="/products.html">Explore Furniture</a></div>';
        } catch (error) {
            container.innerHTML = `<div class="luxe-empty"><h2>Saved items could not be loaded</h2><p>Please try again or call <a href="tel:${phone}">053 957 6025</a> for help.</p></div>`;
        }
    }

    async function renderCart() {
        const container = document.querySelector('.page-cart .container');
        if (!container) return;
        try {
            const cart = await loadCart();
            container.innerHTML = `<div class="row"><div class="col-xl-8"><div class="cart-content-box">
                <h2>Your quote cart</h2><p>Prices are confirmed after we review the size, materials and finish of your request.</p>
                <div class="luxe-quote-list">${cart.length ? cart.map(item => `<div class="luxe-quote-item" data-product-id="${escapeHtml(item.id)}">
                    <img src="/images/${escapeHtml(item.image)}" alt="${escapeHtml(item.name)}">
                    <div><h3><a href="/product-single.html?slug=${encodeURIComponent(item.slug)}">${escapeHtml(item.name)}</a></h3><p>${escapeHtml(item.category)} · Quantity: ${item.quantity}</p><p class="luxe-product-meta">Quote required</p></div>
                    <button type="button" data-remove-cart="${escapeHtml(item.id)}">Remove</button>
                </div>`).join('') : '<div class="luxe-empty"><h3>Your quote cart is empty</h3><p>Add furniture you would like us to quote.</p></div>'}</div>
                <div class="luxe-action-row" style="margin-top:22px"><a class="btn-default" href="/products.html">Continue browsing</a>${cart.length ? '<a class="btn-default btn-accent" href="/checkout.html">Request a Quote</a>' : ''}</div>
                </div></div><div class="col-xl-4"><div class="order-summary-box"><h2>Quote summary</h2><p>Final prices and delivery charges are confirmed after review. Submitting a quote request does not create a payment.</p>${cart.length ? '<a class="btn-default btn-accent" href="/checkout.html">Continue to Request</a>' : ''}</div></div></div>`;
        } catch (error) {
            container.innerHTML = `<div class="luxe-empty"><h2>Your quote basket could not be loaded</h2><p>Please try again or call <a href="tel:${phone}">053 957 6025</a> for help.</p></div>`;
        }
    }

    function quoteFormMarkup() {
        return `<form id="luxe-quote-form" class="luxe-form-grid">
            <div class="luxe-form-field"><label for="quote-name">Full name *</label><input id="quote-name" name="name" required maxlength="120"></div>
            <div class="luxe-form-field"><label for="quote-email">Email *</label><input id="quote-email" name="email" type="email" required maxlength="254"></div>
            <div class="luxe-form-field"><label for="quote-phone">Phone *</label><input id="quote-phone" name="phone" type="tel" required maxlength="40"></div>
            <div class="luxe-form-field"><label for="quote-location">Your location *</label><input id="quote-location" name="location" required maxlength="160" placeholder="Area / town"></div>
            <div class="luxe-form-field"><label for="quote-type">Furniture type *</label><input id="quote-type" name="furnitureType" required maxlength="120" placeholder="e.g. sofa, wardrobe, dining set"></div>
            <div class="luxe-form-field"><label for="quote-dimensions">Preferred dimensions</label><input id="quote-dimensions" name="dimensions" maxlength="250" placeholder="Width × depth × height (if known)"></div>
            <div class="luxe-form-field"><label for="quote-finish">Colour / fabric / finish</label><input id="quote-finish" name="finish" maxlength="160"></div>
            <div class="luxe-form-field"><label for="quote-budget">Budget range (optional)</label><input id="quote-budget" name="budgetRange" maxlength="100"></div>
            <div class="luxe-form-field"><label for="quote-date">Required-by date (optional)</label><input id="quote-date" name="requiredBy" type="date"></div>
            <div class="luxe-form-field"><label for="quote-delivery">Delivery location</label><input id="quote-delivery" name="deliveryLocation" maxlength="160"></div>
            <div class="luxe-form-field full"><label for="quote-notes">Reference and additional details</label><textarea id="quote-notes" name="notes" maxlength="2000" placeholder="Describe the room, reference image, preferred materials, and anything else we should know."></textarea></div>
            <div class="luxe-form-field full"><p>After a successful submission, we will review your request and confirm a quote. If the site says it was not sent, please call LUXE_HOMES. No payment is taken at this stage.</p></div>
            <div class="luxe-form-field full"><button class="btn-default btn-accent" type="submit">Submit Quote Request</button><p class="luxe-status" aria-live="polite"></p></div>
        </form>`;
    }

    async function renderCheckout() {
        const container = document.querySelector('.page-checkout .container');
        if (!container) return;
        const cart = await loadCart().catch(() => []);
        container.innerHTML = `<div class="row"><div class="col-xl-7"><div class="checkout-form-box">
            <h2>Request your custom quote</h2><p>Share the details below. Once we receive your request, we will review the item list and contact you to confirm specifications and price.</p>${quoteFormMarkup()}
            </div></div><div class="col-xl-5"><aside class="page-single-sidebar"><div class="order-summary-box"><h2>Items to quote</h2>${cart.length ? cart.map(item => `<div class="luxe-quote-item"><img src="/images/${escapeHtml(item.image)}" alt=""><div><h3>${escapeHtml(item.name)}</h3><p>Quantity: ${item.quantity}</p></div></div>`).join('') : '<p>Your quote request can include items from the catalogue. You can also describe a new custom piece in the form.</p>'}
            <p class="luxe-product-meta">No payment is taken when submitting a quote request.</p></div></aside></div></div>`;
        bindQuoteForm();
    }

    function bindQuoteForm() {
        const form = document.querySelector('#luxe-quote-form');
        if (!form) return;
        form.addEventListener('submit', async event => {
            event.preventDefault();
            const status = form.querySelector('.luxe-status');
            const submit = form.querySelector('[type="submit"]');
            status.textContent = 'Sending your request…';
            status.dataset.state = '';
            submit.disabled = true;
            try {
                const values = Object.fromEntries(new FormData(form).entries());
                const cart = await loadCart();
                const result = await api('/api/quotes', {
                    method: 'POST',
                    body: JSON.stringify({
                        ...values,
                        items: cart.map(item => ({ productId: item.id, quantity: item.quantity }))
                    })
                });
                localStorage.setItem(`luxe_quote_token_${result.id}`, result.token);
                await setCart([]);
                location.href = `/order-received.html?quote=${encodeURIComponent(result.id)}`;
            } catch (error) {
                status.innerHTML = isBackendUnavailable(error)
                    ? `Your request has not been sent. Call <a href="tel:${phone}">053 957 6025</a> to contact LUXE_HOMES.`
                    : escapeHtml(error.message);
                status.dataset.state = 'error';
                submit.disabled = false;
            }
        });
    }

    async function renderQuoteStatus() {
        const container = document.querySelector('.page-order-receive .container') || document.querySelector('.page-order-receive');
        if (!container) return;
        const params = new URLSearchParams(location.search);
        const id = params.get('quote');
        const token = id && localStorage.getItem(`luxe_quote_token_${id}`);
        if (!id || !token) {
            container.innerHTML = '<div class="luxe-empty"><h2>Quote status</h2><p>Open the quote status link from the device used to submit your request, or contact LUXE_HOMES for assistance.</p><a class="btn-default" href="/contact.html">Contact us</a></div>';
            return;
        }
        try {
            const quote = await api(`/api/quotes/${encodeURIComponent(id)}?token=${encodeURIComponent(token)}`);
            const paid = params.get('status') === 'paid' || quote.status === 'paid';
            const approved = quote.status === 'approved';
            const amount = quote.amountPesewas == null ? '' : `GHS ${(quote.amountPesewas / 100).toFixed(2)}`;
            container.innerHTML = `<div class="luxe-message"><h2>${paid ? 'Payment confirmed' : approved ? 'Your quote is ready' : 'Quote request received'}</h2>
                <p>Reference: <strong>${escapeHtml(quote.id)}</strong></p><p>Status: <strong>${escapeHtml(quote.status)}</strong></p>
                ${approved ? `<p>Approved amount: <strong>${escapeHtml(amount)}</strong></p><p>${escapeHtml(quote.adminNote || 'Please review your approved quote before continuing to Paystack.')}</p><button class="btn-default btn-accent" type="button" id="luxe-pay-now">Continue to Paystack</button>` : ''}
                ${paid ? '<p>Your payment has been verified. Thank you for choosing LUXE_HOMES.</p>' : ''}
                ${!approved && !paid ? '<p>We will review your dimensions, finish and item list, then update this secure status page with an approved quote.</p><button class="btn-default" type="button" id="luxe-refresh-quote">Refresh quote status</button>' : ''}
                <p class="luxe-product-meta">Need to share reference images? Contact LUXE_HOMES by phone or Instagram to arrange how to send them.</p></div>`;
            document.querySelector('#luxe-refresh-quote')?.addEventListener('click', () => location.reload());
            const pay = document.querySelector('#luxe-pay-now');
            pay?.addEventListener('click', async () => {
                pay.disabled = true;
                try {
                    const result = await api(`/api/quotes/${encodeURIComponent(id)}/pay`, { method: 'POST', body: JSON.stringify({ token }) });
                    location.href = result.authorizationUrl;
                } catch (error) {
                    notify(error.message, true);
                    pay.disabled = false;
                }
            });
        } catch (error) {
            container.innerHTML = `<div class="luxe-empty"><h2>Quote status could not be loaded</h2><p>Please try again or call <a href="tel:${phone}">053 957 6025</a> for help.</p></div>`;
        }
    }

    async function bindContactForm() {
        const form = document.querySelector('#contactForm');
        if (!form) return;
        form.addEventListener('submit', async event => {
            event.preventDefault();
            const values = Object.fromEntries(new FormData(form).entries());
            const status = form.querySelector('#msgSubmit') || document.createElement('p');
            status.classList.remove('d-none');
            status.textContent = 'Sending…';
            try {
                const result = await api('/api/contact', {
                    method: 'POST',
                    body: JSON.stringify({
                        firstName: values.fname,
                        lastName: values.lname,
                        email: values.email,
                        phone: values.phone,
                        message: values.message
                    })
                });
                status.textContent = `${result.message} The site does not send an email alert yet; contact LUXE_HOMES directly if your request is urgent.`;
                status.dataset.state = 'success';
                form.reset();
            } catch (error) {
                status.innerHTML = isBackendUnavailable(error)
                    ? `Your enquiry has not been sent. Call <a href="tel:${phone}">053 957 6025</a> to contact LUXE_HOMES.`
                    : escapeHtml(error.message);
                status.dataset.state = 'error';
            }
        });
    }

    function renderAdmin() {
        const root = document.querySelector('#luxe-admin');
        if (!root) return;
        root.innerHTML = `<div class="container luxe-padded-container"><a class="luxe-brand" href="/" aria-label="LUXE_HOMES home"><img src="/luxe-mark.svg" alt="LUXE_HOMES"></a><h1>LUXE_HOMES quote admin</h1>
            <p>Admin access is protected by the server’s ADMIN_API_TOKEN. Keep the token private.</p>
            <form id="luxe-admin-login"><div class="luxe-form-field"><label for="admin-token">Admin token</label><input id="admin-token" type="password" autocomplete="current-password" required></div><button class="btn-default btn-accent" type="submit">Load quote requests</button></form>
            <p class="luxe-status" aria-live="polite"></p><div id="luxe-admin-contact-messages"></div><div id="luxe-admin-quotes"></div></div>`;
        const form = root.querySelector('#luxe-admin-login');
        const status = root.querySelector('.luxe-status');
        const messagesList = root.querySelector('#luxe-admin-contact-messages');
        const list = root.querySelector('#luxe-admin-quotes');
        form.addEventListener('submit', async event => {
            event.preventDefault();
            const token = form.querySelector('#admin-token').value;
            try {
                const authorization = { Authorization: `Bearer ${token}` };
                const [quotes, messages] = await Promise.all([
                    api('/api/admin/quotes', { headers: authorization }),
                    api('/api/admin/contact-messages', { headers: authorization })
                ]);
                sessionStorage.setItem('luxe_admin_token', token);
                status.textContent = `${quotes.length} quote request(s) · ${messages.length} contact message(s)`;
                messagesList.innerHTML = `<h2>Contact enquiries</h2>${messages.map(message => `<article class="luxe-admin-quote">
                    <h3>${escapeHtml(`${message.first_name} ${message.last_name}`.trim())}</h3>
                    <p>${escapeHtml(message.email)}${message.phone ? ` · ${escapeHtml(message.phone)}` : ''} · ${new Date(message.created_at).toLocaleString()}</p>
                    <p>${escapeHtml(message.message)}</p>
                </article>`).join('') || '<p>No contact messages yet.</p>'}`;
                list.innerHTML = quotes.map(quote => `<article class="luxe-admin-quote" data-quote-id="${escapeHtml(quote.id)}">
                    <h2>${escapeHtml(quote.name)} · ${escapeHtml(quote.furniture_type)}</h2>
                    <p>${escapeHtml(quote.email)} · ${escapeHtml(quote.phone)} · ${escapeHtml(quote.location)}</p>
                    <p>Dimensions: ${escapeHtml(quote.dimensions || 'Not supplied')} · Finish: ${escapeHtml(quote.finish || 'Not supplied')} · Delivery to: ${escapeHtml(quote.delivery_location || 'Not supplied')}</p>
                    <p>Status: <strong>${escapeHtml(quote.status)}</strong> · ${new Date(quote.created_at).toLocaleString()}</p>
                    <p>Items: ${escapeHtml(quote.items.map(item => `${item.name} × ${item.quantity}`).join(', ') || 'Custom request')}</p>
                    <p>${escapeHtml(quote.notes)}</p>
                    ${quote.status === 'pending' ? `<form class="luxe-approve-form">
                        <div class="luxe-form-field"><label>Approved total (GHS)</label><input name="amount" type="number" min="1" step="0.01" required></div>
                        <div class="luxe-form-field"><label>Quote note</label><textarea name="note"></textarea></div>
                        <button class="btn-default btn-accent" type="submit">Approve quote</button>
                    </form>` : `<p>Approved amount: GHS ${quote.amount_pesewas == null ? '—' : (quote.amount_pesewas / 100).toFixed(2)} ${quote.admin_note ? `· ${escapeHtml(quote.admin_note)}` : ''}</p>`}
                    </article>`).join('') || '<p>No quote requests yet.</p>';
                list.querySelectorAll('.luxe-approve-form').forEach(approvalForm => {
                    approvalForm.addEventListener('submit', async submitEvent => {
                        submitEvent.preventDefault();
                        const card = approvalForm.closest('[data-quote-id]');
                        const amount = Number(approvalForm.elements.amount.value);
                        const adminNote = approvalForm.elements.note.value;
                        try {
                            await api(`/api/admin/quotes/${encodeURIComponent(card.dataset.quoteId)}`, {
                                method: 'PATCH',
                                headers: { Authorization: `Bearer ${token}` },
                                body: JSON.stringify({ amountPesewas: Math.round(amount * 100), adminNote })
                            });
                            notify('Quote approved. Customer can now pay through their status link.');
                            form.requestSubmit();
                        } catch (error) {
                            notify(error.message, true);
                        }
                    });
                });
            } catch (error) {
                status.textContent = error.message;
                status.dataset.state = 'error';
            }
        });
        const previousToken = sessionStorage.getItem('luxe_admin_token');
        if (previousToken) {
            form.querySelector('#admin-token').value = previousToken;
            form.requestSubmit();
        }
    }

    function renderTestimonials() {
        if (!document.querySelector('.page-testimonials')) return;
        replacePageContent(`<section class="page-testimonials"><div class="container luxe-padded-container"><div class="luxe-message">
            <h2>Client stories coming soon</h2>
            <p>We are preparing project stories and testimonials with customer permission. In the meantime, ask us about custom furniture for your space.</p>
            <a class="btn-default btn-accent" href="/contact.html">Start a conversation</a>
        </div></div></section>`);
    }

    function renderPolicies() {
        const copy = {
            'delivery-policy.html': ['Delivery & installation', 'Delivery fees and installation availability depend on the item and destination. The details will be confirmed in your written quote before an order is accepted.'],
            'refund-return.html': ['Refunds & repairs', 'Custom-order, cancellation, damage and repair terms must be confirmed in writing for each order before a deposit or payment is made. Contact LUXE_HOMES for the current terms.'],
            'cancellation-policy.html': ['Order changes & cancellations', 'Please request and agree the applicable cancellation and change terms in writing before confirming a custom order.'],
            'term-condition.html': ['Terms of service', 'Product dimensions, materials, finish, lead time, delivery and payment terms are confirmed in the written quote for each custom order. No unverified terms are implied by this page.'],
            'privacy-policy.html': ['Privacy notice', 'Quote and contact details are submitted only when the website confirms the request was sent. If a form says it was not sent, the details were not stored; contact LUXE_HOMES directly instead. Saved furniture and quote baskets are kept in your browser when no backend is connected, or associated with a browser-generated visitor ID when a backend is enabled. Do not send sensitive personal information through these forms. Contact LUXE_HOMES to ask about submitted information.']
        }[file];
        if (!copy) return;
        setPageHeading(copy[0]);
        const content = document.querySelector('.page-delivery-policy, .page-refund-return-policy, .page-cancellation-policy, .page-terms-conditions, .page-privacy-policy');
        if (content) content.innerHTML = `<div class="container"><div class="luxe-message"><h2>${escapeHtml(copy[0])}</h2><p>${escapeHtml(copy[1])}</p><p>For clarification, call <a href="tel:${phone}">053 957 6025</a>.</p><a class="btn-default btn-accent" href="/contact.html">Contact LUXE_HOMES</a></div></div>`;
    }

    function bindSearch() {
        const form = document.querySelector('#luxe-search-form');
        const input = document.querySelector('#luxe-search-input');
        const dialog = document.querySelector('#luxe-search-dialog');
        const trigger = document.querySelector('[data-open-search]');
        if (!form || !input || !dialog || !trigger) return;
        const params = new URLSearchParams(location.search);
        input.value = params.get('q') || params.get('search') || '';
        trigger.addEventListener('click', () => {
            dialog.showModal();
            input.focus();
            input.select();
        });
        dialog.addEventListener('cancel', event => {
            event.preventDefault();
            dialog.close();
        });
        dialog.querySelector('[data-close-search]')?.addEventListener('click', () => dialog.close());
        dialog.addEventListener('click', event => {
            if (event.target === dialog) dialog.close();
        });
        form.addEventListener('submit', event => {
            event.preventDefault();
            const searchParams = new URLSearchParams(file === 'products.html' ? location.search : '');
            searchParams.delete('q');
            searchParams.delete('search');
            const search = input.value.trim();
            if (search) searchParams.set('q', search);
            const query = searchParams.toString();
            location.href = `/products.html${query ? `?${query}` : ''}`;
        });
    }

    document.addEventListener('click', async event => {
        const favorite = event.target.closest('.luxe-favorite');
        if (favorite) {
            const productId = favorite.dataset.productId;
            if (!productId) return;
            favorite.disabled = true;
            try {
                const result = await saveFavorite(productId);
                favorite.classList.toggle('is-active', result.favorite);
                if (['account-wishlist.html', 'saved-items.html'].includes(file) && !result.favorite) await renderFavorites();
                else notify(result.favorite ? 'Saved to favorites.' : 'Removed from favorites.');
            } catch (error) {
                notify(error.message, true);
            } finally {
                favorite.disabled = false;
            }
            return;
        }
        const addButton = event.target.closest('.luxe-add-cart');
        if (addButton) {
            const quantity = Number(document.querySelector('.product-single-content-body .qty-input')?.value || 1);
            try { await addCartItem(addButton.dataset.productId, quantity); }
            catch (error) { notify(error.message, true); }
            return;
        }
        const remove = event.target.closest('[data-remove-cart]');
        if (remove) {
            try {
                const items = await loadCart();
                await setCart(items.filter(item => item.id !== remove.dataset.removeCart).map(item => ({ productId: item.id, quantity: item.quantity })));
                await renderCart();
            } catch (error) { notify(error.message, true); }
            return;
        }
        const quantityButton = event.target.closest('.product-single-content-body .qty-btn');
        if (quantityButton) {
            const input = document.querySelector('.product-single-content-body .qty-input');
            const current = Number(input.value || 1);
            input.value = String(Math.max(1, Math.min(20, current + (quantityButton.classList.contains('plus') ? 1 : -1))));
        }
    });

    document.addEventListener('submit', async event => {
        const form = event.target.closest('#newslettersForm');
        if (!form) return;
        event.preventDefault();
        const email = form.querySelector('input[type="email"]')?.value || '';
        try {
            const result = await api('/api/newsletter', { method: 'POST', body: JSON.stringify({ email }) });
            notify(result.message);
            form.reset();
        } catch (error) { notify(error.message, true); }
    });

    async function init() {
        if (routeRedirects[file]) {
            location.replace(routeRedirects[file]);
            return;
        }
        configureBrand();
        try {
            await api('/api/health');
        } catch (error) {
            if (!isBackendUnavailable(error)) console.error('LUXE_HOMES health check failed.', error);
        }
        if (file === 'index.html' || file === 'index-2.html' || file === '') await renderHome();
        if (file === 'products.html') await renderProductList();
        if (file === 'product-single.html') await renderProduct();
        if (file === 'account-wishlist.html' || file === 'saved-items.html') await renderFavorites();
        if (file === 'cart.html') await renderCart();
        if (file === 'checkout.html') await renderCheckout();
        if (file === 'order-received.html') await renderQuoteStatus();
        if (file === 'contact.html') {
            renderContact();
            await bindContactForm();
        }
        if (file === 'admin.html') renderAdmin();
        if (file === 'custom-furniture.html') renderCustomFurniture();
        if (file === 'projects.html') renderProjects();
        if (file === 'testimonials.html') renderTestimonials();
        if (file === '404.html') renderNotFound();
        renderAbout();
        renderFaqs();
        renderPolicies();
        normalizeDeadLinks();
        bindSearch();
        if (file === 'products.html') {
            window.addEventListener('popstate', renderProductList);
            document.addEventListener('keydown', event => {
                if (event.key === 'Escape') closeFilterPanel();
            });
            document.addEventListener('click', event => {
                const sidebar = document.querySelector('.page-single-sidebar');
                if (document.body.classList.contains('luxe-filter-lock') &&
                    sidebar && !sidebar.contains(event.target) &&
                    !event.target.closest('.luxe-filter-toggle')) closeFilterPanel();
            });
        }
    }

    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
    else init();
}());
