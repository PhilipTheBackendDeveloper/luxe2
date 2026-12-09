import { neon } from '@neondatabase/serverless';
import crypto from 'node:crypto';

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

class HttpError extends Error {
    constructor(status, message) {
        super(message);
        this.status = status;
    }
}

let sqlClient;
let schemaPromise;
const rateBuckets = new Map();

function getSql() {
    if (!process.env.DATABASE_URL) {
        throw new HttpError(503, 'The site database is not configured. Set DATABASE_URL in Vercel.');
    }
    if (!sqlClient) sqlClient = neon(process.env.DATABASE_URL);
    return sqlClient;
}

async function ensureSchema(sql) {
    if (!schemaPromise) {
        const statements = [
            sql`CREATE TABLE IF NOT EXISTS products (
                id TEXT PRIMARY KEY,
                slug TEXT NOT NULL UNIQUE,
                name TEXT NOT NULL,
                category TEXT NOT NULL,
                image TEXT NOT NULL,
                description TEXT NOT NULL,
                active BOOLEAN NOT NULL DEFAULT TRUE
            )`,
            sql`CREATE TABLE IF NOT EXISTS favorites (
                visitor_id TEXT NOT NULL,
                product_id TEXT NOT NULL REFERENCES products(id),
                active BOOLEAN NOT NULL DEFAULT TRUE,
                created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
                PRIMARY KEY (visitor_id, product_id)
            )`,
            sql`ALTER TABLE favorites ADD COLUMN IF NOT EXISTS active BOOLEAN NOT NULL DEFAULT TRUE`,
            sql`CREATE TABLE IF NOT EXISTS cart_items (
                visitor_id TEXT NOT NULL,
                product_id TEXT NOT NULL REFERENCES products(id),
                quantity INTEGER NOT NULL CHECK (quantity BETWEEN 1 AND 20),
                PRIMARY KEY (visitor_id, product_id)
            )`,
            sql`CREATE TABLE IF NOT EXISTS quotes (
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
                paid_at TIMESTAMPTZ,
                created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
            )`,
            sql`CREATE TABLE IF NOT EXISTS contact_messages (
                id TEXT PRIMARY KEY,
                first_name TEXT NOT NULL,
                last_name TEXT NOT NULL DEFAULT '',
                email TEXT NOT NULL,
                phone TEXT NOT NULL DEFAULT '',
                message TEXT NOT NULL,
                created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
            )`,
            sql`CREATE TABLE IF NOT EXISTS newsletter_subscribers (
                email TEXT PRIMARY KEY,
                created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
            )`,
            ...products.map(([id, slug, name, category, image, description]) => sql`
                INSERT INTO products (id, slug, name, category, image, description)
                VALUES (${id}, ${slug}, ${name}, ${category}, ${image}, ${description})
                ON CONFLICT (id) DO UPDATE SET
                    slug = EXCLUDED.slug,
                    name = EXCLUDED.name,
                    category = EXCLUDED.category,
                    image = EXCLUDED.image,
                    description = EXCLUDED.description
            `)
        ];
        schemaPromise = sql.transaction(statements).catch(error => {
            schemaPromise = undefined;
            throw error;
        });
    }
    await schemaPromise;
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
    const a = Buffer.from(typeof left === 'string' ? left : '');
    const b = Buffer.from(typeof right === 'string' ? right : '');
    return a.length === b.length && a.length > 0 && crypto.timingSafeEqual(a, b);
}

function validVisitorId(value) {
    return typeof value === 'string' && /^[a-f0-9-]{36}$/i.test(value);
}

function json(data, status = 200) {
    return Response.json(data, {
        status,
        headers: { 'Cache-Control': 'no-store' }
    });
}

function rateLimited(request, route, limit, windowMs) {
    const ip = request.headers.get('x-real-ip') ||
        request.headers.get('x-forwarded-for')?.split(',')[0].trim() ||
        'unknown';
    const key = `${ip}:${route}`;
    const now = Date.now();
    const bucket = rateBuckets.get(key);
    if (!bucket || now - bucket.start >= windowMs) {
        rateBuckets.set(key, { start: now, count: 1, windowMs });
        if (rateBuckets.size > 2000) {
            for (const [bucketKey, value] of rateBuckets) {
                if (now - value.start >= value.windowMs) rateBuckets.delete(bucketKey);
            }
        }
        return null;
    }
    if (bucket.count >= limit) {
        return json({ error: 'Too many requests. Please try again shortly.' }, 429);
    }
    bucket.count += 1;
    return null;
}

async function readJson(request) {
    try {
        return await request.json();
    } catch {
        throw new HttpError(400, 'Invalid JSON request body.');
    }
}

async function productById(sql, id) {
    const rows = await sql`SELECT id, slug, name, category, image, description
        FROM products WHERE id = ${id} AND active = TRUE`;
    return rows[0];
}

async function productsByIds(sql, ids) {
    if (!ids.length) return [];
    const placeholders = ids.map((_, index) => `$${index + 1}`).join(', ');
    return sql.query(
        `SELECT id, name FROM products WHERE active = TRUE AND id IN (${placeholders})`,
        ids
    );
}

async function handle(request, route, url, sql) {
    const method = request.method.toUpperCase();

    if (route === '/health' && method === 'GET') {
        await sql`SELECT 1`;
        return json({ status: 'ok' });
    }

    if (route === '/products' && method === 'GET') {
        const categories = [...new Set(
            [...url.searchParams.getAll('category'), ...url.searchParams.getAll('categories')]
                .flatMap(value => value.split(','))
                .map(value => value.trim().slice(0, 60).toLocaleLowerCase().replace(/_/g, ' '))
                .map(value => categoryAliases[value] || value)
                .filter(Boolean)
        )].slice(0, 10);
        const search = text(url.searchParams.get('q') ?? url.searchParams.get('search'), 100)
            .normalize('NFD')
            .replace(/\p{Diacritic}/gu, '')
            .toLocaleLowerCase();
        const terms = [...new Set(search.split(/\s+/).filter(Boolean).map(term => searchSynonyms[term] || term))].slice(0, 10);
        const conditions = ['active = TRUE'];
        const values = [];
        const parameter = value => {
            values.push(value);
            return `$${values.length}`;
        };
        if (categories.length) {
            conditions.push(`lower(category) IN (${categories.map(parameter).join(', ')})`);
        }
        for (const term of terms) {
            const value = parameter(term);
            conditions.push(`(
                position(${value} in lower(name)) > 0 OR
                position(${value} in lower(slug)) > 0 OR
                position(${value} in lower(category)) > 0 OR
                position(${value} in lower(description)) > 0
            )`);
        }
        const rows = await sql.query(
            `SELECT id, slug, name, category, image, description
             FROM products WHERE ${conditions.join(' AND ')} ORDER BY lower(name)`,
            values
        );
        return json(rows);
    }

    const productMatch = route.match(/^\/products\/([^/]+)$/);
    if (productMatch && method === 'GET') {
        const rows = await sql`SELECT id, slug, name, category, image, description
            FROM products WHERE slug = ${productMatch[1]} AND active = TRUE`;
        if (!rows[0]) return json({ error: 'Furniture item not found.' }, 404);
        return json(rows[0]);
    }

    const favoriteListMatch = route.match(/^\/favorites\/([^/]+)$/);
    if (favoriteListMatch && method === 'GET') {
        if (!validVisitorId(favoriteListMatch[1])) return json({ error: 'Invalid visitor identifier.' }, 400);
        const rows = await sql`
            SELECT p.id, p.slug, p.name, p.category, p.image, p.description
            FROM favorites f JOIN products p ON p.id = f.product_id
            WHERE f.visitor_id = ${favoriteListMatch[1]} AND f.active = TRUE AND p.active = TRUE
            ORDER BY f.created_at DESC
        `;
        return json(rows);
    }

    const favoriteToggleMatch = route.match(/^\/favorites\/([^/]+)\/([^/]+)\/toggle$/);
    if (favoriteToggleMatch && method === 'POST') {
        const limited = rateLimited(request, '/favorites', 60, 60_000);
        if (limited) return limited;
        const [, visitorId, productId] = favoriteToggleMatch;
        if (!validVisitorId(visitorId)) return json({ error: 'Invalid visitor identifier.' }, 400);
        if (!await productById(sql, productId)) return json({ error: 'Furniture item not found.' }, 404);
        const rows = await sql`
            INSERT INTO favorites (visitor_id, product_id)
            VALUES (${visitorId}, ${productId})
            ON CONFLICT (visitor_id, product_id) DO UPDATE SET
                active = NOT favorites.active,
                created_at = CASE WHEN NOT favorites.active THEN CURRENT_TIMESTAMP ELSE favorites.created_at END
            RETURNING active
        `;
        return json({ favorite: rows[0].active });
    }

    const cartMatch = route.match(/^\/cart\/([^/]+)$/);
    if (cartMatch && method === 'GET') {
        if (!validVisitorId(cartMatch[1])) return json({ error: 'Invalid visitor identifier.' }, 400);
        const rows = await sql`
            SELECT p.id, p.slug, p.name, p.category, p.image, c.quantity
            FROM cart_items c JOIN products p ON p.id = c.product_id
            WHERE c.visitor_id = ${cartMatch[1]} AND p.active = TRUE
            ORDER BY p.name
        `;
        return json(rows);
    }
    if (cartMatch && method === 'PUT') {
        const limited = rateLimited(request, '/cart', 90, 60_000);
        if (limited) return limited;
        const visitorId = cartMatch[1];
        const body = await readJson(request);
        const items = body?.items;
        if (!validVisitorId(visitorId)) return json({ error: 'Invalid visitor identifier.' }, 400);
        if (!Array.isArray(items) || items.length > 30) return json({ error: 'Cart must contain no more than 30 items.' }, 400);
        const normalized = [];
        const seen = new Set();
        for (const item of items) {
            if (!item || typeof item.productId !== 'string') {
                return json({ error: 'Cart includes an unavailable furniture item.' }, 400);
            }
            const quantity = Number(item.quantity);
            if (!Number.isInteger(quantity) || quantity < 1 || quantity > 20) {
                return json({ error: 'Each quantity must be between 1 and 20.' }, 400);
            }
            if (seen.has(item.productId)) return json({ error: 'Cart contains a duplicate furniture item.' }, 400);
            seen.add(item.productId);
            normalized.push({ productId: item.productId, quantity });
        }
        const available = await productsByIds(sql, normalized.map(item => item.productId));
        if (available.length !== normalized.length) {
            return json({ error: 'Cart includes an unavailable furniture item.' }, 400);
        }
        await sql.transaction([
            sql`DELETE FROM cart_items WHERE visitor_id = ${visitorId}`,
            ...normalized.map(item => sql`
                INSERT INTO cart_items (visitor_id, product_id, quantity)
                VALUES (${visitorId}, ${item.productId}, ${item.quantity})
            `)
        ]);
        return json({ items: normalized });
    }

    if (route === '/quotes' && method === 'POST') {
        const limited = rateLimited(request, '/quotes', 8, 60 * 60_000);
        if (limited) return limited;
        const body = await readJson(request);
        const name = text(body?.name, 120);
        const email = text(body?.email, 254).toLowerCase();
        const phone = text(body?.phone, 40);
        const location = text(body?.location, 160);
        const furnitureType = text(body?.furnitureType, 120);
        if (!name || !validEmail(email) || !phone || !location || !furnitureType) {
            return json({ error: 'Name, valid email, phone, location and furniture type are required.' }, 400);
        }
        const rawItems = Array.isArray(body.items) ? body.items : [];
        if (rawItems.length > 30) return json({ error: 'A quote can include no more than 30 items.' }, 400);
        const itemIds = [...new Set(rawItems
            .map(raw => typeof raw?.productId === 'string' ? raw.productId : '')
            .filter(Boolean))];
        const availableProducts = await productsByIds(sql, itemIds);
        const productByIdMap = new Map(availableProducts.map(product => [product.id, product]));
        const items = [];
        for (const raw of rawItems) {
            const product = raw && typeof raw.productId === 'string' ? productByIdMap.get(raw.productId) : null;
            const quantity = Number(raw?.quantity ?? 1);
            if (!product || !Number.isInteger(quantity) || quantity < 1 || quantity > 20) {
                return json({ error: 'Quote contains an invalid furniture item or quantity.' }, 400);
            }
            items.push({ productId: product.id, name: product.name, quantity });
        }
        const id = crypto.randomUUID();
        const publicToken = crypto.randomBytes(32).toString('hex');
        await sql`
            INSERT INTO quotes (
                id, public_token_hash, name, email, phone, location, furniture_type,
                delivery_location, dimensions, finish, budget_range, required_by, notes, items_json
            ) VALUES (
                ${id}, ${tokenHash(publicToken)}, ${name}, ${email}, ${phone}, ${location}, ${furnitureType},
                ${text(body.deliveryLocation, 160)}, ${text(body.dimensions, 250)}, ${text(body.finish, 160)},
                ${text(body.budgetRange, 100)}, ${text(body.requiredBy, 50)}, ${text(body.notes, 2000)},
                ${JSON.stringify(items)}
            )
        `;
        return json({ id, token: publicToken, status: 'pending' }, 201);
    }

    const quotePayMatch = route.match(/^\/quotes\/([^/]+)\/pay$/);
    if (quotePayMatch && method === 'POST') {
        const limited = rateLimited(request, '/quotes/pay', 12, 60 * 60_000);
        if (limited) return limited;
        const body = await readJson(request);
        const token = text(body?.token, 128);
        const quotes = await sql`
            SELECT id, public_token_hash, email, status, amount_pesewas
            FROM quotes WHERE id = ${quotePayMatch[1]}
        `;
        const quote = quotes[0];
        if (!quote || !safeEqual(tokenHash(token), quote.public_token_hash)) {
            return json({ error: 'Quote not found.' }, 404);
        }
        if (quote.status !== 'approved' || !quote.amount_pesewas) {
            return json({ error: 'This quote is not approved for payment yet.' }, 409);
        }
        if (!process.env.PAYSTACK_SECRET_KEY) {
            return json({ error: 'Online payment is not configured yet. Contact LUXE_HOMES to arrange payment.' }, 503);
        }
        const reference = `LH-${crypto.randomUUID()}`;
        let response;
        try {
            response = await fetch('https://api.paystack.co/transaction/initialize', {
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
                    callback_url: new URL('/api/paystack/callback', (process.env.BASE_URL || url.origin).replace(/\/+$/, '')).toString(),
                    metadata: { quoteId: quote.id }
                })
            });
        } catch (error) {
            console.error('Paystack initialization request failed.', error);
            return json({ error: 'Payment provider could not initialize checkout.' }, 502);
        }
        let payload;
        try {
            payload = await response.json();
        } catch {
            return json({ error: 'Payment provider returned an invalid response.' }, 502);
        }
        if (!response.ok || !payload.status || !payload.data?.authorization_url) {
            return json({ error: payload.message || 'Payment provider could not initialize checkout.' }, 502);
        }
        await sql`UPDATE quotes SET paystack_reference = ${reference}
            WHERE id = ${quote.id} AND status = 'approved'`;
        return json({ authorizationUrl: payload.data.authorization_url });
    }

    if (route === '/paystack/callback' && method === 'GET') {
        const reference = text(url.searchParams.get('reference'), 120);
        const quotes = await sql`SELECT id, amount_pesewas FROM quotes WHERE paystack_reference = ${reference}`;
        const quote = quotes[0];
        if (!quote || !process.env.PAYSTACK_SECRET_KEY) {
            return Response.redirect(new URL('/order-received.html?status=unverified', url.origin), 302);
        }
        let response;
        try {
            response = await fetch(`https://api.paystack.co/transaction/verify/${encodeURIComponent(reference)}`, {
                headers: { Authorization: `Bearer ${process.env.PAYSTACK_SECRET_KEY}` }
            });
        } catch (error) {
            console.error('Paystack verification request failed.', error);
            return Response.redirect(new URL(`/order-received.html?quote=${encodeURIComponent(quote.id)}&status=unverified`, url.origin), 302);
        }
        let payload;
        try {
            payload = await response.json();
        } catch {
            return Response.redirect(new URL(`/order-received.html?quote=${encodeURIComponent(quote.id)}&status=unverified`, url.origin), 302);
        }
        const payment = payload.data;
        if (response.ok && payload.status && payment?.status === 'success' &&
            payment.reference === reference && payment.currency === 'GHS' &&
            payment.amount === quote.amount_pesewas) {
            await sql`UPDATE quotes SET status = 'paid', paid_at = CURRENT_TIMESTAMP
                WHERE id = ${quote.id} AND status = 'approved' AND paystack_reference = ${reference}`;
            return Response.redirect(new URL(`/order-received.html?quote=${encodeURIComponent(quote.id)}&status=paid`, url.origin), 302);
        }
        return Response.redirect(new URL(`/order-received.html?quote=${encodeURIComponent(quote.id)}&status=unverified`, url.origin), 302);
    }

    const quoteStatusMatch = route.match(/^\/quotes\/([^/]+)$/);
    if (quoteStatusMatch && method === 'GET') {
        const quotes = await sql`
            SELECT id, public_token_hash, name, email, furniture_type, items_json, status,
                   amount_pesewas, admin_note, paid_at, created_at
            FROM quotes WHERE id = ${quoteStatusMatch[1]}
        `;
        const quote = quotes[0];
        const token = text(url.searchParams.get('token'), 128);
        if (!quote || !safeEqual(tokenHash(token), quote.public_token_hash)) {
            return json({ error: 'Quote not found.' }, 404);
        }
        return json({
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
    }

    if (route === '/admin/quotes' && method === 'GET') {
        if (!authorized(request)) return json({ error: 'Admin authorization required.' }, 401);
        const rows = await sql`
            SELECT id, name, email, phone, location, delivery_location, furniture_type, dimensions, finish,
                   budget_range, required_by, notes, items_json, status, amount_pesewas,
                   admin_note, created_at
            FROM quotes ORDER BY created_at DESC LIMIT 200
        `;
        return json(rows.map(row => ({ ...row, items: JSON.parse(row.items_json) })));
    }

    const adminQuoteMatch = route.match(/^\/admin\/quotes\/([^/]+)$/);
    if (adminQuoteMatch && method === 'PATCH') {
        if (!authorized(request)) return json({ error: 'Admin authorization required.' }, 401);
        const body = await readJson(request);
        const amountPesewas = Number(body?.amountPesewas);
        const adminNote = text(body?.adminNote, 1000);
        if (!Number.isSafeInteger(amountPesewas) || amountPesewas < 100) {
            return json({ error: 'Approved amount must be at least GHS 1.00, in pesewas.' }, 400);
        }
        const rows = await sql`
            UPDATE quotes SET status = 'approved', amount_pesewas = ${amountPesewas}, admin_note = ${adminNote}
            WHERE id = ${adminQuoteMatch[1]} AND status = 'pending'
            RETURNING id
        `;
        if (!rows.length) return json({ error: 'Pending quote not found.' }, 404);
        return json({ status: 'approved', amountPesewas });
    }

    if (route === '/contact' && method === 'POST') {
        const limited = rateLimited(request, '/contact', 5, 60 * 60_000);
        if (limited) return limited;
        const body = await readJson(request);
        const firstName = text(body?.firstName, 100);
        const lastName = text(body?.lastName, 100);
        const email = text(body?.email, 254).toLowerCase();
        const phone = text(body?.phone, 40);
        const message = text(body?.message, 3000);
        if (!firstName || !validEmail(email) || !message) {
            return json({ error: 'First name, valid email and message are required.' }, 400);
        }
        await sql`
            INSERT INTO contact_messages (id, first_name, last_name, email, phone, message)
            VALUES (${crypto.randomUUID()}, ${firstName}, ${lastName}, ${email}, ${phone}, ${message})
        `;
        return json({ message: 'Thanks. Your message has been stored for LUXE_HOMES.' }, 201);
    }

    if (route === '/admin/contact-messages' && method === 'GET') {
        if (!authorized(request)) return json({ error: 'Admin authorization required.' }, 401);
        const rows = await sql`
            SELECT id, first_name, last_name, email, phone, message, created_at
            FROM contact_messages ORDER BY created_at DESC LIMIT 200
        `;
        return json(rows);
    }

    if (route === '/newsletter' && method === 'POST') {
        const limited = rateLimited(request, '/newsletter', 5, 60 * 60_000);
        if (limited) return limited;
        const body = await readJson(request);
        const email = text(body?.email, 254).toLowerCase();
        if (!validEmail(email)) return json({ error: 'Enter a valid email address.' }, 400);
        await sql`INSERT INTO newsletter_subscribers (email) VALUES (${email}) ON CONFLICT (email) DO NOTHING`;
        return json({ message: 'You are on the LUXE_HOMES updates list.' }, 201);
    }

    if (route === '/paystack/webhook' && method === 'POST') {
        if (!process.env.PAYSTACK_SECRET_KEY) return new Response(null, { status: 503 });
        const rawBody = Buffer.from(await request.arrayBuffer());
        if (rawBody.length > 100 * 1024) return new Response(null, { status: 413 });
        const signature = request.headers.get('x-paystack-signature');
        const expected = crypto.createHmac('sha512', process.env.PAYSTACK_SECRET_KEY).update(rawBody).digest('hex');
        if (!safeEqual(signature, expected)) return new Response(null, { status: 401 });
        let event;
        try {
            event = JSON.parse(rawBody.toString('utf8'));
        } catch {
            return new Response(null, { status: 400 });
        }
        if (event.event === 'charge.success' && event.data?.reference) {
            const quotes = await sql`
                SELECT id, amount_pesewas FROM quotes WHERE paystack_reference = ${event.data.reference}
            `;
            const quote = quotes[0];
            if (quote && event.data.currency === 'GHS' && event.data.amount === quote.amount_pesewas) {
                await sql`UPDATE quotes SET status = 'paid', paid_at = CURRENT_TIMESTAMP
                    WHERE id = ${quote.id} AND status = 'approved'`;
            }
        }
        return new Response(null, { status: 200 });
    }

    return json({ error: 'API route not found.' }, 404);
}

function authorized(request) {
    const expected = process.env.ADMIN_API_TOKEN;
    const provided = request.headers.get('authorization')?.replace(/^Bearer\s+/i, '');
    return Boolean(expected && expected.length >= 32 && safeEqual(provided, expected));
}

export default {
    async fetch(request) {
        const url = new URL(request.url);
        const routeValue = url.searchParams.get('__luxe_route');
        const route = `/${(routeValue ?? '').replace(/^\/+|\/+$/g, '')}`;
        try {
            const sql = getSql();
            await ensureSchema(sql);
            return await handle(request, route, url, sql);
        } catch (error) {
            if (error instanceof HttpError) return json({ error: error.message }, error.status);
            console.error('LUXE_HOMES Vercel API request failed.', error);
            return json({ error: 'The server could not complete this request.' }, 500);
        }
    }
};
