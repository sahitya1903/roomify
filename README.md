# Roomify 🏡

Roomify is a premium full-stack accommodation booking and sharing platform inspired by Airbnb. Built using the **MVC (Model-View-Controller)** design pattern, it features a responsive server-rendered UI, cloud-based deployments, and a fully automated CI/CD pipeline.

## 🚀 Project Status
A fully functional prototype is implemented and containerized for production deployment. All core features — including listing management, user authentication, review systems, geolocation, and session storage — are complete. The app is containerized with **Docker** and automatically built and pushed to **Docker Hub** via **GitHub Actions** on every push to `main`.

---

## ✨ Implemented Features

### 🏨 Listing Management (CRUD)
- **Create, Read, Update, Delete:** Hosts can manage accommodation listings with fields for title, description, pricing, location, country, and category.
- **Friendly Validation:** Invalid forms return to the page with a clear message and the user's input kept.

### 🔎 Search, Categories & Pagination
- **Search:** The navbar search finds listings by title, location, or country.
- **Category Filters:** The icon bar filters by category (Beaches, Iconic Cities, Camping…); **Trending** sorts by average rating and number of reviews. Filters combine with search.
- **Pagination:** 12 listings per page, with page links that keep the current search and filters.
- **Prices with Tax:** The "Display total after taxes" switch shows prices including 18% GST and is remembered across pages.
- **Ownership Association:** Every listing is tied to an owner (user). Only the owner is authorized to update or delete it.

### 🔐 User Authentication & Authorization
- **Secure Registration & Logins:** User sessions are handled securely using **Passport.js** (`passport-local` + `passport-local-mongoose`).
- **Route Protection Middleware:** Key routes are protected; users must be logged in to create listings or leave reviews.
- **Granular Permissions:** Authorization middleware ensures only listing owners can modify listings and only review authors can delete their reviews.

### 🖼️ Cloud-Based File Uploads
- **Cloudinary Integration:** Images uploaded during listing creation/editing are stored in the cloud using **Multer** and the **Cloudinary** SDK. Images are uploaded only after a listing passes validation and geocoding, and replaced or deleted images are removed from Cloudinary.
- **Dynamic Image Sizing:** Show pages retrieve the original image; the edit page dynamically requests optimized thumbnails (`w_300, h_200`) via Cloudinary transformation URLs.

### 🗺️ Geocoding & Interactive Maps
- **Mapbox Geocoding SDK:** Listing addresses are automatically converted to GeoJSON coordinates (lng/lat) on creation via Mapbox forward geocoding.
- **Interactive Map Rendering:** The show page displays an interactive globe/map using **Mapbox GL JS**.
- **Custom Markers & Popups:** A red map marker pinned to the location shows the listing title and description on click.

### 💬 Review & Rating System
- **Dynamic Ratings:** Users can submit reviews with a comment and a 1–5 star rating using the styled **Starability** CSS system.
- **Author Identity:** Reviews display the author's username and when they were written.
- **Average Ratings:** Listing cards and pages show the average rating and number of reviews.
- **Fair Reviews:** A star rating is required, each user can review a listing once, and owners can't review their own listings.
- **Delete Functionality:** Review authors can delete their own reviews, triggering an automated update to the parent listing's `reviews` array.

### 🎨 Responsive & Interactive UI
- **Bootstrap 5 Styling:** Responsive grids (`row-cols-lg-3 row-cols-md-2 row-cols-sm-1`) and custom cards.
- **Dynamic Filters:** A custom filter bar featuring *Trending*, *Rooms*, *Iconic Cities*, *Hill Stations*, *Forts*, *Pools*, *Camping*, *Farms*, *Arctic*, *Islands*, *Beaches*, and *Domes* with corresponding icons.
- **Destination Search:** A functional search form in the navigation bar to search for destinations.
- **Interactive Tax Switch:** A toggle switch to display prices exclusive of tax or with "+18% GST" dynamically.

### 💾 Session Storage & Flash Messages
- **Persistent Sessions:** Sessions are stored in MongoDB via `connect-mongo`, so logins persist across server restarts.
- **Flash Feedback:** Users receive immediate feedback on actions (success banners on create/edit, error banners for invalid operations).

---

## 🐳 Docker & CI/CD

### Containerization
The app is fully containerized using a production-ready **Dockerfile**:
- Uses the official `node:24-alpine` base image with `NODE_ENV=production`.
- Installs only production dependencies (`npm ci --omit=dev`).
- Runs as the unprivileged `node` user.
- Exposes port `8080`, runs via `node app.js`, and reports health from `/healthz`.

### GitHub Actions — Automated CI/CD Pipeline
A **GitHub Actions** workflow (`.github/workflows/docker-publish.yml`) tests the app, then builds and publishes the image:

| Trigger | Behaviour |
|---|---|
| Push to `main` | Builds and pushes image tagged `latest` to Docker Hub |
| Pull Request | Tests and builds only (no Docker Hub login, no push) |
| Any branch push | Builds and pushes image tagged with the branch name |

**Pipeline steps:**
1. **Test job:** install dependencies, run ESLint, run the test suite, and fail on high-severity `npm audit` findings
2. **Build job** (only if tests pass): extract Docker image metadata (tags, labels, annotations)
3. Log in to Docker Hub using repository secrets (skipped for pull requests)
4. Set up Docker Buildx for multi-platform builds
5. Build and push the image with SBOM and provenance attestations

**Docker Hub image:** `<DOCKER_USERNAME>/roomify`

To pull and run the latest image:
```bash
docker pull <your-dockerhub-username>/roomify:latest

docker run -p 8080:8080 \
  -e ATLASDB_URL=<your-mongodb-atlas-url> \
  -e SECRET=<your-session-secret> \
  -e MAP_TOKEN=<your-mapbox-token> \
  -e CLOUD_NAME=<your-cloudinary-cloud-name> \
  -e CLOUD_APIKEY=<your-cloudinary-api-key> \
  -e CLOUD_APISECRET=<your-cloudinary-api-secret> \
  <your-dockerhub-username>/roomify:latest
```

---

## 🛠️ Tech Stack & Architecture

| Layer | Technology |
|---|---|
| **Runtime** | Node.js v24+ |
| **Backend Framework** | Express v5 |
| **Database** | MongoDB Atlas + Mongoose v9 |
| **Templating** | EJS + EJS-Mate v4 |
| **Validation** | Joi v18 |
| **File Uploads** | Multer v2 (memory storage) + Cloudinary SDK v2 |
| **Cloud Storage** | Cloudinary |
| **Maps** | Mapbox SDK + Mapbox GL JS |
| **Auth** | Passport.js (passport-local + passport-local-mongoose) |
| **Sessions** | express-session + connect-mongo |
| **Security** | Helmet (CSP), CSRF tokens, express-rate-limit |
| **Testing** | node:test + mongodb-memory-server, ESLint |
| **Containerization** | Docker |
| **CI/CD** | GitHub Actions → Docker Hub |

### 📂 Directory Structure
```
roomify/
├── app.js                  # Express app entry point
├── middleware.js           # Auth & ownership middleware
├── schema.js               # Joi validation schemas
├── cloudConfig.js          # Cloudinary + Multer upload configuration
├── eslint.config.js        # Lint rules
├── Dockerfile              # Production container definition
├── .github/
│   └── workflows/
│       └── docker-publish.yml  # CI/CD pipeline
├── models/
│   ├── listing.js          # Listing schema (GeoJSON, image, owner)
│   ├── review.js           # Review schema (rating, comment, author)
│   └── user.js             # User schema (Passport-local-mongoose)
├── routes/
│   ├── listing.js          # /listings routes
│   ├── review.js           # /listings/:id/reviews routes
│   └── user.js             # /signup, /login, /logout routes
├── controllers/
│   ├── listing.js          # Listing request handlers
│   ├── review.js           # Review request handlers
│   └── user.js             # User auth handlers
├── views/                  # EJS templates (listings, users, layouts, includes)
├── public/                 # Static CSS & client-side JS (Mapbox initializer)
├── init/                   # DB seed script & sample data
├── test/                   # End-to-end tests (in-memory MongoDB)
└── utils/                  # ExpressError wrapper & wrapAsync helper
```

---

## 🚀 Getting Started (Local Development)

### 📋 Prerequisites
- **Node.js** v24 or later
- A **MongoDB Atlas** URI or local MongoDB installation
- Cloudinary account credentials
- Mapbox access token

### 🔧 Installation & Setup
1. Clone the repository:
   ```bash
   git clone https://github.com/sahitya1903/roomify.git
   cd roomify
   ```
2. Install dependencies:
   ```bash
   npm install
   ```
3. Create a `.env` file in the root directory:
   ```env
   NODE_ENV=development
   ATLASDB_URL=<your-mongodb-atlas-connection-string>
   SECRET=<your-session-secret>
   MAP_TOKEN=<your-mapbox-access-token>
   CLOUD_NAME=<your-cloudinary-cloud-name>
   CLOUD_APIKEY=<your-cloudinary-api-key>
   CLOUD_APISECRET=<your-cloudinary-api-secret>

   # Optional
   PORT=8080                    # port to listen on (default 8080)
   DNS_SERVERS=1.1.1.1,8.8.8.8  # custom DNS, if your network can't resolve mongodb+srv:// URLs
   TRUST_PROXY=1                # set when running behind a reverse proxy / load balancer that handles HTTPS
   CLOUD_FOLDER=roomify_DEV     # Cloudinary folder for uploads (default roomify_DEV)
   ```

### 🗃️ Database Initialization (Optional)
Populate the database with sample listings (this deletes existing listings):
```bash
npm run seed
```
Already have data from before categories existed? `npm run add-categories` gives the sample listings their category without deleting anything; other listings get one when their owner edits them.
Set `SEED_OWNER_ID=<user _id>` to make an existing user the owner of the sample listings.

### ⚡ Run the Application
```bash
npm start        # or `npm run dev` to restart on file changes
```
The app will be running at [http://localhost:8080](http://localhost:8080).

### 🧪 Tests & Linting
```bash
npm test         # end-to-end tests against an in-memory MongoDB (no .env needed)
npm run lint
```

---

## 🎯 Planned Features

### ⚛️ React Frontend Migration (Major Planned Upgrade)
The current SSR (Server-Side Rendered) EJS frontend will be migrated to a **React** single-page application, decoupling the frontend from the backend entirely.

**Planned architecture shift:**
- **Frontend:** React (Vite) + React Router + component library (e.g. MUI or shadcn/ui)
- **Backend:** Express refactored into a pure **REST API** (JSON responses instead of rendered HTML)
- **Auth:** JWT-based or cookie-based stateless auth (replacing Passport.js sessions)
- **State Management:** Context API or Zustand for global state (auth, flash messages)

### 🗓️ Other Planned Features
- [ ] **Booking Flow:** Reservation calendar with check-in/check-out validation and Stripe/Razorpay payment gateway integration.
- [ ] **Host Dashboard:** A private portal for hosts to track listing performance, view bookings, and manage reservations.
- [ ] **Geolocation Search:** Find listings near a place or on a map (search and category filters are already implemented).
- [ ] **Frontend Testing:** React Testing Library once the React frontend lands (backend end-to-end tests already exist).

---

## 📄 License
This project is licensed under the MIT License — see the [LICENSE](LICENSE) file for details.
