// One-off: give existing sample listings their category without re-seeding.
// Matches listings by title against init/init.js; other listings are left alone
// (their owners can pick a category on the edit page). Run: `npm run add-categories`
const path = require('path');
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

async function main() {
    await mongoose.connect(process.env.ATLASDB_URL);
    let updated = 0;
    for (const { title, category } of initData.data) {
        const result = await Listing.updateMany({ title, category: { $exists: false } }, { $set: { category } });
        updated += result.modifiedCount;
    }
    const remaining = await Listing.countDocuments({ category: { $exists: false } });
    console.log(`Set a category on ${updated} listing(s). ${remaining} listing(s) still have none.`);
}

main()
    .catch(err => {
        console.error(err);
        process.exitCode = 1;
    })
    .finally(() => mongoose.disconnect());
