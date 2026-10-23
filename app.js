// Load .env in development (Node's built-in loader; existing env vars win)
if (process.env.NODE_ENV != 'production') {
    try {
        process.loadEnvFile();
    } catch (err) {
        if (err.code !== 'ENOENT') throw err;
    }
}

const express = require('express');
const app = express();
const mongoose = require('mongoose');

const dbUrl = process.env.ATLASDB_URL;
const isProduction = process.env.NODE_ENV === 'production';

// Optional: use specific DNS servers (comma separated), e.g. DNS_SERVERS=1.1.1.1,8.8.8.8
// Useful when the local network's DNS can't resolve mongodb+srv:// Atlas URLs.
if (process.env.DNS_SERVERS) {
    require('dns').setServers(process.env.DNS_SERVERS.split(',').map(s => s.trim()));
}

const path = require('path');
const helmet = require('helmet');
const methodOverride = require('method-override');
const ejsMate = require('ejs-mate');
const ExpressError = require('./utils/ExpressError.js');
const session = require('express-session');

const flash = require('./utils/flash.js');
const passport = require('passport');
const LocalStrategy = require('passport-local');
const User = require('./models/user.js');
const { csrfToken, verifyCsrf } = require('./middleware.js');

const MongoStore = require('connect-mongo').default;

const listingRouter = require('./routes/listing.js');
const reviewRouter = require('./routes/review.js');
const userRouter = require('./routes/user.js')

// Set TRUST_PROXY (e.g. TRUST_PROXY=1) when running behind a reverse proxy / load balancer
// that terminates HTTPS, so secure cookies and client IPs (rate limiting) work correctly.
if (process.env.TRUST_PROXY) {
    const value = process.env.TRUST_PROXY;
    app.set('trust proxy', /^\d+$/.test(value) ? Number(value) : value);
}

app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));
app.engine('ejs', ejsMate);

// helpers available in every view
Object.assign(app.locals, require('./utils/pricing.js'), require('./utils/images.js'));
app.locals.categories = require('./utils/categories.js');

app.use(helmet({
    contentSecurityPolicy: {
        directives: {
            "script-src": ["'self'", "https://cdn.jsdelivr.net", "https://api.mapbox.com"],
            // no 'unsafe-inline': all CSS lives in stylesheets (scripts may still set element.style)
            "style-src": ["'self'", "https://cdn.jsdelivr.net", "https://cdnjs.cloudflare.com", "https://fonts.googleapis.com", "https://api.mapbox.com"],
            "img-src": ["'self'", "data:", "blob:", "https:"],
            "connect-src": ["'self'", "https://api.mapbox.com", "https://*.tiles.mapbox.com", "https://events.mapbox.com"],
            "worker-src": ["'self'", "blob:"],
            "child-src": ["blob:"],
            // browsers on plain-http localhost would otherwise try to load assets over https
            "upgrade-insecure-requests": isProduction ? [] : null,
        },
    },
}));

app.use(express.urlencoded({ extended: true }));
app.use(methodOverride('_method'));
app.use(express.static(path.join(__dirname, '/public')));

// for Docker / load balancer health checks (before sessions, so it never creates one)
app.get('/healthz', (req, res) => {
    const up = mongoose.connection.readyState === 1;
    res.status(up ? 200 : 503).send(up ? 'ok' : 'db not connected');
});

// one MongoDB connection, shared by mongoose and the session store
const dbReady = mongoose.connect(dbUrl);

const store = MongoStore.create({
    clientPromise: dbReady.then(m => m.connection.getClient()),
    crypto: {
        secret: process.env.SECRET,
    },
    touchAfter: 24 * 3600,
})

store.on("error", (err) => {
    console.log('Error in MONGO Session Store', err)
});


const sessionOptions = {
    store,
    secret: process.env.SECRET,
    resave: false,
    saveUninitialized: false,
    cookie: {
        maxAge: 7 * 24 * 60 * 60 * 1000,  //time in ms
        httpOnly: true,
        sameSite: 'lax',
        secure: 'auto', // secure whenever the request came over HTTPS
    }
}


app.use(session(sessionOptions));
app.use(flash());

app.use(passport.initialize());
app.use(passport.session());
passport.use(new LocalStrategy(User.authenticate()));
passport.serializeUser(User.serializeUser());
passport.deserializeUser(User.deserializeUser());


app.use((req, res, next) => {
    res.locals.success = req.flash('success');
    res.locals.error = req.flash('error');
    res.locals.currUser = req.user;
    // input from a form that failed validation, shown once to refill the form
    res.locals.formData = req.session.formData;
    delete req.session.formData;
    next();
})

app.use(csrfToken);
app.use(verifyCsrf);

app.get("/", (req, res) => {
    res.redirect("/listings");
});

app.get("/privacy", (req, res) => res.render('pages/privacy.ejs'));
app.get("/terms", (req, res) => res.render('pages/terms.ejs'));

app.use('/listings', listingRouter); //listing routes
app.use('/listings/:id/reviews', reviewRouter); //review routes
app.use('/', userRouter); //user routes


app.use((req, res, next) => {
    next(new ExpressError(404, 'Page not found'));
})

//Error Handler
app.use((err, req, res, next) => {
    if (res.headersSent) return next(err);
    if (err.name === 'CastError') {               // invalid id in the url
        err = new ExpressError(404, 'Page not found');
    } else if (err.name === 'MulterError') {      // e.g. image too large
        err = new ExpressError(400, err.code === 'LIMIT_FILE_SIZE' ? 'Image must be 5 MB or smaller' : err.message);
    }
    let { statusCode = 500, message = 'Some error occurred' } = err;
    if (statusCode >= 500) {
        console.error(err);
        message = 'Something went wrong. Please try again.'; // don't leak internal error details
    }
    res.status(statusCode).render('error.ejs', { err: { statusCode, message } });
})

module.exports = { app, dbReady };

// start the server only when run directly (`node app.js`), not when imported by tests
if (require.main === module) {
    const port = process.env.PORT || 8080;
    dbReady
        .then(() => {
            console.log('Connected to DB');
            app.listen(port, (err) => {
                if (err) throw err;
                console.log(`server listening on port ${port}`);
            });
        })
        .catch(err => {
            console.error('Could not connect to DB', err);
            process.exit(1);
        });
}
