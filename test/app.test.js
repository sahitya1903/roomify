// End-to-end tests: real Express app + in-memory MongoDB.
// Cloudinary and Mapbox are never called: listings are inserted directly, and
// edits keep the same location and image.
const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { MongoMemoryServer } = require('mongodb-memory-server');

let mongod, server, baseUrl, mongoose, Listing, Review, User;

before(async () => {
    mongod = await MongoMemoryServer.create();
    process.env.NODE_ENV = 'test';
    process.env.ATLASDB_URL = mongod.getUri('roomify');
    process.env.SECRET = 'test-secret';
    process.env.DNS_SERVERS = '';
    process.env.MAP_TOKEN = 'pk.test-token'; // never used to call Mapbox: listings are inserted with coordinates
    process.env.TRUST_PROXY = '1'; // lets each test client have its own IP (separate rate-limit buckets)

    const { app, dbReady } = require('../app.js');
    mongoose = require('mongoose');
    Listing = require('../models/listing.js');
    Review = require('../models/review.js');
    User = require('../models/user.js');
    await dbReady;
    await User.init(); // build the unique email index before tests rely on it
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

let clientCount = 0;

// A tiny browser: keeps the session cookie between requests
class Client {
    cookie = '';
    ip = `10.0.${Math.floor(++clientCount / 250)}.${clientCount % 250}`;

    async request(path, options = {}) {
        const res = await fetch(baseUrl + path, {
            redirect: 'manual',
            ...options,
            headers: { cookie: this.cookie, 'x-forwarded-for': this.ip, ...options.headers },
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
    postMultipart(path, fields) {
        const form = new FormData();
        for (const [key, value] of Object.entries(fields)) form.append(key, value);
        return this.request(path, { method: 'POST', body: form });
    }
    // fetch a page and read the CSRF token from its forms
    async token(path = '/login') {
        const { text } = await this.get(path);
        const match = text.match(/_csrf"? value="([0-9a-f]+)"|_csrf=([0-9a-f]+)/);
        assert.ok(match, `no CSRF token on ${path}`);
        return match[1] || match[2];
    }
    async signup(username) {
        const _csrf = await this.token('/signup');
        const res = await this.post('/signup', { username, email: `${username}@example.com`, password: 'pass1234', _csrf });
        assert.equal(res.location, '/listings', `signup of ${username} failed`);
        this.user = await User.findOne({ username });
        return this.user;
    }
}

let listingCount = 0;
function createListing(fields = {}) {
    listingCount++;
    return Listing.create({
        title: `Listing ${listingCount}`,
        description: 'Nice',
        price: 1500,
        location: 'Goa',
        country: 'India',
        category: 'beaches',
        image: { url: 'https://images.unsplash.com/photo.jpg', filename: 'seed' },
        geometry: { type: 'Point', coordinates: [73.8, 15.5] },
        ...fields,
    });
}

async function addReview(listing, author, rating) {
    const review = await Review.create({ rating, comment: 'ok', author });
    await Listing.updateOne({ _id: listing._id }, { $push: { reviews: review._id } });
    return review;
}

// listing titles on a listings page, in order
function titlesOn(html) {
    return [...html.matchAll(/<h5 class="card-title[^"]*">\s*<b>(.*?)<\/b>/g)].map(m => m[1]);
}

describe('pages and headers', () => {
    it('serves the listings page with security headers', async () => {
        const res = await new Client().get('/listings');
        assert.equal(res.status, 200);
        assert.match(res.headers.get('content-security-policy'), /script-src 'self'/);
        assert.equal(res.headers.get('x-content-type-options'), 'nosniff');
        const styleSrc = res.headers.get('content-security-policy').match(/style-src ([^;]*)/)[1];
        assert.ok(!styleSrc.includes('unsafe-inline'), 'inline styles must not be allowed');
    });

    it('has no inline styles, so the strict CSP does not break pages', async () => {
        const owner = await new Client().signup('styleowner');
        const listing = await createListing({ owner: owner._id });
        const client = new Client();
        for (const path of ['/listings', `/listings/${listing._id}`, '/login', '/signup', '/privacy']) {
            const { text } = await client.get(path);
            assert.ok(!/<style|style="/.test(text), `inline style on ${path}`);
        }
    });

    it('shows each flash message only once', async () => {
        const client = new Client();
        await client.get('/listings/000000000000000000000000');
        assert.match((await client.get('/listings')).text, /listing you requested does not exist/);
        assert.ok(!(await client.get('/listings')).text.includes('listing you requested does not exist'));
    });

    it('reports health', async () => {
        assert.equal((await new Client().get('/healthz')).status, 200);
    });

    it('serves the privacy and terms pages linked from the footer', async () => {
        const client = new Client();
        assert.equal((await client.get('/privacy')).status, 200);
        assert.equal((await client.get('/terms')).status, 200);
        const footer = (await client.get('/privacy')).text;
        assert.match(footer, /href="https:\/\/github\.com\/sahitya1903\/roomify" aria-label="Roomify on GitHub"/);
    });

    it('returns 404 for unknown pages and invalid ids', async () => {
        const client = new Client();
        assert.equal((await client.get('/nope')).status, 404);
        assert.equal((await client.get('/listings/not-an-id')).status, 404);
    });

    it('gives each page its own title', async () => {
        const owner = await new Client().signup('titleowner');
        const listing = await createListing({ owner: owner._id, title: 'Tom & Jerry <Hut>' });
        const client = new Client();
        const titleOf = async path => (await client.get(path)).text.match(/<title>(.*?)<\/title>/)[1];
        assert.equal(await titleOf('/listings'), 'Explore stays · Roomify');
        assert.equal(await titleOf(`/listings/${listing._id}`), 'Tom &amp; Jerry &lt;Hut&gt; · Roomify');
        assert.equal(await titleOf('/login'), 'Log in · Roomify');
        assert.equal(await titleOf('/signup'), 'Sign up · Roomify');
        assert.equal(await titleOf('/privacy'), 'Privacy · Roomify');
        assert.equal(await titleOf('/nope'), 'Page not found · Roomify');
    });

    it('serves a favicon and a current copyright line', async () => {
        const client = new Client();
        const icon = await client.get('/favicon.svg');
        assert.equal(icon.status, 200);
        assert.match(icon.headers.get('content-type'), /image\/svg\+xml/);
        const { text } = await client.get('/listings');
        assert.match(text, /<link rel="icon" href="\/favicon\.svg"/);
        assert.ok(text.includes(`&copy; ${new Date().getFullYear()} Roomify`));
        assert.ok(!text.includes('Private Limited'));
    });

    it('uses only responsive column offsets, so pages fit on phones', async () => {
        const owner = await new Client().signup('gridowner');
        const listing = await createListing({ owner: owner._id });
        await addReview(listing, owner._id, 5);
        const client = new Client();
        for (const path of ['/listings', `/listings/${listing._id}`, '/login', '/signup', '/nope']) {
            const { text } = await client.get(path);
            assert.ok(!/\boffset-\d/.test(text), `fixed offset column on ${path}`);
        }
    });

    it('redirects for a listing that does not exist', async () => {
        const res = await new Client().get('/listings/000000000000000000000000');
        assert.equal(res.location, '/listings');
    });
});

describe('CSRF and auth', () => {
    it('shows hosting and account links that match the visitor', async () => {
        const client = new Client();
        const guest = (await client.get('/listings')).text;
        assert.match(guest, />Become a host</);
        assert.match(guest, /<b>Sign up<\/b>/);
        assert.ok(!guest.includes('Add a listing'));
        await client.signup('navuser');
        const member = (await client.get('/listings')).text;
        assert.match(member, />Add a listing</);
        assert.match(member, /<b>Log out<\/b>/);
        assert.ok(!member.includes('Become a host'));
    });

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

    it('validates signup and refills the form without the password', async () => {
        const client = new Client();
        const _csrf = await client.token('/signup');
        const res = await client.post('/signup', { username: 'shorty', email: 'shorty@example.com', password: 'short', _csrf });
        assert.equal(res.location, '/signup');
        const page = await client.get('/signup');
        assert.match(page.text, /Password length must be at least 8 characters long/);
        assert.match(page.text, /value="shorty"/);
        assert.match(page.text, /value="shorty@example.com"/);
        assert.ok(!page.text.includes('value="short"'));
        assert.equal(await User.exists({ username: 'shorty' }), null);
    });

    it('rejects a second account with the same email (any letter case)', async () => {
        await new Client().signup('emailowner');
        const client = new Client();
        const _csrf = await client.token('/signup');
        const res = await client.post('/signup', { username: 'copycat', email: 'EmailOwner@Example.com', password: 'pass1234', _csrf });
        assert.equal(res.location, '/signup');
        assert.match((await client.get('/signup')).text, /An account with that email already exists/);
        assert.equal(await User.exists({ username: 'copycat' }), null);
    });

    it('rejects a taken username with a clear message', async () => {
        const client = new Client();
        const _csrf = await client.token('/signup');
        await client.post('/signup', { username: 'alice', email: 'other@example.com', password: 'pass1234', _csrf });
        assert.match((await client.get('/signup')).text, /That username is already taken/);
    });
});

describe('search, filters and pagination', () => {
    it('searches title, location and country, case-insensitively', async () => {
        await createListing({ title: 'Zebra Lodge', location: 'Nairobi', country: 'Kenya' });
        await createListing({ title: 'Quiet Flat', location: 'Zebraville', country: 'Peru' });
        await createListing({ title: 'Other Place', location: 'Oslo', country: 'Norway' });
        const page = await new Client().get('/listings?q=zEbRa');
        assert.deepEqual(titlesOn(page.text).sort(), ['Quiet Flat', 'Zebra Lodge']);
        assert.match(page.text, /2 stays/);
        assert.match(page.text, /name="q" value="zEbRa"/);
    });

    it('treats search text literally (no regex injection)', async () => {
        const res = await new Client().get('/listings?q=' + encodeURIComponent('(.*'));
        assert.equal(res.status, 200);
        assert.match(res.text, /No stays found/);
    });

    it('filters by category and ignores unknown categories', async () => {
        await createListing({ title: 'Igloo Stay', category: 'domes' });
        const page = await new Client().get('/listings?category=domes');
        assert.deepEqual(titlesOn(page.text), ['Igloo Stay']);
        assert.match(page.text, /class="filter active"/);

        const unknown = await new Client().get('/listings?category=nonsense');
        assert.equal(unknown.status, 200);
        assert.ok(titlesOn(unknown.text).length > 1);
    });

    it('paginates 12 listings per page and keeps filters in page links', async () => {
        for (let i = 1; i <= 14; i++) await createListing({ title: `Pagetest ${i}` });
        const client = new Client();
        const first = await client.get('/listings?q=Pagetest');
        assert.equal(titlesOn(first.text).length, 12);
        assert.match(first.text, /href="\/listings\?q=Pagetest&amp;page=2"/);
        const second = await client.get('/listings?q=Pagetest&page=2');
        assert.deepEqual(titlesOn(second.text), ['Pagetest 13', 'Pagetest 14']);
        const tooFar = await client.get('/listings?q=Pagetest&page=99');
        assert.equal(tooFar.status, 200);
    });

    it('sorts Trending by average rating, then number of reviews', async () => {
        const author = new mongoose.Types.ObjectId();
        const good = await createListing({ title: 'Trendy Good' });
        const best = await createListing({ title: 'Trendy Best' });
        const popular = await createListing({ title: 'Trendy Popular' });
        await createListing({ title: 'Trendy None' });
        await addReview(good, author, 4);
        await addReview(best, author, 5);
        await addReview(popular, author, 4);
        await addReview(popular, author, 4);
        const page = await new Client().get('/listings?q=Trendy&sort=trending');
        assert.deepEqual(titlesOn(page.text), ['Trendy Best', 'Trendy Popular', 'Trendy Good', 'Trendy None']);
    });
});

describe('ratings and prices', () => {
    it('shows average rating and review count on cards and the listing page', async () => {
        const author = new mongoose.Types.ObjectId();
        const listing = await createListing({ title: 'Rated Place' });
        await addReview(listing, author, 5);
        await addReview(listing, author, 4);
        const index = await new Client().get('/listings?q=Rated%20Place');
        assert.match(index.text, /fa-star" aria-hidden="true"><\/i> 4\.5\s*<span class="text-muted">\(2\)/);
        assert.match(index.text, /average rating from 2 reviews/);
        const show = await new Client().get(`/listings/${listing._id}`);
        assert.match(show.text, /<b>4\.5<\/b>\s*&middot; 2 reviews/);
        assert.match(show.text, /Rated: 5 stars/);
        assert.match(show.text, /Rated: 4 stars/);
    });

    it('shows prices with and without 18% GST', async () => {
        await createListing({ title: 'Taxed Place', price: 1500 });
        const page = await new Client().get('/listings?q=Taxed');
        assert.match(page.text, /&#8377;1,500\/night/);
        assert.match(page.text, /&#8377;1,770\/night\s*<i>incl\. 18% GST<\/i>/);
    });
});

describe('listings and reviews', () => {
    it('does not leak user emails or raw HTML from listing data', async () => {
        const owner = await new Client().signup('owner1');
        const listing = await createListing({ owner: owner._id, title: 'Beach </script><script>alert(1)</script>' });
        const res = await new Client().get(`/listings/${listing._id}`);
        assert.equal(res.status, 200);
        assert.ok(!res.text.includes('owner1@example.com'));
        assert.ok(!res.text.includes('</script><script>alert(1)'));
        const json = res.text.match(/<script type="application\/json" id="map-data">(.*?)<\/script>/s)[1];
        assert.equal(JSON.parse(json).title, listing.title);
    });

    it('loads the map only on listing pages, and only with a Mapbox token', async () => {
        const listing = await createListing({ location: 'Calangute', country: 'India' });
        const client = new Client();
        const withMap = (await client.get(`/listings/${listing._id}`)).text;
        assert.match(withMap, /<div id="map"/);
        assert.match(withMap, /api\.mapbox\.com\/mapbox-gl-js\/v[\d.]+\/mapbox-gl\.js/);
        assert.ok(!(await client.get('/listings')).text.includes('mapbox-gl'), 'Mapbox loaded on a page without a map');

        const token = process.env.MAP_TOKEN;
        delete process.env.MAP_TOKEN;
        try {
            const noMap = (await client.get(`/listings/${listing._id}`)).text;
            assert.ok(!noMap.includes('id="map"') && !noMap.includes('mapbox-gl') && !noMap.includes('map-data'));
            assert.match(noMap, /Calangute, India/);
        } finally {
            process.env.MAP_TOKEN = token;
        }
    });

    it('requires login to post a review', async () => {
        const listing = await createListing();
        const client = new Client();
        const _csrf = await client.token('/login');
        const res = await client.post(`/listings/${listing._id}/reviews`, { 'review[rating]': 4, 'review[comment]': 'hi', _csrf });
        assert.equal(res.location, '/login');
        assert.match((await new Client().get(`/listings/${listing._id}`)).text, /Log in<\/a> to leave a review/);
    });

    it('requires a star rating and keeps the comment', async () => {
        const listing = await createListing();
        const client = new Client();
        await client.signup('norating');
        const _csrf = await client.token('/listings');
        const res = await client.post(`/listings/${listing._id}/reviews`, { 'review[rating]': '', 'review[comment]': 'Lovely view', _csrf });
        assert.equal(res.location, `/listings/${listing._id}`);
        const page = await client.get(`/listings/${listing._id}`);
        assert.match(page.text, /Please select a star rating/);
        assert.match(page.text, />Lovely view<\/textarea>/);
        assert.equal((await Listing.findById(listing._id)).reviews.length, 0);
    });

    it('creates a review with the current timestamp and lets only its author delete it', async () => {
        const listing = await createListing();
        const author = new Client();
        await author.signup('reviewer');
        let _csrf = await author.token('/listings');
        const startedAt = Date.now();
        const res = await author.post(`/listings/${listing._id}/reviews`, { 'review[rating]': 5, 'review[comment]': 'Great stay', _csrf });
        assert.equal(res.location, `/listings/${listing._id}`);

        const saved = await Listing.findById(listing._id).populate('reviews');
        const review = saved.reviews[0];
        assert.equal(review.comment, 'Great stay');
        assert.ok(review.createdAt.getTime() >= startedAt - 1000);

        const other = new Client();
        await other.signup('stranger');
        const page = await other.get(`/listings/${listing._id}`);
        assert.ok(!page.text.includes(`reviews/${review._id}?_method=DELETE`));
        _csrf = await other.token('/listings');
        await other.post(`/listings/${listing._id}/reviews/${review._id}?_method=DELETE`, { _csrf });
        assert.ok(await Review.findById(review._id));

        _csrf = await author.token('/listings');
        await author.post(`/listings/${listing._id}/reviews/${review._id}?_method=DELETE`, { _csrf });
        assert.equal(await Review.findById(review._id), null);
    });

    it('allows one review per user and none on your own listing', async () => {
        const host = new Client();
        const owner = await host.signup('hostreviewer');
        const listing = await createListing({ owner: owner._id });

        let _csrf = await host.token('/listings');
        await host.post(`/listings/${listing._id}/reviews`, { 'review[rating]': 5, 'review[comment]': 'Mine is great', _csrf });
        const hostPage = await host.get(`/listings/${listing._id}`);
        assert.match(hostPage.text, /You can&#39;t review your own listing/);
        assert.ok(!hostPage.text.includes('id="review-form"'));

        const guest = new Client();
        await guest.signup('repeatguest');
        _csrf = await guest.token('/listings');
        await guest.post(`/listings/${listing._id}/reviews`, { 'review[rating]': 4, 'review[comment]': 'First', _csrf });
        await guest.post(`/listings/${listing._id}/reviews`, { 'review[rating]': 1, 'review[comment]': 'Second', _csrf });
        const guestPage = await guest.get(`/listings/${listing._id}`);
        assert.match(guestPage.text, /You have reviewed this listing/);
        assert.equal((await Listing.findById(listing._id)).reviews.length, 1);
    });

    it('requires an image and rejects non-image uploads', async () => {
        const client = new Client();
        await client.signup('host');
        const _csrf = await client.token('/listings/new');
        const fields = {
            'listing[title]': 'T', 'listing[description]': 'D', 'listing[price]': '10',
            'listing[location]': 'Goa', 'listing[country]': 'India', 'listing[category]': 'beaches',
        };

        let res = await client.postMultipart(`/listings?_csrf=${_csrf}`, fields);
        assert.equal(res.location, '/listings/new');
        const form = await client.get('/listings/new');
        assert.match(form.text, /Please upload an image/);
        assert.match(form.text, /<option value="beaches" selected>/);

        res = await client.postMultipart(`/listings?_csrf=${_csrf}`, {
            ...fields,
            'listing[image]': new File(['not an image'], 'notes.txt', { type: 'text/plain' }),
        });
        assert.equal(res.status, 400);
        assert.match(res.text, /Only PNG and JPG images are allowed/);
    });

    it('sends the form back with a clear message when a location cannot be looked up', async () => {
        const client = new Client();
        const owner = await client.signup('maphost');
        const png = () => new File([Buffer.from('89504e470d0a1a0a', 'hex')], 'room.png', { type: 'image/png' });
        const fields = {
            'listing[title]': 'Mapless villa', 'listing[description]': 'D', 'listing[price]': '10',
            'listing[location]': 'Calangute', 'listing[country]': 'India', 'listing[category]': 'beaches',
        };
        const token = process.env.MAP_TOKEN;
        try {
            // no token configured
            delete process.env.MAP_TOKEN;
            let _csrf = await client.token('/listings/new');
            let res = await client.postMultipart(`/listings?_csrf=${_csrf}`, { ...fields, 'listing[image]': png() });
            assert.equal(res.location, '/listings/new');
            let form = (await client.get('/listings/new')).text;
            assert.match(form, /Location lookup isn&#39;t set up on this server yet/);
            assert.match(form, /value="Mapless villa"/);

            // a token Mapbox rejects (the test token is malformed, so no request leaves the machine)
            process.env.MAP_TOKEN = 'pk.test-token';
            _csrf = await client.token('/listings/new');
            res = await client.postMultipart(`/listings?_csrf=${_csrf}`, { ...fields, 'listing[image]': png() });
            assert.equal(res.location, '/listings/new');
            form = (await client.get('/listings/new')).text;
            assert.match(form, /Couldn&#39;t reach the map service/);
            assert.equal(await Listing.countDocuments({ title: 'Mapless villa' }), 0);

            // moving an existing listing without a token
            delete process.env.MAP_TOKEN;
            const listing = await createListing({ owner: owner._id });
            _csrf = await client.token(`/listings/${listing._id}/edit`);
            res = await client.postMultipart(`/listings/${listing._id}?_method=PUT&_csrf=${_csrf}`, {
                ...fields, 'listing[image]': new File([], ''),
            });
            assert.equal(res.location, `/listings/${listing._id}/edit`);
            assert.match((await client.get(`/listings/${listing._id}/edit`)).text, /Location lookup isn&#39;t set up/);
            assert.equal((await Listing.findById(listing._id)).location, 'Goa');
        } finally {
            process.env.MAP_TOKEN = token;
        }
    });

    it('lets the owner edit, and sends invalid edits back with their input', async () => {
        const client = new Client();
        const owner = await client.signup('editor');
        const listing = await createListing({ owner: owner._id, title: 'Before', category: undefined });
        const _csrf = await client.token(`/listings/${listing._id}/edit`);
        const url = `/listings/${listing._id}?_method=PUT&_csrf=${_csrf}`;
        const fields = {
            'listing[title]': 'After', 'listing[description]': 'Changed description', 'listing[price]': '2000',
            'listing[location]': 'Goa', 'listing[country]': 'India', 'listing[category]': 'pools',
            // an empty file input, as a browser sends it when no new image is chosen
            'listing[image]': new File([], ''),
        };

        let res = await client.postMultipart(url, { ...fields, 'listing[title]': '' });
        assert.equal(res.location, `/listings/${listing._id}/edit`);
        const form = await client.get(`/listings/${listing._id}/edit`);
        assert.match(form.text, /Title is not allowed to be empty/);
        assert.match(form.text, />Changed description<\/textarea>/);

        res = await client.postMultipart(url, fields);
        assert.equal(res.location, `/listings/${listing._id}`);
        const saved = await Listing.findById(listing._id);
        assert.equal(saved.title, 'After');
        assert.equal(saved.category, 'pools');
        assert.equal(saved.price, 2000);
        assert.equal(saved.image.url, 'https://images.unsplash.com/photo.jpg');
    });

    it('only lets the owner edit a listing', async () => {
        const listing = await createListing();
        const client = new Client();
        await client.signup('notowner');
        const res = await client.get(`/listings/${listing._id}/edit`);
        assert.equal(res.location, `/listings/${listing._id}`);
    });
});

describe('sorting and price filter', () => {
    before(async () => {
        await createListing({ title: 'Sortable Mid', price: 2000 });
        await createListing({ title: 'Sortable Cheap', price: 500 });
        await createListing({ title: 'Sortable Pricey', price: 9000 });
    });

    it('sorts by price both ways and by newest', async () => {
        const client = new Client();
        assert.deepEqual(titlesOn((await client.get('/listings?q=Sortable&sort=price-asc')).text),
            ['Sortable Cheap', 'Sortable Mid', 'Sortable Pricey']);
        assert.deepEqual(titlesOn((await client.get('/listings?q=Sortable&sort=price-desc')).text),
            ['Sortable Pricey', 'Sortable Mid', 'Sortable Cheap']);
        assert.deepEqual(titlesOn((await client.get('/listings?q=Sortable&sort=newest')).text),
            ['Sortable Pricey', 'Sortable Cheap', 'Sortable Mid']);
        assert.equal((await client.get('/listings?q=Sortable&sort=bogus')).status, 200);
    });

    it('filters by price range, swapping a reversed range and ignoring bad values', async () => {
        const client = new Client();
        assert.deepEqual(titlesOn((await client.get('/listings?q=Sortable&maxPrice=2000&sort=price-asc')).text),
            ['Sortable Cheap', 'Sortable Mid']);
        assert.deepEqual(titlesOn((await client.get('/listings?q=Sortable&minPrice=1000&sort=price-asc')).text),
            ['Sortable Mid', 'Sortable Pricey']);
        const swapped = await client.get('/listings?q=Sortable&minPrice=3000&maxPrice=1000');
        assert.deepEqual(titlesOn(swapped.text), ['Sortable Mid']);
        assert.match(swapped.text, /between &#8377;1,000 and &#8377;3,000/);
        assert.equal(titlesOn((await client.get('/listings?q=Sortable&minPrice=-5&maxPrice=abc')).text).length, 3);
    });

    it('keeps search, category and price in the toolbar and links', async () => {
        const page = await new Client().get('/listings?q=Sortable&category=beaches&minPrice=100&sort=price-asc');
        assert.match(page.text, /<input type="hidden" name="q" value="Sortable">/);
        assert.match(page.text, /<input type="hidden" name="category" value="beaches">/);
        assert.match(page.text, /<option value="price-asc" selected>/);
        assert.match(page.text, /<option value="trending" >Trending \(top rated\)<\/option>/);
        assert.match(page.text, /name="minPrice" id="minPrice"[^>]*value="100"/);
        // category links keep the other filters
        assert.match(page.text, /href="\/listings\?q=Sortable&amp;category=pools&amp;sort=price-asc&amp;minPrice=100"/);
    });
});

describe('my listings', () => {
    it('requires login', async () => {
        assert.equal((await new Client().get('/listings/mine')).location, '/login');
    });

    it("shows only the user's own listings, newest first", async () => {
        const client = new Client();
        const me = await client.signup('myhost');
        const other = await new Client().signup('otherhost');
        await createListing({ owner: me._id, title: 'Mine First' });
        await createListing({ owner: other._id, title: 'Not Mine' });
        await createListing({ owner: me._id, title: 'Mine Second' });
        const page = await client.get('/listings/mine');
        assert.equal(page.status, 200);
        assert.deepEqual(titlesOn(page.text), ['Mine Second', 'Mine First']);
        assert.match(page.text, /My listings <span class="text-muted fs-5">\(2\)/);
        assert.match(page.text, /href="\/listings\/mine">My listings<\/a>/);
    });

    it('shows a prompt when the user has no listings', async () => {
        const client = new Client();
        await client.signup('nohost');
        assert.match((await client.get('/listings/mine')).text, /You haven't listed a place yet/);
    });
});

describe('images', () => {
    it('requests resized Cloudinary images and uses the title as alt text', async () => {
        const url = 'https://res.cloudinary.com/demo/image/upload/v1/roomify_DEV/pic.jpg';
        const listing = await createListing({ title: 'Cloudy Pic', image: { url, filename: 'roomify_DEV/pic' } });
        const index = await new Client().get('/listings?q=Cloudy');
        assert.match(index.text, /src="https:\/\/res\.cloudinary\.com\/demo\/image\/upload\/w_600,h_400,c_fill,q_auto,f_auto\/v1\/roomify_DEV\/pic\.jpg"/);
        assert.match(index.text, /alt="Cloudy Pic"/);
        const show = await new Client().get(`/listings/${listing._id}`);
        assert.match(show.text, /upload\/w_1200,c_limit,q_auto,f_auto\//);
    });
});

describe('editing reviews', () => {
    async function setup(name) {
        const listing = await createListing();
        const author = new Client();
        await author.signup(name);
        const _csrf = await author.token('/listings');
        await author.post(`/listings/${listing._id}/reviews`, { 'review[rating]': 2, 'review[comment]': 'Meh', _csrf });
        const review = (await Listing.findById(listing._id).populate('reviews')).reviews[0];
        return { listing, author, review, editUrl: `/listings/${listing._id}/reviews/${review._id}` };
    }

    it('lets the author edit their review and marks it as edited', async () => {
        const { listing, author, review, editUrl } = await setup('editreviewer');
        const form = await author.get(`${editUrl}/edit`);
        assert.equal(form.status, 200);
        assert.match(form.text, /id="first-rate2" name="review\[rating\]" value="2"\s*checked/);
        assert.match(form.text, />Meh<\/textarea>/);
        assert.match((await author.get(`/listings/${listing._id}`)).text, /Edit your review/);

        const _csrf = await author.token(`${editUrl}/edit`);
        const res = await author.post(`${editUrl}?_method=PUT`, { 'review[rating]': 5, 'review[comment]': 'Actually great', _csrf });
        assert.equal(res.location, `/listings/${listing._id}`);
        const saved = await Review.findById(review._id);
        assert.equal(saved.rating, 5);
        assert.equal(saved.comment, 'Actually great');
        assert.ok(saved.editedAt);
        assert.match((await author.get(`/listings/${listing._id}`)).text, /\(edited\)/);
    });

    it('sends an invalid edit back to the edit form with the input kept', async () => {
        const { author, editUrl } = await setup('badeditor');
        const _csrf = await author.token(`${editUrl}/edit`);
        const res = await author.post(`${editUrl}?_method=PUT`, { 'review[rating]': '', 'review[comment]': 'Changed text', _csrf });
        assert.equal(res.location, `${editUrl}/edit`);
        const form = await author.get(`${editUrl}/edit`);
        assert.match(form.text, /Please select a star rating/);
        assert.match(form.text, />Changed text<\/textarea>/);
    });

    it("doesn't let others edit, or edit through another listing's URL", async () => {
        const { listing, author, review, editUrl } = await setup('guardedreviewer');
        const stranger = new Client();
        await stranger.signup('reviewstranger');
        assert.equal((await stranger.get(`${editUrl}/edit`)).location, `/listings/${listing._id}`);
        let _csrf = await stranger.token('/listings');
        await stranger.post(`${editUrl}?_method=PUT`, { 'review[rating]': 1, 'review[comment]': 'Hacked', _csrf });
        assert.equal((await Review.findById(review._id)).comment, 'Meh');

        const otherListing = await createListing();
        const wrongUrl = `/listings/${otherListing._id}/reviews/${review._id}`;
        assert.equal((await author.get(`${wrongUrl}/edit`)).location, `/listings/${otherListing._id}`);
        _csrf = await author.token('/listings');
        await author.post(`${wrongUrl}?_method=PUT`, { 'review[rating]': 1, 'review[comment]': 'Wrong place', _csrf });
        assert.equal((await Review.findById(review._id)).comment, 'Meh');
    });
});

describe('pagination links', () => {
    // page numbers (and gaps) shown in the pagination bar
    const pageItems = html => [...html.matchAll(/<li class="page-item[^"]*">\s*<(?:a|span) class="page-link"[^>]*>\s*([^<]+?)\s*<\/(?:a|span)>/g)]
        .map(m => m[1]).filter(t => t !== 'Previous' && t !== 'Next');

    it('shows the first, last and nearby pages, with gaps collapsed', async () => {
        await Listing.insertMany(Array.from({ length: 12 * 9 }, (_, i) => ({
            title: `Manypages ${i + 1}`, description: 'd', price: 100, location: 'Goa', country: 'India', category: 'farms',
            image: { url: 'https://images.unsplash.com/p.jpg' }, geometry: { type: 'Point', coordinates: [73.8, 15.5] },
        })));
        const client = new Client();
        assert.deepEqual(pageItems((await client.get('/listings?q=Manypages&page=6')).text),
            ['1', '&hellip;', '4', '5', '6', '7', '8', '9']);
        // page 5 of 9: both gaps are a single page, so every number is shown
        assert.deepEqual(pageItems((await client.get('/listings?q=Manypages&page=5')).text),
            ['1', '2', '3', '4', '5', '6', '7', '8', '9']);
        assert.deepEqual(pageItems((await client.get('/listings?q=Manypages')).text),
            ['1', '2', '3', '&hellip;', '9']);
        // a gap of a single page shows that page instead of "…"
        assert.deepEqual(pageItems((await client.get('/listings?q=Manypages&page=4')).text),
            ['1', '2', '3', '4', '5', '6', '&hellip;', '9']);
    });
});

describe('rate-limit store (MongoDB)', () => {
    const MongoRateLimitStore = require('../utils/mongoRateLimitStore.js');

    it('counts hits, starts a new window after it ends, and can decrement and reset', async () => {
        const store = new MongoRateLimitStore({ prefix: 'unit:' });
        store.init({ windowMs: 300 });
        assert.equal((await store.increment('ip')).totalHits, 1);
        assert.equal((await store.increment('ip')).totalHits, 2);
        await store.decrement('ip');
        assert.equal((await store.get('ip')).totalHits, 1);
        await new Promise(resolve => setTimeout(resolve, 350));
        assert.equal(await store.get('ip'), undefined);
        assert.equal((await store.increment('ip')).totalHits, 1, 'a new window starts from 1');
        await store.resetKey('ip');
        assert.equal(await store.get('ip'), undefined);
    });

    it('stores failed login attempts in the database', async () => {
        const client = new Client();
        const _csrf = await client.token('/login');
        await client.post('/login', { username: 'nobody', password: 'wrong', _csrf });
        const doc = await mongoose.connection.collection('ratelimits').findOne({ _id: `auth:${client.ip}` });
        assert.equal(doc.hits, 1);
        assert.ok(doc.expiresAt > new Date());
    });
});

describe('seed script', () => {
    const { execFile } = require('node:child_process');
    const path = require('node:path');
    const runSeed = (env = {}) => new Promise(resolve => {
        execFile(process.execPath, [path.join(__dirname, '../init/index.js')], {
            env: { ...process.env, ATLASDB_URL: mongod.getUri('seedtest'), DNS_SERVERS: '', SEED_OWNER_ID: '', ...env },
        }, (err, stdout, stderr) => resolve({ code: err ? err.code : 0, out: stdout + stderr }));
    });

    it('creates a demo owner on a fresh database, reuses it, and leaves no orphaned reviews', async () => {
        const first = await runSeed();
        assert.equal(first.code, 0, first.out);
        assert.match(first.out, /Created user "demo" with password: \S+/);
        assert.match(first.out, /30 listings, owned by "demo"/);

        const db = mongoose.connection.getClient().db('seedtest');
        await db.collection('reviews').insertOne({ rating: 3, comment: 'old' });
        const second = await runSeed();
        assert.equal(second.code, 0, second.out);
        assert.ok(!second.out.includes('Created user'), 'demo user should be reused');
        assert.equal(await db.collection('listings').countDocuments(), 30);
        assert.equal(await db.collection('reviews').countDocuments(), 0);
        const demo = await db.collection('users').findOne({ username: 'demo' });
        assert.equal(await db.collection('listings').countDocuments({ owner: demo._id }), 30);
    });

    it('fails clearly when SEED_OWNER_ID is not a user', async () => {
        const res = await runSeed({ SEED_OWNER_ID: '000000000000000000000000' });
        assert.notEqual(res.code, 0);
        assert.match(res.out, /SEED_OWNER_ID 000000000000000000000000 is not a user/);
    });
});

describe('rate limiting', () => {
    it('blocks login after 10 attempts from the same address', async () => {
        const client = new Client();
        const _csrf = await client.token('/login');
        for (let i = 0; i < 11; i++) {
            await client.post('/login', { username: 'alice', password: 'wrong', _csrf });
        }
        assert.match((await client.get('/login')).text, /Too many attempts/);
        // another address is not affected
        assert.ok(!(await new Client().get('/login')).text.includes('Too many attempts'));
    });

    it('does not count successful logins', async () => {
        const client = new Client();
        await client.signup('frequentuser');
        for (let i = 0; i < 12; i++) {
            const _csrf = await client.token('/login');
            const res = await client.post('/login', { username: 'frequentuser', password: 'pass1234', _csrf });
            assert.equal(res.location, '/listings', `login ${i + 1} was blocked`);
        }
    });

    it('still counts failed attempts made while logged in as someone else', async () => {
        const client = new Client();
        await client.signup('sneaky');
        const _csrf = await client.token('/login');
        for (let i = 0; i < 11; i++) {
            await client.post('/login', { username: 'alice', password: 'wrong', _csrf });
        }
        assert.match((await client.get('/login')).text, /Too many attempts/);
    });
});
