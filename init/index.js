// Seeds the database with sample listings: `npm run seed`
// Replaces ALL listings and reviews. The sample listings are owned by, in order of preference:
//   1. the user whose _id is in SEED_OWNER_ID,
//   2. the owner already named in init.js, if that user exists in this database,
//   3. a "demo" user, created if needed (its password is printed once).
const path = require('path');
const crypto = require('crypto');
try {
    process.loadEnvFile(path.join(__dirname, '../.env'));
} catch (err) {
    if (err.code !== 'ENOENT') throw err;
}

if (process.env.DNS_SERVERS) {
    require('dns').setServers(process.env.DNS_SERVERS.split(',').map(s => s.trim()));
}

const mongoose = require('mongoose');
const initData = require('./init.js');
const Listing = require('../models/listing.js');
const Review = require('../models/review.js');
const User = require('../models/user.js');

async function findOwner() {
    if (process.env.SEED_OWNER_ID) {
        const user = await User.findById(process.env.SEED_OWNER_ID);
        if (!user) throw new Error(`SEED_OWNER_ID ${process.env.SEED_OWNER_ID} is not a user in this database`);
        return user;
    }
    const seedOwner = await User.findById(initData.data[0].owner).catch(() => null);
    if (seedOwner) return seedOwner;

    const existingDemo = await User.findOne({ username: 'demo' });
    if (existingDemo) return existingDemo;
    const password = crypto.randomBytes(9).toString('base64url');
    const demo = await User.register(new User({ username: 'demo', email: 'demo@example.com' }), password);
    console.log(`Created user "demo" with password: ${password}  (log in as it to manage the sample listings)`);
    return demo;
}

async function main() {
    await mongoose.connect(process.env.ATLASDB_URL);
    console.log('Connected to DB');

    const owner = await findOwner();
    const data = initData.data.map(obj => ({ ...obj, owner: owner._id }));

    await Listing.deleteMany({});
    await Review.deleteMany({}); // every listing is gone, so their reviews would be orphaned
    await Listing.insertMany(data);
    console.log(`data was initialised (${data.length} listings, owned by "${owner.username}")`);
}

main()
    .catch(err => {
        console.error(err);
        process.exitCode = 1;
    })
    .finally(() => mongoose.disconnect());
