# Roomify

Roomify is a full-stack web app for listing and reviewing places to stay, inspired by Airbnb. Hosts can publish listings with photos and a map location; guests can search, filter, compare prices and leave reviews.

It is a server-rendered Express app (MVC structure, EJS templates) backed by MongoDB, with image hosting on Cloudinary, maps from Mapbox, end-to-end tests, and a Docker image built and published by GitHub Actions.

## Features

**Listings**
- Create, edit and delete listings with a title, description, price, location, country, category and photo.
- Only the owner of a listing can edit or delete it.
- Each listing page shows an interactive Mapbox map with a marker at the listing's location. Without a Mapbox token the page shows the location as text instead, and Mapbox is only loaded on pages that show a map.
- A "My listings" page shows the logged-in user's own listings.

**Finding a place**
- Search by title, location or country.
- Filter by category (Rooms, Iconic Cities, Beaches, Camping and more).
- Sort by recommended, trending (top rated), price (low to high or high to low) or newest.
- Filter by minimum and maximum price per night.
- Show prices with or without 18% GST; the choice is remembered across pages.
- 12 listings per page; search, filters and sort are kept when changing pages.

**Reviews**
- Logged-in users can leave a 1–5 star rating and a comment.
- One review per user per listing, and owners can't review their own listings.
- Authors can edit or delete their reviews; edited reviews are marked "(edited)".
- Listing cards and pages show the average rating and number of reviews.

**Accounts**
- Sign up, log in and log out with Passport.js; sessions are stored in MongoDB.
- Usernames are 3–30 letters or numbers, passwords at least 8 characters, and each email can be used once.
- Forms that fail validation return with a clear message and the user's input kept (never the password).

**Security**
- Content Security Policy and other security headers (Helmet). No inline scripts or styles are allowed.
- CSRF tokens on every form, and logout only by POST.
- Failed login and signup attempts are rate-limited (10 per 15 minutes per IP address). Counts are stored in MongoDB, so they survive restarts and are shared between server instances.
- Uploads are limited to one PNG or JPG image of up to 5 MB.
- User emails are never sent to the browser, and listing data is escaped before it reaches the page.

**Images**
- Photos are uploaded to Cloudinary only after the listing passes validation and its location is found.
- Replaced and deleted photos are removed from Cloudinary.
- Images are served resized and in modern formats for each page.

## Tech stack

| Area | Technology |
|---|---|
| Runtime | Node.js 24+ |
| Web framework | Express 5 |
| Database | MongoDB (Atlas) with Mongoose 9 |
| Views | EJS with ejs-mate layouts, Bootstrap 5 |
| Validation | Joi |
| Authentication | Passport.js (passport-local, passport-local-mongoose), express-session, connect-mongo |
| File uploads | Multer, Cloudinary |
| Maps | Mapbox Geocoding API, Mapbox GL JS |
| Security | Helmet, express-rate-limit, CSRF tokens |
| Testing and linting | node:test, mongodb-memory-server, ESLint |
| Deployment | Docker, GitHub Actions, Docker Hub |

## Getting started

### Prerequisites

- Node.js 24 or later
- A MongoDB database (MongoDB Atlas or a local install)
- A Cloudinary account
- A Mapbox access token

### Setup

1. Clone the repository and install dependencies:

   ```bash
   git clone https://github.com/sahitya1903/roomify.git
   cd roomify
   npm install
   ```

2. Create a `.env` file in the project root:

   ```env
   NODE_ENV=development
   ATLASDB_URL=<your MongoDB connection string>
   SECRET=<a long random string used to sign sessions>
   MAP_TOKEN=<your Mapbox access token>
   CLOUD_NAME=<your Cloudinary cloud name>
   CLOUD_APIKEY=<your Cloudinary API key>
   CLOUD_APISECRET=<your Cloudinary API secret>
   ```

3. Optionally, load the 30 sample listings. This deletes all existing listings and reviews first. On a new database it also creates a `demo` user to own them and prints its password.

   ```bash
   npm run seed
   ```

4. Start the app and open [http://localhost:8080](http://localhost:8080):

   ```bash
   npm start
   ```

### Optional settings

| Variable | Purpose | Default |
|---|---|---|
| `PORT` | Port the server listens on | `8080` |
| `CLOUD_FOLDER` | Cloudinary folder for uploaded photos | `roomify_DEV` |
| `TRUST_PROXY` | Set to `1` when running behind a reverse proxy or load balancer that handles HTTPS | not set |
| `DNS_SERVERS` | Comma-separated DNS servers, for networks that can't resolve `mongodb+srv://` addresses (e.g. `1.1.1.1,8.8.8.8`) | system DNS |
| `SEED_OWNER_ID` | User id to set as the owner of the sample listings when seeding | the owner in `init/init.js` if that user exists, otherwise a `demo` user |

### Scripts

| Command | What it does |
|---|---|
| `npm start` | Start the server |
| `npm run dev` | Start the server and restart it when files change |
| `npm test` | Run the end-to-end tests |
| `npm run lint` | Check the code with ESLint |
| `npm run seed` | Replace all listings and reviews with the sample data |
| `npm run add-categories` | Give existing sample listings their category without deleting anything (for databases created before categories existed) |

## Testing

```bash
npm test
```

The tests start the real app against a temporary in-memory MongoDB, so they need no `.env` file and don't touch your database. They cover pages and security headers, CSRF protection, sign-up and login, search, filters, sorting and pagination, reviews, permissions, uploads and rate limiting. Cloudinary and Mapbox are not called during tests.

## Docker

The `Dockerfile` builds a production image on `node:24-alpine`. It installs only production dependencies, runs as the unprivileged `node` user, listens on port 8080, and reports its health at `/healthz`.

To run the published image:

```bash
docker run -p 8080:8080 \
  -e ATLASDB_URL=<your MongoDB connection string> \
  -e SECRET=<your session secret> \
  -e MAP_TOKEN=<your Mapbox token> \
  -e CLOUD_NAME=<your Cloudinary cloud name> \
  -e CLOUD_APIKEY=<your Cloudinary API key> \
  -e CLOUD_APISECRET=<your Cloudinary API secret> \
  <docker-hub-username>/roomify:latest
```

To build it yourself instead: `docker build -t roomify .`

## Continuous integration

The GitHub Actions workflow in `.github/workflows/docker-publish.yml` runs on every push to `main` and on every pull request.

1. **Test:** install dependencies, run ESLint, run the tests, and fail on high-severity vulnerabilities in production dependencies.
2. **Build:** if the tests pass, build the Docker image with an SBOM and provenance attestations.

| Event | Result |
|---|---|
| Push to `main` | Image pushed to Docker Hub, tagged `latest` and `main` |
| Pull request | Image built to check that it works, but not pushed |

Publishing needs two repository secrets: `DOCKER_USERNAME` and `DOCKER_PASSWORD`.

## Project structure

```
roomify/
├── app.js               Express app: middleware, security headers, sessions, routes
├── middleware.js        Validation, login and ownership checks, CSRF, rate limiting
├── schema.js            Joi validation rules for listings, reviews and sign-up
├── cloudConfig.js       Image upload handling (Multer and Cloudinary)
├── models/              Mongoose models: Listing, Review, User
├── controllers/         Request handlers for listings, reviews and users
├── routes/              URL routes for listings, reviews and users
├── views/
│   ├── layouts/         Page layout
│   ├── includes/        Navbar, footer, flash messages, listing card, pagination, star rating
│   ├── listings/        Listings, listing page, new/edit forms, My listings
│   ├── reviews/         Edit review form
│   ├── users/           Sign-up and login
│   └── pages/           Privacy and Terms
├── public/              CSS and browser JavaScript (map, form checks, filters)
├── utils/               Categories, prices, image URLs, flash messages, error helpers
├── init/                Sample data and database scripts
├── test/                End-to-end tests
├── Dockerfile
└── .github/workflows/   CI pipeline
```

## Roadmap

- Bookings: check-in and check-out dates, availability, and payments (Razorpay or Stripe)
- A host dashboard for managing bookings
- Saving listings to a wishlist
- Several photos per listing
- Searching by area on a map
- Password reset and email verification
- A React frontend backed by a JSON API

## License

Released under the MIT License. See [LICENSE](LICENSE).
