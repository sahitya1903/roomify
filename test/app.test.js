// End-to-end tests: real Express app + in-memory MongoDB.
// Cloudinary and Mapbox are not called (no listing is created successfully).
const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { MongoMemoryServer } = require('mongodb-memory-server');

let mongod, server, baseUrl, mongoose, Listing;

before(async () => {
    mongod = await MongoMemoryServer.create();
    process.env.NODE_ENV = 'test';
    process.env.ATLASDB_URL = mongod.getUri('roomify');
    process.env.SECRET = 'test-secret';
    process.env.DNS_SERVERS = '';

    const { app, dbReady } = require('../app.js');
    mongoose = require('mongoose');
    Listing = require('../models/listing.js');
    await dbReady;
    await new Promise(resolve => {
        server = app.listen(0, '127.0.0.1', resolve);
    });
    baseUrl = `http://127.0.0.1:${server.address().port}`;
});

after(async () => {
    await new Promise(resolve => server.close(resolve));
    await mongoose.disconnect();
    await mongod.stop();
});

// A tiny browser: keeps the session cookie between requests
class Client {
    cookie = '';
    async request(path, options = {}) {
        const res = await fetch(baseUrl + path, {
            redirect: 'manual',
            ...options,
            headers: { cookie: this.cookie, ...options.headers },
        });
        const setCookie = res.headers.get('set-cookie');
        if (setCookie) this.cookie = setCookie.split(';')[0];
        return { status: res.status, location: res.headers.get('location'), headers: res.headers, text: await res.text() };
    }
    get(path) {
        return this.request(path);
    }
    post(path, fields) {
        return this.request(path, {
            method: 'POST',
            body: new URLSearchParams(fields),
            headers: { 'content-type': 'application/x-www-form-urlencoded' },
        });
    }
    // fetch a page and read the CSRF token from its forms
    async token(path) {
        const { text } = await this.get(path);
        const match = text.match(/_csrf"? value="([0-9a-f]+)"|_csrf=([0-9a-f]+)/);
        assert.ok(match, `no CSRF token on ${path}`);
        return match[1] || match[2];
    }
    async signup(username) {
        const _csrf = await this.token('/signup');
        const res = await this.post('/signup', { username, email: `${username}@example.com`, password: 'pass1234', _csrf });
        assert.equal(res.location, '/listings');
    }
}

async function createListing(owner) {
    return Listing.create({
        title: 'Beach <b>house</b> </script><script>alert(1)</script>',
        description: 'Nice',
        price: 100,
        location: 'Goa',
        country: 'India',
        image: { url: 'https://images.unsplash.com/photo.jpg', filename: 'seed' },
        owner,
        geometry: { type: 'Point', coordinates: [73.8, 15.5] },
    });
}

describe('pages and headers', () => {
    it('serves the listings page with security headers', async () => {
        const res = await new Client().get('/listings');
        assert.equal(res.status, 200);
        assert.match(res.headers.get('content-security-policy'), /script-src 'self'/);
        assert.equal(res.headers.get('x-content-type-options'), 'nosniff');
    });

    it('reports health', async () => {
        const res = await new Client().get('/healthz');
        assert.equal(res.status, 200);
    });

    it('returns 404 for unknown pages and invalid ids', async () => {
        const client = new Client();
        assert.equal((await client.get('/nope')).status, 404);
        assert.equal((await client.get('/listings/not-an-id')).status, 404);
    });

    it('redirects for a listing that does not exist', async () => {
        const res = await new Client().get('/listings/000000000000000000000000');
        assert.equal(res.location, '/listings');
    });
});

describe('CSRF and auth', () => {
    it('rejects forms without a CSRF token', async () => {
        const res = await new Client().post('/signup', { username: 'x', email: 'x@example.com', password: 'p' });
        assert.equal(res.status, 403);
    });

    it('signs up, logs out only via POST, and logs back in', async () => {
        const client = new Client();
        await client.signup('alice');

        assert.equal((await client.get('/logout')).status, 404);
        const _csrf = await client.token('/listings');
        assert.equal((await client.post('/logout', { _csrf })).location, '/listings');

        const loginToken = await client.token('/login');
        const res = await client.post('/login', { username: 'alice', password: 'pass1234', _csrf: loginToken });
        assert.equal(res.location, '/listings');
    });
});

describe('listings and reviews', () => {
    it('does not leak user emails or raw HTML from listing data', async () => {
        const owner = new Client();
        await owner.signup('owner1');
        const user = await mongoose.model('User').findOne({ username: 'owner1' });
        const listing = await createListing(user._id);

        const res = await new Client().get(`/listings/${listing._id}`);
        assert.equal(res.status, 200);
        assert.ok(!res.text.includes('owner1@example.com'));
        assert.ok(!res.text.includes('</script><script>alert(1)'));
        const json = res.text.match(/<script type="application\/json" id="map-data">(.*?)<\/script>/s)[1];
        assert.equal(JSON.parse(json).title, listing.title);
    });

    it('requires login to post a review', async () => {
        const listing = await createListing();
        const client = new Client();
        const _csrf = await client.token('/login');
        const res = await client.post(`/listings/${listing._id}/reviews`, { 'review[rating]': 4, 'review[comment]': 'hi', _csrf });
        assert.equal(res.location, '/login');
    });

    it('creates a review with the current timestamp and lets only its author delete it', async () => {
        const listing = await createListing();
        const author = new Client();
        await author.signup('reviewer');
        let _csrf = await author.token('/listings');
        const before = Date.now();
        const res = await author.post(`/listings/${listing._id}/reviews`, { 'review[rating]': 5, 'review[comment]': 'Great stay', _csrf });
        assert.equal(res.location, `/listings/${listing._id}`);

        const saved = await Listing.findById(listing._id).populate('reviews');
        const review = saved.reviews[0];
        assert.equal(review.comment, 'Great stay');
        assert.ok(review.createdAt.getTime() >= before - 1000);

        const other = new Client();
        await other.signup('stranger');
        const page = await other.get(`/listings/${listing._id}`);
        assert.ok(!page.text.includes(`reviews/${review._id}?_method=DELETE`));
        _csrf = await other.token('/listings');
        await other.post(`/listings/${listing._id}/reviews/${review._id}?_method=DELETE`, { _csrf });
        assert.ok(await mongoose.model('Review').findById(review._id));

        _csrf = await author.token('/listings');
        await author.post(`/listings/${listing._id}/reviews/${review._id}?_method=DELETE`, { _csrf });
        assert.equal(await mongoose.model('Review').findById(review._id), null);
    });

    it('requires an image and rejects non-image uploads', async () => {
        const client = new Client();
        await client.signup('host');
        const _csrf = await client.token('/listings/new');
        const fields = { title: 'T', description: 'D', price: '10', location: 'Goa', country: 'India' };

        const form = new FormData();
        for (const [key, value] of Object.entries(fields)) form.append(`listing[${key}]`, value);
        let res = await client.request(`/listings?_csrf=${_csrf}`, { method: 'POST', body: form });
        assert.equal(res.location, '/listings/new');

        form.append('listing[image]', new Blob(['not an image'], { type: 'text/plain' }), 'notes.txt');
        res = await client.request(`/listings?_csrf=${_csrf}`, { method: 'POST', body: form });
        assert.equal(res.status, 400);
        assert.match(res.text, /Only PNG and JPG images are allowed/);
    });

    it('only lets the owner edit a listing', async () => {
        const listing = await createListing();
        const client = new Client();
        await client.signup('notowner');
        const res = await client.get(`/listings/${listing._id}/edit`);
        assert.equal(res.location, `/listings/${listing._id}`);
    });
});

describe('rate limiting', () => {
    it('blocks login after 10 attempts', async () => {
        const client = new Client();
        const _csrf = await client.token('/login');
        for (let i = 0; i < 11; i++) {
            await client.post('/login', { username: 'alice', password: 'wrong', _csrf });
        }
        const page = await client.get('/login');
        assert.match(page.text, /Too many attempts/);
    });
});
