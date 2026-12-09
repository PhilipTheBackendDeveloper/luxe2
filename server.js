require('dotenv').config();

const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const express = require('express');
const { DatabaseSync } = require('node:sqlite');

const app = express();
const root = __dirname;
const dataDirectory = path.join(root, 'data');
fs.mkdirSync(dataDirectory, { recursive: true });

const db = new DatabaseSync(path.join(dataDirectory, 'luxe-homes.sqlite'));
db.exec(`
    PRAGMA foreign_keys = ON;
    CREATE TABLE IF NOT EXISTS products (
        id TEXT PRIMARY KEY,
        slug TEXT NOT NULL UNIQUE,
        name TEXT NOT NULL,
        category TEXT NOT NULL,
        image TEXT NOT NULL,
        description TEXT NOT NULL,
        active INTEGER NOT NULL DEFAULT 1
    );
    CREATE TABLE IF NOT EXISTS favorites (
        visitor_id TEXT NOT NULL,
        product_id TEXT NOT NULL REFERENCES products(id),
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
        PRIMARY KEY (visitor_id, product_id)
    );
    CREATE TABLE IF NOT EXISTS cart_items (
        visitor_id TEXT NOT NULL,
        product_id TEXT NOT NULL REFERENCES products(id),
        quantity INTEGER NOT NULL CHECK (quantity BETWEEN 1 AND 20),
        PRIMARY KEY (visitor_id, product_id)
    );
    CREATE TABLE IF NOT EXISTS quotes (
        id TEXT PRIMARY KEY,
        public_token_hash TEXT NOT NULL,
        name TEXT NOT NULL,
        email TEXT NOT NULL,
        phone TEXT NOT NULL,
        location TEXT NOT NULL,
        delivery_location TEXT NOT NULL DEFAULT '',
        furniture_type TEXT NOT NULL,
        dimensions TEXT NOT NULL DEFAULT '',
        finish TEXT NOT NULL DEFAULT '',
        budget_range TEXT NOT NULL DEFAULT '',
        required_by TEXT NOT NULL DEFAULT '',
        notes TEXT NOT NULL DEFAULT '',
        items_json TEXT NOT NULL,
        status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'paid')),
        amount_pesewas INTEGER,
        admin_note TEXT NOT NULL DEFAULT '',
        paystack_reference TEXT UNIQUE,
        paid_at TEXT,
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );
    CREATE TABLE IF NOT EXISTS contact_messages (
        id TEXT PRIMARY KEY,
        first_name TEXT NOT NULL,
        last_name TEXT NOT NULL DEFAULT '',
        email TEXT NOT NULL,
        phone TEXT NOT NULL DEFAULT '',
        message TEXT NOT NULL,
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );
    CREATE TABLE IF NOT EXISTS newsletter_subscribers (
        email TEXT PRIMARY KEY,
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );
`);

const products = [
    ['LH-001', 'made-to-measure-sofa', 'Made-to-Measure Sofa', 'Living Room', 'product-image-1.jpg', 'A custom sofa shaped around your room, preferred dimensions and upholstery. Final specifications and price are confirmed by quote.'],
    ['LH-002', 'custom-lounge-chair', 'Custom Lounge Chair', 'Living Room', 'product-image-2.jpg', 'A made-to-order lounge chair. Share a reference and preferred fabric or finish to receive a tailored quote.'],
    ['LH-003', 'upholstered-bed', 'Upholstered Bed', 'Bedroom', 'product-image-3.jpg', 'A bedroom centrepiece built to your selected size and finish. Request a quote for your preferred dimensions.'],
    ['LH-004', 'custom-dining-set', 'Custom Dining Set', 'Dining', 'product-image-4.jpg', 'Dining furniture designed for your home. Configuration, materials and pricing are confirmed individually.'],
    ['LH-005', 'made-to-fit-wardrobe', 'Made-to-Fit Wardrobe', 'Storage', 'product-image-5.jpg', 'Storage made around your available space. Send room measurements and a reference for a custom quote.'],
    ['LH-006', 'tv-console', 'Custom TV Console', 'Storage', 'product-image-6.jpg', 'A console designed around your equipment, wall dimensions and storage needs. Request your custom quote.'],
    ['LH-007', 'bedside-dresser', 'Bedside & Dresser Pieces', 'Bedroom', 'product-image-7.jpg', 'Complementary bedroom storage tailored to your room and chosen finish. Price on request.'],
    ['LH-008', 'custom-interior-project', 'Interior Furniture Project', 'Interior Projects', 'product-image-8.jpg', 'Tell us about your room or complete interior project. We will discuss the scope and prepare a tailored quote.']
];
const categoryAliases = {
    sofa: 'living room', sofas: 'living room', couch: 'living room', couches: 'living room',
    'living-room': 'living room', 'dining room': 'dining', 'dining-room': 'dining', 'dining tables': 'dining',
    'built-ins': 'storage', 'built ins': 'storage', 'storage units': 'storage',
    'interior design': 'interior projects', 'interior project': 'interior projects'
};
const searchSynonyms = {
    sofas: 'sofa', couch: 'sofa', couches: 'sofa',
    tables: 'dining', table: 'dining',
    beds: 'bed', chairs: 'chair', wardrobes: 'wardrobe',
    cupboards: 'storage', cabinets: 'storage'
};

const seedProduct = db.prepare(`
    INSERT INTO products (id, slug, name, category, image, description)
    VALUES (?, ?, ?, ?, ?, ?)
    ON CONFLICT(id) DO UPDATE SET
      slug = excluded.slug, name = excluded.name, category = excluded.category,
      image = excluded.image, description = excluded.description
`);
for (const product of products) seedProduct.run(...product);

app.disable('x-powered-by');
app.use('/api/paystack/webhook', express.raw({ type: 'application/json', limit: '100kb' }));
app.use(express.json({ limit: '1mb' }));

const rateBuckets = new Map();
function rateLimit(limit, windowMs) {
    return (req, res, next) => {
        const key = `${req.ip}:${req.path}`;
        const now = Date.now();
        const bucket = rateBuckets.get(key);
        if (!bucket || now - bucket.start >= windowMs) {
            rateBuckets.set(key, { start: now, count: 1 });
            return next();
        }
        if (bucket.count >= limit) {
            return res.status(429).json({ error: 'Too many requests. Please try again shortly.' });
        }
        bucket.count += 1;
        next();
    };
}

function text(value, maxLength = 500) {
    return typeof value === 'string' ? value.trim().slice(0, maxLength) : '';
}

function validEmail(value) {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

function tokenHash(value) {
    return crypto.createHash('sha256').update(value).digest('hex');
}

function safeEqual(left, right) {
    const a = Buffer.from(left || '');
    const b = Buffer.from(right || '');
    return a.length === b.length && a.length > 0 && crypto.timingSafeEqual(a, b);
}

function requireAdmin(req, res, next) {
    const expected = process.env.ADMIN_API_TOKEN;
    const provided = req.get('authorization')?.replace(/^Bearer\s+/i, '');
    if (!expected || expected.length < 32 || !safeEqual(provided, expected)) {
        return res.status(401).json({ error: 'Admin authorization required.' });
    }
    next();
}

function validVisitorId(value) {
    return typeof value === 'string' && /^[a-f0-9-]{36}$/i.test(value);
}

function productById(id) {
    return db.prepare('SELECT id, slug, name, category, image, description FROM products WHERE id = ? AND active = 1').get(id);
}

app.get('/api/health', (req, res) => res.json({ status: 'ok' }));

app.get('/api/products', (req, res) => {
    const categories = [...new Set(
        [req.query.category, req.query.categories]
            .flatMap(value => Array.isArray(value) ? value : [value])
            .filter(value => typeof value === 'string')
            .flatMap(value => value.split(','))
            .map(value => value.trim().slice(0, 60).toLocaleLowerCase().replace(/_/g, ' '))
            .map(value => categoryAliases[value] || value)
            .filter(Boolean)
    )].slice(0, 10);
    const search = text(req.query.q ?? req.query.search, 100)
        .normalize('NFD')
        .replace(/\p{Diacritic}/gu, '')
        .toLocaleLowerCase();
    const terms = [...new Set(search.split(/\s+/).filter(Boolean).map(term => searchSynonyms[term] || term))].slice(0, 10);
    const conditions = ['active = 1'];
    const values = [];

    if (categories.length) {
        conditions.push(`lower(category) IN (${categories.map(() => '?').join(', ')})`);
        values.push(...categories);
    }

    for (const term of terms) {
        conditions.push(`(
          instr(lower(name), ?) > 0 OR instr(lower(slug), ?) > 0 OR instr(lower(category), ?) > 0 OR
          instr(lower(description), ?) > 0
        )`);
        values.push(term, term, term, term);
    }

    const rows = db.prepare(`
      SELECT id, slug, name, category, image, description
      FROM products
      WHERE ${conditions.join(' AND ')}
      ORDER BY name COLLATE NOCASE
    `).all(...values);
    res.json(rows);
});

app.get('/api/products/:slug', (req, res) => {
    const product = db.prepare('SELECT id, slug, name, category, image, description FROM products WHERE slug = ? AND active = 1').get(req.params.slug);
    if (!product) return res.status(404).json({ error: 'Furniture item not found.' });
    res.json(product);
});

app.get('/api/favorites/:visitorId', (req, res) => {
    if (!validVisitorId(req.params.visitorId)) return res.status(400).json({ error: 'Invalid visitor identifier.' });
    const rows = db.prepare(`
      SELECT p.id, p.slug, p.name, p.category, p.image, p.description
      FROM favorites f JOIN products p ON p.id = f.product_id
      WHERE f.visitor_id = ? AND p.active = 1 ORDER BY f.created_at DESC
    `).all(req.params.visitorId);
    res.json(rows);
});

app.post('/api/favorites/:visitorId/:productId/toggle', rateLimit(60, 60_000), (req, res) => {
    const { visitorId, productId } = req.params;
    if (!validVisitorId(visitorId)) return res.status(400).json({ error: 'Invalid visitor identifier.' });
    if (!productById(productId)) return res.status(404).json({ error: 'Furniture item not found.' });
    const existing = db.prepare('SELECT 1 FROM favorites WHERE visitor_id = ? AND product_id = ?').get(visitorId, productId);
    if (existing) {
        db.prepare('DELETE FROM favorites WHERE visitor_id = ? AND product_id = ?').run(visitorId, productId);
        return res.json({ favorite: false });
    }
    db.prepare('INSERT INTO favorites (visitor_id, product_id) VALUES (?, ?)').run(visitorId, productId);
    res.json({ favorite: true });
});

app.get('/api/cart/:visitorId', (req, res) => {
    if (!validVisitorId(req.params.visitorId)) return res.status(400).json({ error: 'Invalid visitor identifier.' });
    res.json(db.prepare(`
      SELECT p.id, p.slug, p.name, p.category, p.image, c.quantity
      FROM cart_items c JOIN products p ON p.id = c.product_id
      WHERE c.visitor_id = ? AND p.active = 1 ORDER BY p.name
    `).all(req.params.visitorId));
});

app.put('/api/cart/:visitorId', rateLimit(90, 60_000), (req, res) => {
    const visitorId = req.params.visitorId;
    const items = req.body?.items;
    if (!validVisitorId(visitorId)) return res.status(400).json({ error: 'Invalid visitor identifier.' });
    if (!Array.isArray(items) || items.length > 30) return res.status(400).json({ error: 'Cart must contain no more than 30 items.' });
    const normalized = [];
    for (const item of items) {
        if (!item || typeof item.productId !== 'string' || !productById(item.productId)) {
            return res.status(400).json({ error: 'Cart includes an unavailable furniture item.' });
        }
        const quantity = Number(item.quantity);
        if (!Number.isInteger(quantity) || quantity < 1 || quantity > 20) {
            return res.status(400).json({ error: 'Each quantity must be between 1 and 20.' });
        }
        normalized.push({ productId: item.productId, quantity });
    }
    try {
        db.exec('BEGIN');
        db.prepare('DELETE FROM cart_items WHERE visitor_id = ?').run(visitorId);
        const insert = db.prepare('INSERT INTO cart_items (visitor_id, product_id, quantity) VALUES (?, ?, ?)');
        for (const item of normalized) insert.run(visitorId, item.productId, item.quantity);
        db.exec('COMMIT');
    } catch (error) {
        db.exec('ROLLBACK');
        throw error;
    }
    res.json({ items: normalized });
});

app.post('/api/quotes', rateLimit(8, 60 * 60_000), (req, res) => {
    const body = req.body || {};
    const name = text(body.name, 120);
    const email = text(body.email, 254).toLowerCase();
    const phone = text(body.phone, 40);
    const location = text(body.location, 160);
    const furnitureType = text(body.furnitureType, 120);
    if (!name || !validEmail(email) || !phone || !location || !furnitureType) {
        return res.status(400).json({ error: 'Name, valid email, phone, location and furniture type are required.' });
    }
    const rawItems = Array.isArray(body.items) ? body.items : [];
    if (rawItems.length > 30) return res.status(400).json({ error: 'A quote can include no more than 30 items.' });
    const items = [];
    for (const raw of rawItems) {
        const product = raw && typeof raw.productId === 'string' ? productById(raw.productId) : null;
        const quantity = Number(raw?.quantity ?? 1);
        if (!product || !Number.isInteger(quantity) || quantity < 1 || quantity > 20) {
            return res.status(400).json({ error: 'Quote contains an invalid furniture item or quantity.' });
        }
        items.push({ productId: product.id, name: product.name, quantity });
    }
    const id = crypto.randomUUID();
    const publicToken = crypto.randomBytes(32).toString('hex');
    db.prepare(`
      INSERT INTO quotes (
        id, public_token_hash, name, email, phone, location, furniture_type,
        delivery_location, dimensions, finish, budget_range, required_by, notes, items_json
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
        id, tokenHash(publicToken), name, email, phone, location, furnitureType,
        text(body.deliveryLocation, 160),
        text(body.dimensions, 250), text(body.finish, 160), text(body.budgetRange, 100),
        text(body.requiredBy, 50), text(body.notes, 2000), JSON.stringify(items)
    );
    res.status(201).json({ id, token: publicToken, status: 'pending' });
});

app.get('/api/quotes/:id', (req, res) => {
    const quote = db.prepare(`
      SELECT id, public_token_hash, name, email, furniture_type, items_json, status,
             amount_pesewas, admin_note, paid_at, created_at
      FROM quotes WHERE id = ?
    `).get(req.params.id);
    if (!quote || !safeEqual(tokenHash(text(req.query.token, 128)), quote.public_token_hash)) {
        return res.status(404).json({ error: 'Quote not found.' });
    }
    res.json({
        id: quote.id,
        name: quote.name,
        email: quote.email,
        furnitureType: quote.furniture_type,
        items: JSON.parse(quote.items_json),
        status: quote.status,
        amountPesewas: quote.amount_pesewas,
        adminNote: quote.admin_note,
        paidAt: quote.paid_at,
        createdAt: quote.created_at
    });
});

app.get('/api/admin/quotes', requireAdmin, (req, res) => {
    const rows = db.prepare(`
      SELECT id, name, email, phone, location, delivery_location, furniture_type, dimensions, finish,
             budget_range, required_by, notes, items_json, status, amount_pesewas,
             admin_note, created_at
      FROM quotes ORDER BY created_at DESC LIMIT 200
    `).all().map(row => ({ ...row, items: JSON.parse(row.items_json) }));
    res.json(rows);
});

app.patch('/api/admin/quotes/:id', requireAdmin, (req, res) => {
    const amountPesewas = Number(req.body?.amountPesewas);
    const adminNote = text(req.body?.adminNote, 1000);
    if (!Number.isSafeInteger(amountPesewas) || amountPesewas < 100) {
        return res.status(400).json({ error: 'Approved amount must be at least GHS 1.00, in pesewas.' });
    }
    const result = db.prepare(`
      UPDATE quotes SET status = 'approved', amount_pesewas = ?, admin_note = ?
      WHERE id = ? AND status = 'pending'
    `).run(amountPesewas, adminNote, req.params.id);
    if (!result.changes) return res.status(404).json({ error: 'Pending quote not found.' });
    res.json({ status: 'approved', amountPesewas });
});

app.post('/api/quotes/:id/pay', rateLimit(12, 60 * 60_000), async (req, res, next) => {
    try {
        const token = text(req.body?.token, 128);
        const quote = db.prepare('SELECT id, public_token_hash, email, status, amount_pesewas FROM quotes WHERE id = ?').get(req.params.id);
        if (!quote || !safeEqual(tokenHash(token), quote.public_token_hash)) {
            return res.status(404).json({ error: 'Quote not found.' });
        }
        if (quote.status !== 'approved' || !quote.amount_pesewas) {
            return res.status(409).json({ error: 'This quote is not approved for payment yet.' });
        }
        if (!process.env.PAYSTACK_SECRET_KEY) {
            return res.status(503).json({ error: 'Online payment is not configured yet. Contact LUXE_HOMES to arrange payment.' });
        }
        const reference = `LH-${crypto.randomUUID()}`;
        const response = await fetch('https://api.paystack.co/transaction/initialize', {
            method: 'POST',
            headers: {
                Authorization: `Bearer ${process.env.PAYSTACK_SECRET_KEY}`,
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                email: quote.email,
                amount: quote.amount_pesewas,
                currency: 'GHS',
                reference,
                callback_url: `${process.env.BASE_URL || `http://localhost:${process.env.PORT || 3000}`}/api/paystack/callback`,
                metadata: { quoteId: quote.id }
            })
        });
        const payload = await response.json();
        if (!response.ok || !payload.status || !payload.data?.authorization_url) {
            return res.status(502).json({ error: payload.message || 'Payment provider could not initialize checkout.' });
        }
        db.prepare('UPDATE quotes SET paystack_reference = ? WHERE id = ? AND status = ?').run(reference, quote.id, 'approved');
        res.json({ authorizationUrl: payload.data.authorization_url });
    } catch (error) {
        next(error);
    }
});

app.get('/api/paystack/callback', async (req, res, next) => {
    try {
        const reference = text(req.query.reference, 120);
        const quote = db.prepare('SELECT id, amount_pesewas FROM quotes WHERE paystack_reference = ?').get(reference);
        if (!quote || !process.env.PAYSTACK_SECRET_KEY) {
            return res.redirect(`/order-received.html?status=unverified`);
        }
        const response = await fetch(`https://api.paystack.co/transaction/verify/${encodeURIComponent(reference)}`, {
            headers: { Authorization: `Bearer ${process.env.PAYSTACK_SECRET_KEY}` }
        });
        const payload = await response.json();
        const payment = payload.data;
        if (response.ok && payload.status && payment?.status === 'success' &&
            payment.reference === reference && payment.currency === 'GHS' &&
            payment.amount === quote.amount_pesewas) {
            db.prepare(`
              UPDATE quotes SET status = 'paid', paid_at = CURRENT_TIMESTAMP
              WHERE id = ? AND status = 'approved' AND paystack_reference = ?
            `).run(quote.id, reference);
            return res.redirect(`/order-received.html?quote=${encodeURIComponent(quote.id)}&status=paid`);
        }
        res.redirect(`/order-received.html?quote=${encodeURIComponent(quote.id)}&status=unverified`);
    } catch (error) {
        next(error);
    }
});

app.post('/api/contact', rateLimit(5, 60 * 60_000), (req, res) => {
    const body = req.body || {};
    const firstName = text(body.firstName, 100);
    const lastName = text(body.lastName, 100);
    const email = text(body.email, 254).toLowerCase();
    const phone = text(body.phone, 40);
    const message = text(body.message, 3000);
    if (!firstName || !validEmail(email) || !message) {
        return res.status(400).json({ error: 'First name, valid email and message are required.' });
    }
    db.prepare(`
      INSERT INTO contact_messages (id, first_name, last_name, email, phone, message)
      VALUES (?, ?, ?, ?, ?, ?)
    `).run(crypto.randomUUID(), firstName, lastName, email, phone, message);
    res.status(201).json({ message: 'Thanks. Your message has been stored for LUXE_HOMES.' });
});

app.get('/api/admin/contact-messages', requireAdmin, (req, res) => {
    const rows = db.prepare(`
      SELECT id, first_name, last_name, email, phone, message, created_at
      FROM contact_messages ORDER BY created_at DESC LIMIT 200
    `).all();
    res.json(rows);
});

app.post('/api/newsletter', rateLimit(5, 60 * 60_000), (req, res) => {
    const email = text(req.body?.email, 254).toLowerCase();
    if (!validEmail(email)) return res.status(400).json({ error: 'Enter a valid email address.' });
    db.prepare('INSERT OR IGNORE INTO newsletter_subscribers (email) VALUES (?)').run(email);
    res.status(201).json({ message: 'You are on the LUXE_HOMES updates list.' });
});

app.post('/api/paystack/webhook', (req, res) => {
    const signature = req.get('x-paystack-signature');
    if (!process.env.PAYSTACK_SECRET_KEY || !Buffer.isBuffer(req.body)) return res.sendStatus(400);
    const expected = crypto.createHmac('sha512', process.env.PAYSTACK_SECRET_KEY).update(req.body).digest('hex');
    if (!safeEqual(signature, expected)) return res.sendStatus(401);
    const event = JSON.parse(req.body.toString('utf8'));
    if (event.event === 'charge.success' && event.data?.reference) {
        const quote = db.prepare('SELECT id, amount_pesewas FROM quotes WHERE paystack_reference = ?').get(event.data.reference);
        if (quote && event.data.currency === 'GHS' && event.data.amount === quote.amount_pesewas) {
            db.prepare(`
              UPDATE quotes SET status = 'paid', paid_at = CURRENT_TIMESTAMP
              WHERE id = ? AND status = 'approved'
            `).run(quote.id);
        }
    }
    res.sendStatus(200);
});

app.get('/robots.txt', (req, res) => {
    let origin;
    try {
        origin = publicSiteOrigin();
    } catch (error) {
        return res.status(500).type('text').send(error.message);
    }
    const sitemap = origin ? `Sitemap: ${origin}/sitemap.xml\n` : '';
    res.type('text/plain').send(`User-agent: *\nAllow: /\nDisallow: /admin.html\nDisallow: /api/\n${sitemap}`);
});

function publicSiteOrigin() {
    if (!process.env.PUBLIC_SITE_URL) return null;
    const url = new URL(process.env.PUBLIC_SITE_URL);
    if (!['http:', 'https:'].includes(url.protocol)) throw new Error('PUBLIC_SITE_URL must use HTTP or HTTPS.');
    return url.origin;
}

app.get('/sitemap.xml', (req, res) => {
    let origin;
    try {
        origin = publicSiteOrigin();
    } catch (error) {
        return res.status(500).type('text').send(error.message);
    }
    if (!origin) {
        return res.status(503).type('text').send('Set PUBLIC_SITE_URL to the production site origin to generate the sitemap.');
    }
    const paths = [
        '/', '/products.html', '/custom-furniture.html', '/projects.html',
        '/about.html', '/contact.html', '/faqs.html', '/delivery-policy.html',
        '/refund-return.html', '/cancellation-policy.html', '/privacy-policy.html',
        '/term-condition.html',
        ...products.map(product => `/product-single.html?slug=${encodeURIComponent(product[1])}`)
    ];
    const entries = paths.map(route => {
        const url = `${origin}${route}`.replace(/&/g, '&amp;');
        return `<url><loc>${url}</loc></url>`;
    }).join('');
    res.type('application/xml').send(`<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${entries}</urlset>`);
});

const htmlFiles = new Set(
    fs.readdirSync(root).filter(name => name.endsWith('.html')).concat('admin.html')
);

const legacyRedirects = new Map([
    ['$.html', '/404.html'],
    ['account-address.html', '/contact.html'],
    ['account-addresses.html', '/contact.html'],
    ['account-dashboard.html', '/contact.html'],
    ['account-details.html', '/contact.html'],
    ['account-download.html', '/contact.html'],
    ['account-order.html', '/contact.html'],
    ['account-orders-details.html', '/contact.html'],
    ['account-wishlist.html', '/saved-items.html'],
    ['blog.html', '/projects.html'],
    ['blog-single.html', '/projects.html'],
    ['conntact.html', '/contact.html'],
    ['forgot-password.html', '/contact.html'],
    ['login.html', '/contact.html'],
    ['testimonials.html', '/projects.html']
]);

const pageMetadata = {
    'index.html': ['Custom Furniture & Interior Design in Accra | LUXE_HOMES', 'Custom furniture and interior design in Ablekuma, Accra. Explore made-to-order furniture and request a tailored quote.'],
    'index-2.html': ['Custom Furniture & Interior Design in Accra | LUXE_HOMES', 'Custom furniture and interior design in Ablekuma, Accra. Explore made-to-order furniture and request a tailored quote.'],
    'products.html': ['Shop Custom Furniture | LUXE_HOMES', 'Explore made-to-order furniture for living rooms, bedrooms, dining and storage. Request a tailored quote from LUXE_HOMES in Accra.'],
    'product-single.html': ['Custom Furniture | LUXE_HOMES', 'Explore custom furniture made to order by LUXE_HOMES in Ablekuma, Accra.'],
    'custom-furniture.html': ['Custom Furniture in Accra | LUXE_HOMES', 'Request custom furniture designed around your room, dimensions and finish preferences in Accra.'],
    'projects.html': ['Furniture Inspiration | LUXE_HOMES', 'Explore furniture inspiration and made-to-order collections from LUXE_HOMES in Accra.'],
    'about.html': ['About LUXE_HOMES', 'Learn about LUXE_HOMES, a custom furniture and interior design business based in Ablekuma, Accra.'],
    'contact.html': ['Contact LUXE_HOMES', 'Contact LUXE_HOMES in Ablekuma, Accra to discuss custom furniture and interior design.'],
    'faqs.html': ['Custom Furniture FAQs | LUXE_HOMES', 'Answers about custom furniture quotes, delivery, production estimates and ordering with LUXE_HOMES.'],
    'delivery-policy.html': ['Delivery Information | LUXE_HOMES', 'Learn how delivery fees and arrangements are confirmed for custom furniture orders.'],
    'refund-return.html': ['Refunds & Repairs | LUXE_HOMES', 'Contact LUXE_HOMES to confirm current refund, repair and custom-order terms.'],
    'cancellation-policy.html': ['Order Changes & Cancellations | LUXE_HOMES', 'Confirm custom order change and cancellation terms in writing before ordering.'],
    'privacy-policy.html': ['Privacy Notice | LUXE_HOMES', 'How LUXE_HOMES stores quote requests, contact messages and saved furniture.'],
    'term-condition.html': ['Terms of Service | LUXE_HOMES', 'Product and order terms are confirmed in the written quote for each custom order.'],
    'saved-items.html': ['Saved Furniture | LUXE_HOMES', 'View furniture saved to your LUXE_HOMES list.'],
    'cart.html': ['Quote Basket | LUXE_HOMES', 'Review furniture selections and request a tailored quote from LUXE_HOMES.'],
    'checkout.html': ['Request a Quote | LUXE_HOMES', 'Send LUXE_HOMES your custom furniture requirements for a tailored quote.'],
    'order-received.html': ['Quote Status | LUXE_HOMES', 'Check the status of your LUXE_HOMES custom furniture quote request.'],
    'admin.html': ['Quote Administration | LUXE_HOMES', 'Private LUXE_HOMES quote administration.']
};

function sendHtmlPage(fileName, res, status = 200, req) {
    const fullPath = path.resolve(root, fileName);
    if (!htmlFiles.has(fileName) || !fullPath.startsWith(`${root}${path.sep}`)) {
        return res.status(404).end();
    }
    fs.readFile(fullPath, 'utf8', (error, html) => {
        if (error) return res.status(500).send('Unable to load this page.');
        const [title, description] = pageMetadata[fileName] || ['LUXE_HOMES | Custom Furniture in Accra', 'Custom furniture and interior design in Ablekuma, Accra.'];
        let enhanced = html
            .replace(/<script src="\.\.\/\.\.\/demo\.awaikenthemes\.com\/assets\/js\/theme-panel-dynamic\.js"><\/script>/g, '')
            .replace(/<title>[\s\S]*?<\/title>/i, `<title>${title}</title>`)
            .replace(/<meta\s+name=["']description["']\s+content=["'][^"']*["']\s*\/?>/i, `<meta name="description" content="${description}">`)
            .replace(/<meta\s+name=["']author["']\s+content=["'][^"']*["']\s*\/?>/i, '<meta name="author" content="LUXE_HOMES">');
        if (!/name=["']description["']/i.test(enhanced)) {
            enhanced = enhanced.replace('</head>', `    <meta name="description" content="${description}">\n</head>`);
        }
        if (!/href=["']\/?css\/luxe-theme\.css["']/i.test(enhanced)) {
            enhanced = enhanced.replace('</head>', '    <link href="/css/luxe-theme.css" rel="stylesheet">\n</head>');
        }
        if (!/src=["']\/?js\/luxe-store\.js["']/i.test(enhanced)) {
            enhanced = enhanced.replace('</body>', '    <script defer src="/js/luxe-store.js"></script>\n</body>');
        }
        const noIndexFiles = new Set(['admin.html', '404.html', 'saved-items.html', 'cart.html', 'checkout.html', 'order-received.html']);
        const requestedSlug = req?.query?.slug;
        const invalidProductSlug = fileName === 'product-single.html' && requestedSlug &&
            !products.some(product => product[1] === requestedSlug);
        if (noIndexFiles.has(fileName) || invalidProductSlug) {
            enhanced = enhanced.replace('</head>', '    <meta name="robots" content="noindex, nofollow">\n</head>');
        }
        const ogTitle = `<meta property="og:title" content="${title}">`;
        const ogDescription = `<meta property="og:description" content="${description}">`;
        const ogType = '<meta property="og:type" content="website">';
        const twitterCard = '<meta name="twitter:card" content="summary">';
        let publicOrigin;
        try {
            publicOrigin = publicSiteOrigin();
        } catch (configurationError) {
            return res.status(500).type('text').send(configurationError.message);
        }
        const isIndexable = !noIndexFiles.has(fileName) && !legacyRedirects.has(fileName) && !invalidProductSlug;
        const productSlug = req?.query?.slug;
        const canonicalPath = fileName === 'index.html' || fileName === 'index-2.html'
            ? '/'
            : fileName === 'product-single.html' && typeof productSlug === 'string' && products.some(product => product[1] === productSlug)
                ? `/product-single.html?slug=${encodeURIComponent(productSlug)}`
                : `/${fileName}`;
        const canonical = publicOrigin && isIndexable
            ? `<link rel="canonical" href="${publicOrigin}${canonicalPath}"><meta property="og:url" content="${publicOrigin}${canonicalPath}">`
            : '';
        enhanced = enhanced.replace('</head>', `    ${ogTitle}\n    ${ogDescription}\n    ${ogType}\n    ${twitterCard}\n    ${canonical}\n</head>`);
        res.status(status).type('html').send(enhanced);
    });
}

app.get('/', (req, res) => sendHtmlPage('index.html', res, 200, req));

app.get(/.*\.html$/, (req, res, next) => {
    if (req.path.slice(1).includes('/')) return next();
    const fileName = path.basename(req.path);
    const destination = legacyRedirects.get(fileName);
    if (destination) return res.redirect(301, destination);
    if (!htmlFiles.has(fileName)) return next();
    sendHtmlPage(fileName, res, fileName === '404.html' ? 404 : 200, req);
});

app.use('/webfonts', express.static(path.join(root, 'node_modules/@fortawesome/fontawesome-free/webfonts')));
app.use(express.static(root, { extensions: ['html'] }));

app.use((req, res, next) => {
    if (req.method !== 'GET' || !req.accepts('html')) return res.status(404).end();
    sendHtmlPage('404.html', res, 404, req);
});

app.use((error, req, res, next) => {
    console.error(error);
    if (res.headersSent) return next(error);
    res.status(500).json({ error: 'An unexpected server error occurred.' });
});

const port = Number(process.env.PORT || 3000);
app.listen(port, () => {
    console.log(`LUXE_HOMES running at ${process.env.BASE_URL || `http://localhost:${port}`}`);
});
