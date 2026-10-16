const sampleListings = [
  {
    title: "Cozy Beachfront Cottage",
    description: "Escape to this charming beachfront cottage for a relaxing getaway. Enjoy stunning ocean views and easy access to the beach.",
    image: {
      url: "https://images.unsplash.com/photo-1552733407-5d5c46c3bb3b?auto=format&fit=crop&w=800&q=60",
      filename: "listing_1_beach_cottage"
    },
    price: 1500,
    location: "Malibu",
    country: "United States",
    category: "beaches",
    reviews: [],
    owner: "69fc2416547891b7aebf0880",
    geometry: {
      type: "Point",
      coordinates: [-118.7798, 34.0259]
    }
  },
  {
    title: "Modern Loft in Downtown",
    description: "Stay in the heart of the city in this stylish loft apartment. Perfect for urban explorers!",
    image: {
      url: "https://images.unsplash.com/photo-1501785888041-af3ef285b470?auto=format&fit=crop&w=800&q=60",
      filename: "listing_2_modern_loft"
    },
    price: 1200,
    location: "New York City",
    country: "United States",
    category: "iconic-cities",
    reviews: [],
    owner: "69fc2416547891b7aebf0880",
    geometry: {
      type: "Point",
      coordinates: [-74.0060, 40.7128]
    }
  },
  {
    title: "Mountain Retreat",
    description: "Unplug and unwind in this peaceful mountain cabin. Surrounded by nature, it's a perfect place to recharge.",
    image: {
      url: "https://images.unsplash.com/photo-1571896349842-33c89424de2d?auto=format&fit=crop&w=800&q=60",
      filename: "listing_3_mountain_retreat"
    },
    price: 1000,
    location: "Aspen",
    country: "United States",
    category: "hill-stations",
    reviews: [],
    owner: "69fc2416547891b7aebf0880",
    geometry: {
      type: "Point",
      coordinates: [-106.8175, 39.1911]
    }
  },
    {
    title: "Historic Villa in Tuscany",
    description: "Experience the charm of Tuscany in this beautifully restored villa. Explore the rolling hills and vineyards.",
    image: {
        url: "https://images.unsplash.com/photo-1566073771259-6a8506099945?auto=format&fit=crop&w=800&q=60",
        filename: "listing_4_tuscany_villa"
    },
    price: 2500,
    location: "Florence",
    country: "Italy",
    category: "iconic-cities",
    reviews: [],
    owner: "69fc2416547891b7aebf0880",
    geometry: {
        type: "Point",
        coordinates: [11.2558, 43.7696]
    }
    },
    {
    title: "Secluded Treehouse Getaway",
    description: "Live among the treetops in this unique treehouse retreat. A true nature lover's paradise.",
    image: {
        url: "https://images.unsplash.com/photo-1520250497591-112f2f40a3f4?auto=format&fit=crop&w=800&q=60",
        filename: "listing_5_treehouse"
    },
    price: 800,
    location: "Portland",
    country: "United States",
    category: "camping",
    reviews: [],
    owner: "69fc2416547891b7aebf0880",
    geometry: {
        type: "Point",
        coordinates: [-122.6765, 45.5231]
    }
    },
    {
    title: "Beachfront Paradise",
    description: "Step out of your door onto the sandy beach. This beachfront condo offers the ultimate relaxation.",
    image: {
        url: "https://images.unsplash.com/photo-1571003123894-1f0594d2b5d9?auto=format&fit=crop&w=800&q=60",
        filename: "listing_6_beach_paradise"
    },
    price: 2000,
    location: "Cancun",
    country: "Mexico",
    category: "beaches",
    reviews: [],
    owner: "69fc2416547891b7aebf0880",
    geometry: {
        type: "Point",
        coordinates: [-86.8515, 21.1619]
    }
    },
    {
    title: "Rustic Cabin by the Lake",
    description: "Spend your days fishing and kayaking on the serene lake. This cozy cabin is perfect for outdoor enthusiasts.",
    image: {
        url: "https://images.unsplash.com/photo-1464822759023-fed622ff2c3b?auto=format&fit=crop&w=800&q=60",
        filename: "listing_7_lake_cabin"
    },
    price: 900,
    location: "Lake Tahoe",
    country: "United States",
    category: "camping",
    reviews: [],
    owner: "69fc2416547891b7aebf0880",
    geometry: {
        type: "Point",
        coordinates: [-120.0324, 39.0968]
    }
    },
    {
    title: "Luxury Penthouse with City Views",
    description: "Indulge in luxury living with panoramic city views from this stunning penthouse apartment.",
    image: {
        url: "https://images.unsplash.com/photo-1622396481328-9b1b78cdd9fd?auto=format&fit=crop&w=800&q=60",
        filename: "listing_8_penthouse"
    },
    price: 3500,
    location: "Los Angeles",
    country: "United States",
    category: "iconic-cities",
    reviews: [],
    owner: "69fc2416547891b7aebf0880",
    geometry: {
        type: "Point",
        coordinates: [-118.2437, 34.0522]
    }
    },
    {
    title: "Ski-In/Ski-Out Chalet",
    description: "Hit the slopes right from your doorstep in this ski-in/ski-out chalet in the Swiss Alps.",
    image: {
        url: "https://images.unsplash.com/photo-1502784444187-359ac186c5bb?auto=format&fit=crop&w=800&q=60",
        filename: "listing_9_ski_chalet"
    },
    price: 3000,
    location: "Verbier",
    country: "Switzerland",
    category: "arctic",
    reviews: [],
    owner: "69fc2416547891b7aebf0880",
    geometry: {
        type: "Point",
        coordinates: [7.2286, 46.0961]
    }
    },
    {
    title: "Safari Lodge in the Serengeti",
    description: "Experience the thrill of the wild in a comfortable safari lodge. Witness the Great Migration up close.",
    image: {
        url: "https://images.unsplash.com/photo-1493246507139-91e8fad9978e?auto=format&fit=crop&w=800&q=60",
        filename: "listing_10_safari_lodge"
    },
    price: 4000,
    location: "Serengeti National Park",
    country: "Tanzania",
    category: "camping",
    reviews: [],
    owner: "69fc2416547891b7aebf0880",
    geometry: {
        type: "Point",
        coordinates: [34.6857, -2.3333]
    }
    },
    {
    title: "Historic Canal House",
    description: "Stay in a piece of history in this beautifully preserved canal house in Amsterdam's iconic district.",
    image: {
        url: "https://images.unsplash.com/photo-1504280390367-361c6d9f38f4?auto=format&fit=crop&w=800&q=60",
        filename: "listing_11_canal_house"
    },
    price: 1800,
    location: "Amsterdam",
    country: "Netherlands",
    category: "iconic-cities",
    reviews: [],
    owner: "69fc2416547891b7aebf0880",
    geometry: {
        type: "Point",
        coordinates: [4.9041, 52.3676]
    }
    },
    {
    title: "Private Island Retreat",
    description: "Have an entire island to yourself for a truly exclusive and unforgettable vacation experience.",
    image: {
        url: "https://images.unsplash.com/photo-1618140052121-39fc6db33972?auto=format&fit=crop&w=800&q=60",
        filename: "listing_12_private_island"
    },
    price: 10000,
    location: "Fiji",
    country: "Fiji",
    category: "islands",
    reviews: [],
    owner: "69fc2416547891b7aebf0880",
    geometry: {
        type: "Point",
        coordinates: [178.0650, -17.7134]
    }
    },
    {
    title: "Charming Cottage in the Cotswolds",
    description: "Escape to the picturesque Cotswolds in this quaint and charming cottage with a thatched roof.",
    image: {
        url: "https://images.unsplash.com/photo-1602088113235-229c19758e9f?auto=format&fit=crop&w=800&q=60",
        filename: "listing_13_cotswolds_cottage"
    },
    price: 1200,
    location: "Cotswolds",
    country: "United Kingdom",
    category: "farms",
    reviews: [],
    owner: "69fc2416547891b7aebf0880",
    geometry: {
        type: "Point",
        coordinates: [-1.8433, 51.8330]
    }
    },
    {
    title: "Historic Brownstone in Boston",
    description: "Step back in time in this elegant historic brownstone located in the heart of Boston.",
    image: {
        url: "https://images.unsplash.com/photo-1533619239233-6280475a633a?auto=format&fit=crop&w=800&q=60",
        filename: "listing_14_boston_brownstone"
    },
    price: 2200,
    location: "Boston",
    country: "United States",
    category: "rooms",
    reviews: [],
    owner: "69fc2416547891b7aebf0880",
    geometry: {
        type: "Point",
        coordinates: [-71.0589, 42.3601]
    }
    },
    {
    title: "Beachfront Bungalow in Bali",
    description: "Relax on the sandy shores of Bali in this beautiful beachfront bungalow with a private pool.",
    image: {
        url: "https://images.unsplash.com/photo-1602391833977-358a52198938?auto=format&fit=crop&w=800&q=60",
        filename: "listing_15_bali_bungalow"
    },
    price: 1800,
    location: "Bali",
    country: "Indonesia",
    category: "beaches",
    reviews: [],
    owner: "69fc2416547891b7aebf0880",
    geometry: {
        type: "Point",
        coordinates: [115.1889, -8.4095]
    }
    },
    {
    title: "Mountain View Cabin in Banff",
    description: "Enjoy breathtaking mountain views from this cozy cabin in the Canadian Rockies.",
    image: {
        url: "https://images.unsplash.com/photo-1521401830884-6c03c1c87ebb?auto=format&fit=crop&w=800&q=60",
        filename: "listing_16_banff_cabin"
    },
    price: 1500,
    location: "Banff",
    country: "Canada",
    category: "hill-stations",
    reviews: [],
    owner: "69fc2416547891b7aebf0880",
    geometry: {
        type: "Point",
        coordinates: [-115.5708, 51.1784]
    }
    },
    {
    title: "Art Deco Apartment in Miami",
    description: "Step into the glamour of the 1920s in this stylish Art Deco apartment in South Beach.",
    image: {
        url: "https://plus.unsplash.com/premium_photo-1670963964797-942df1804579?auto=format&fit=crop&w=800&q=60",
        filename: "listing_17_miami_artdeco"
    },
    price: 1600,
    location: "Miami",
    country: "United States",
    category: "rooms",
    reviews: [],
    owner: "69fc2416547891b7aebf0880",
    geometry: {
        type: "Point",
        coordinates: [-80.1918, 25.7617]
    }
    },
    {
    title: "Tropical Villa in Phuket",
    description: "Escape to a tropical paradise in this luxurious villa with a private infinity pool in Phuket.",
    image: {
        url: "https://images.unsplash.com/photo-1470165301023-58dab8118cc9?auto=format&fit=crop&w=800&q=60",
        filename: "listing_18_phuket_villa"
    },
    price: 3000,
    location: "Phuket",
    country: "Thailand",
    category: "pools",
    reviews: [],
    owner: "69fc2416547891b7aebf0880",
    geometry: {
        type: "Point",
        coordinates: [98.3381, 7.8804]
    }
    },
    {
    title: "Historic Castle in Scotland",
    description: "Live like royalty in this historic castle in the Scottish Highlands. Explore the rugged beauty of the area.",
    image: {
        url: "https://images.unsplash.com/photo-1585543805890-6051f7829f98?auto=format&fit=crop&w=800&q=60",
        filename: "listing_19_scotland_castle"
    },
    price: 4000,
    location: "Scottish Highlands",
    country: "United Kingdom",
    category: "forts",
    reviews: [],
    owner: "69fc2416547891b7aebf0880",
    geometry: {
        type: "Point",
        coordinates: [-4.2026, 57.1200]
    }
    },
    {
    title: "Desert Oasis in Dubai",
    description: "Experience luxury in the middle of the desert in this opulent oasis in Dubai with a private pool.",
    image: {
        url: "https://images.unsplash.com/photo-1518684079-3c830dcef090?auto=format&fit=crop&w=800&q=60",
        filename: "listing_20_dubai_oasis"
    },
    price: 5000,
    location: "Dubai",
    country: "United Arab Emirates",
    category: "domes",
    reviews: [],
    owner: "69fc2416547891b7aebf0880",
    geometry: {
        type: "Point",
        coordinates: [55.2708, 25.2048]
    }
    },
    {
    title: "Rustic Log Cabin in Montana",
    description: "Unplug and unwind in this cozy log cabin surrounded by the natural beauty of Montana.",
    image: {
        url: "https://images.unsplash.com/photo-1586375300773-8384e3e4916f?auto=format&fit=crop&w=800&q=60",
        filename: "listing_21_montana_cabin"
    },
    price: 1100,
    location: "Montana",
    country: "United States",
    category: "hill-stations",
    reviews: [],
    owner: "69fc2416547891b7aebf0880",
    geometry: {
        type: "Point",
        coordinates: [-110.3626, 46.8797]
    }
    },
    {
    title: "Beachfront Villa in Greece",
    description: "Enjoy the crystal-clear waters of the Mediterranean in this beautiful beachfront villa on a Greek island.",
    image: {
        url: "https://images.unsplash.com/photo-1602343168117-bb8ffe3e2e9f?auto=format&fit=crop&w=800&q=60",
        filename: "listing_22_greece_villa"
    },
    price: 2500,
    location: "Mykonos",
    country: "Greece",
    category: "islands",
    reviews: [],
    owner: "69fc2416547891b7aebf0880",
    geometry: {
        type: "Point",
        coordinates: [25.3289, 37.4467]
    }
    },
    {
    title: "Eco-Friendly Treehouse Retreat",
    description: "Stay in an eco-friendly treehouse nestled in the forest. It's the perfect escape for nature lovers.",
    image: {
        url: "https://images.unsplash.com/photo-1488462237308-ecaa28b729d7?auto=format&fit=crop&w=800&q=60",
        filename: "listing_23_eco_treehouse"
    },
    price: 750,
    location: "Costa Rica",
    country: "Costa Rica",
    category: "camping",
    reviews: [],
    owner: "69fc2416547891b7aebf0880",
    geometry: {
        type: "Point",
        coordinates: [-84.0907, 9.9281]
    }
    },
    {
    title: "Historic Cottage in Charleston",
    description: "Experience the charm of historic Charleston in this beautifully restored cottage with a private garden.",
    image: {
        url: "https://images.unsplash.com/photo-1587381420270-3e1a5b9e6904?auto=format&fit=crop&w=800&q=60",
        filename: "listing_24_charleston_cottage"
    },
    price: 1600,
    location: "Charleston",
    country: "United States",
    category: "rooms",
    reviews: [],
    owner: "69fc2416547891b7aebf0880",
    geometry: {
        type: "Point",
        coordinates: [-79.9311, 32.7765]
    }
    },
    {
    title: "Modern Apartment in Tokyo",
    description: "Explore the vibrant city of Tokyo from this modern and centrally located apartment.",
    image: {
        url: "https://images.unsplash.com/photo-1480796927426-f609979314bd?auto=format&fit=crop&w=800&q=60",
        filename: "listing_25_tokyo_apartment"
    },
    price: 2000,
    location: "Tokyo",
    country: "Japan",
    category: "iconic-cities",
    reviews: [],
    owner: "69fc2416547891b7aebf0880",
    geometry: {
        type: "Point",
        coordinates: [139.6917, 35.6895]
    }
    },
    {
    title: "Lakefront Cabin in New Hampshire",
    description: "Spend your days by the lake in this cozy cabin in the scenic White Mountains of New Hampshire.",
    image: {
        url: "https://images.unsplash.com/photo-1578645510447-e20b4311e3ce?auto=format&fit=crop&w=800&q=60",
        filename: "listing_26_newhampshire_cabin"
    },
    price: 1200,
    location: "New Hampshire",
    country: "United States",
    category: "farms",
    reviews: [],
    owner: "69fc2416547891b7aebf0880",
    geometry: {
        type: "Point",
        coordinates: [-71.5724, 43.1939]
    }
    },
    {
    title: "Luxury Villa in the Maldives",
    description: "Indulge in luxury in this overwater villa in the Maldives with stunning views of the Indian Ocean.",
    image: {
        url: "https://images.unsplash.com/photo-1439066615861-d1af74d74000?auto=format&fit=crop&w=800&q=60",
        filename: "listing_27_maldives_villa"
    },
    price: 6000,
    location: "Maldives",
    country: "Maldives",
    category: "islands",
    reviews: [],
    owner: "69fc2416547891b7aebf0880",
    geometry: {
        type: "Point",
        coordinates: [73.2207, 3.2028]
    }
    },
    {
    title: "Ski Chalet in Aspen",
    description: "Hit the slopes in style with this luxurious ski chalet in the world-famous Aspen ski resort.",
    image: {
        url: "https://images.unsplash.com/photo-1476514525535-07fb3b4ae5f1?auto=format&fit=crop&w=800&q=60",
        filename: "listing_28_aspen_chalet"
    },
    price: 4000,
    location: "Aspen",
    country: "United States",
    category: "arctic",
    reviews: [],
    owner: "69fc2416547891b7aebf0880",
    geometry: {
        type: "Point",
        coordinates: [-106.8175, 39.1911]
    }
    },
    {
    title: "Secluded Beach House in Costa Rica",
    description: "Escape to a secluded beach house on the Pacific coast of Costa Rica. Surf, relax, and unwind.",
    image: {
        url: "https://images.unsplash.com/photo-1499793983690-e29da59ef1c2?auto=format&fit=crop&w=800&q=60",
        filename: "listing_29_costa_beachhouse"
    },
    price: 1800,
    location: "Costa Rica",
    country: "Costa Rica",
    category: "beaches",
    reviews: [],
    owner: "69fc2416547891b7aebf0880",
    geometry: {
        type: "Point",
        coordinates: [-84.0907, 9.9281]
    }
    },
    {
    title: "Cliffside Villa in Santorini",
    description: "Wake up to breathtaking caldera views in this iconic whitewashed villa perched on Santorini's cliffs.",
    image: {
        url: "https://images.unsplash.com/photo-1505761671935-60b3a7427bad?auto=format&fit=crop&w=800&q=60",
        filename: "listing_30_santorini_villa"
    },
    price: 3500,
    location: "Santorini",
    country: "Greece",
    category: "pools",
    reviews: [],
    owner: "69fc2416547891b7aebf0880",
    geometry: {
        type: "Point",
        coordinates: [25.4615, 36.3932]
    }
    }
];

module.exports = { data: sampleListings };