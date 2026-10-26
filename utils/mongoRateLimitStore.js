// express-rate-limit store that keeps hit counts in MongoDB, so limits survive
// restarts and are shared by every server instance using the same database.
const mongoose = require('mongoose');

class MongoRateLimitStore {
    localKeys = false; // counts are shared between instances

    constructor({ collectionName = 'ratelimits', prefix = '' } = {}) {
        this.collectionName = collectionName;
        this.prefix = prefix;
    }

    init(options) {
        this.windowMs = options.windowMs;
    }

    // The limiter is created before the database connects, so the collection and its
    // index are set up on first use (requests only arrive once the app is connected).
    async ready() {
        this.collection ??= mongoose.connection.collection(this.collectionName);
        // MongoDB deletes each entry once its window has ended
        this.indexReady ??= this.collection.createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 })
            .catch(err => {
                this.indexReady = undefined; // try again next time
                console.error('Could not create the rate-limit index', err);
            });
        await this.indexReady;
        return this.collection;
    }

    key(key) {
        return this.prefix + key;
    }

    async get(key) {
        const collection = await this.ready();
        const doc = await collection.findOne({ _id: this.key(key), expiresAt: { $gt: new Date() } });
        return doc ? { totalHits: doc.hits, resetTime: doc.expiresAt } : undefined;
    }

    // One atomic update: count the hit, or start a new window if the old one has ended
    async increment(key) {
        const now = new Date();
        const windowEnd = new Date(now.getTime() + this.windowMs);
        const active = { $gt: ['$expiresAt', now] };
        const collection = await this.ready();
        const doc = await collection.findOneAndUpdate(
            { _id: this.key(key) },
            [{ $set: {
                hits: { $cond: [active, { $add: ['$hits', 1] }, 1] },
                expiresAt: { $cond: [active, '$expiresAt', windowEnd] },
            } }],
            { upsert: true, returnDocument: 'after' },
        );
        return { totalHits: doc.hits, resetTime: doc.expiresAt };
    }

    async decrement(key) {
        const collection = await this.ready();
        await collection.updateOne(
            { _id: this.key(key), expiresAt: { $gt: new Date() }, hits: { $gt: 0 } },
            { $inc: { hits: -1 } },
        );
    }

    async resetKey(key) {
        const collection = await this.ready();
        await collection.deleteOne({ _id: this.key(key) });
    }
}

module.exports = MongoRateLimitStore;
