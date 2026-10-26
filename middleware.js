const crypto = require('crypto');
const { rateLimit } = require('express-rate-limit');
const MongoRateLimitStore = require('./utils/mongoRateLimitStore.js');
const Listing = require("./models/listing");
const Review = require("./models/review");
const ExpressError=require('./utils/ExpressError.js');
const {listingSchema,reviewSchema,signupSchema}=require('./schema.js');

// On invalid input: show the problem and send the user back to their form,
// keeping what they typed (req.session.formData is shown once, see app.js).
function validate(schema,getRedirectUrl,getFormData=req=>req.body){
    return (req,res,next)=>{
        const {error,value}=schema.validate(req.body);
        if(error){
            req.flash('error',error.details.map(el=>el.message).join(', '));
            req.session.formData=getFormData(req);
            return res.redirect(getRedirectUrl(req));
        }
        req.body=value;   //trimmed, converted values
        next();
    };
}

//Listing Schema Validation Middleware
module.exports.validateListing=validate(listingSchema,
    req=>req.params.id ? `/listings/${req.params.id}/edit` : '/listings/new');

//Review Schema Validation Middleware
module.exports.validateReview=validate(reviewSchema,
    req=>req.params.reviewId
        ? `/listings/${req.params.id}/reviews/${req.params.reviewId}/edit`
        : `/listings/${req.params.id}`);

//Signup Validation Middleware (never keep the password)
module.exports.validateSignup=validate(signupSchema,
    ()=>'/signup',
    req=>({username:req.body.username, email:req.body.email}));

module.exports.isLoggedIn=(req,res,next)=>{
    //save redirect url when user is not logged in
    if(!req.isAuthenticated()){
        // only GET urls can be redirected back to after login
        if(req.method==='GET'){
            req.session.redirectUrl=req.originalUrl;
        }
        req.flash('error','You must be logged in to do that.');
        return res.redirect('/login');
    }
    next();
}

//needed bcz passport resets redirectUrl value everytime user login successful
module.exports.saveRedirectUrl=(req,res,next)=>{
    if(req.session.redirectUrl){
        res.locals.redirectUrl=req.session.redirectUrl;
    }
    next();
}

//Authorization middleware
module.exports.isOwner=async(req,res,next)=>{
    let {id}=req.params;
    let listing=await Listing.findById(id);
    if(!listing){
        req.flash('error','listing you requested does not exist');
        return res.redirect('/listings');
    }
    if(!listing.owner || !listing.owner._id.equals(res.locals.currUser._id)){
        req.flash('error',"You are not the owner of this listing.");
        return res.redirect(`/listings/${id}`);
    }
    next();
}

//Authorization middleware
module.exports.isReviewAuthor=async(req,res,next)=>{
    let {id,reviewId}=req.params;
    let review=await Review.findById(reviewId);
    //the review must exist and belong to the listing in the URL
    if(!review || !(await Listing.exists({_id:id, reviews:reviewId}))){
        req.flash('error','review you requested does not exist');
        return res.redirect(`/listings/${id}`);
    }
    if(!review.author || !review.author.equals(res.locals.currUser._id)){
        req.flash('error',"You are not the author of this review.");
        return res.redirect(`/listings/${id}`);
    }
    next();
}

//CSRF protection: one random token per session, sent back with every form.
//Multipart forms (image uploads) send it in the query string because
//their body is only parsed later, by multer.
module.exports.csrfToken=(req,res,next)=>{
    if(!req.session.csrfToken){
        req.session.csrfToken=crypto.randomBytes(32).toString('hex');
    }
    res.locals.csrfToken=req.session.csrfToken;
    next();
}

module.exports.verifyCsrf=(req,res,next)=>{
    if(['GET','HEAD','OPTIONS'].includes(req.method)) return next();
    const sent=(req.body && req.body._csrf) || req.query._csrf;
    const expected=req.session.csrfToken;
    if(typeof sent!=='string' || !expected || sent.length!==expected.length ||
        !crypto.timingSafeEqual(Buffer.from(sent),Buffer.from(expected))){
        return next(new ExpressError(403,'Your form has expired. Please go back, reload the page and try again.'));
    }
    //remove it so Joi validation doesn't see an unexpected "_csrf" field
    if(req.body) delete req.body._csrf;
    next();
}

//Limit login/signup attempts to slow down password guessing.
//Only failed attempts count. An attempt succeeded if it left the user logged in *as the
//submitted username* (someone already logged in still has req.user after a failed attempt).
//Counts are kept in MongoDB, so they survive restarts and are shared between server instances.
module.exports.authLimiter=rateLimit({
    windowMs: 15*60*1000,
    limit: 10,
    skipSuccessfulRequests: true,
    requestWasSuccessful: (req)=>!!(req.user && req.body && req.user.username===req.body.username),
    store: new MongoRateLimitStore({ prefix: 'auth:' }),
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    handler: (req,res)=>{
        req.flash('error','Too many attempts. Please try again in 15 minutes.');
        res.redirect(req.baseUrl+req.path);
    },
});
