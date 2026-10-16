// Listing categories, shown as filters on the listings page and as a choice on the listing form.
// `slug` is what is stored in the database and used in URLs (?category=beaches).
module.exports = [
    { slug: 'rooms', label: 'Rooms', icon: 'fa-solid fa-bed' },
    { slug: 'iconic-cities', label: 'Iconic Cities', icon: 'fa-solid fa-city' },
    { slug: 'hill-stations', label: 'Hill Stations', icon: 'fa-solid fa-mountain-city' },
    { slug: 'forts', label: 'Forts', icon: 'fa-brands fa-fort-awesome' },
    { slug: 'pools', label: 'Pools', icon: 'fa-solid fa-person-swimming' },
    { slug: 'camping', label: 'Camping', icon: 'fa-solid fa-campground' },
    { slug: 'farms', label: 'Farms', icon: 'fa-solid fa-seedling' },
    { slug: 'arctic', label: 'Arctic', icon: 'fa-regular fa-snowflake' },
    { slug: 'islands', label: 'Islands', icon: 'fa-solid fa-sailboat' },
    { slug: 'beaches', label: 'Beaches', icon: 'fa-solid fa-umbrella-beach' },
    { slug: 'domes', label: 'Domes', icon: 'fa-solid fa-landmark-dome' },
];
