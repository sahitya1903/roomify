// Seeds the database with sample listings: `node init/index.js`
// Optional: SEED_OWNER_ID=<user _id> makes that user the owner of every sample listing.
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
    console.log('Connected to DB');

    let data = initData.data;
    if (process.env.SEED_OWNER_ID) {
        data = data.map(obj => ({ ...obj, owner: process.env.SEED_OWNER_ID }));
    }
    await Listing.deleteMany({});
    await Listing.insertMany(data);
    console.log(`data was initialised (${data.length} listings)`);
}

main()
    .catch(err => {
        console.error(err);
        process.exitCode = 1;
    })
    .finally(() => mongoose.disconnect());
