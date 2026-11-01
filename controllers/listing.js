const Listing=require('../models/listing');
const Review=require('../models/review');
const categories=require('../utils/categories');
const { uploadImage, deleteImage }=require('../cloudConfig.js');
const mbxGeocoding = require('@mapbox/mapbox-sdk/services/geocoding');
let geocodingClient;   //created on first use, so the app can start without a Mapbox token

const PAGE_SIZE=12;

//looks up a place on Mapbox: { geometry } on success, otherwise { error } with a message for the user
async function geocode(location,country){
    if(!process.env.MAP_TOKEN){
        console.warn('MAP_TOKEN is not set, so listing locations cannot be looked up');
        return { error: "Location lookup isn't set up on this server yet, so listings can't be created or moved. Please try again later." };
    }
    let response;
    try{
        geocodingClient ??= mbxGeocoding({ accessToken: process.env.MAP_TOKEN });
        response= await geocodingClient.forwardGeocode({
            query: [location,country].filter(Boolean).join(', '),
            limit: 1,
            })
            .send();
    }catch(err){
        //a rejected or malformed token, a network failure or a Mapbox outage
        geocodingClient=undefined;   //build a fresh client next time, in case the token is fixed
        console.error('Mapbox geocoding failed:', err.message);
        return { error: "Couldn't reach the map service to look up that location. Please try again in a moment." };
    }
    const geometry=response.body.features[0]?.geometry;
    if(!geometry){
        return { error: 'Could not find that location on the map. Please check it and try again.' };
    }
    return { geometry };
}

//make user input safe to use inside a regular expression
function escapeRegex(text){
    return text.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
}

//average rating (1 decimal) and count for a list of reviews
function ratingStats(reviews){
    const count=reviews.length;
    const average=count ? Math.round(reviews.reduce((sum,r)=>sum+r.rating,0)/count*10)/10 : 0;
    return {count,average};
}

//sort options shown on the listings page (value -> label and MongoDB sort)
const SORTS={
    '':           {label:'Recommended',        order:{_id:1}},
    'trending':   {label:'Trending (top rated)', order:{avgRating:-1, reviewCount:-1, _id:1}},
    'price-asc':  {label:'Price: low to high', order:{price:1, _id:1}},
    'price-desc': {label:'Price: high to low', order:{price:-1, _id:1}},
    'newest':     {label:'Newest',             order:{_id:-1}},
};

//a non-negative whole number from the query string, or '' if missing/invalid
function priceParam(value){
    const n=Number.parseInt(value,10);
    return Number.isFinite(n) && n>=0 ? n : '';
}

//One query: filter, add rating stats, sort, and return one page plus the total count
async function findListings(match,sort,page){
    const [result]=await Listing.aggregate([
        {$match: match},
        {$lookup: {from: Review.collection.name, localField: 'reviews', foreignField: '_id', as: 'reviewDocs',
            pipeline: [{$project: {rating: 1}}]}},
        {$addFields: {
            reviewCount: {$size: '$reviewDocs'},
            avgRating: {$ifNull: [{$round: [{$avg: '$reviewDocs.rating'}, 1]}, 0]},
        }},
        {$project: {reviewDocs: 0, reviews: 0}},
        {$sort: SORTS[sort].order},
        {$facet: {
            listings: [{$skip: (page-1)*PAGE_SIZE}, {$limit: PAGE_SIZE}],
            total: [{$count: 'count'}],
        }},
    ]);
    const total=result.total[0]?.count || 0;
    return {listings: result.listings, total, totalPages: Math.max(1, Math.ceil(total/PAGE_SIZE))};
}

//returns a function building `${basePath}?...` links that keep the current filters
function urlBuilder(basePath,current){
    return (changes={})=>{
        const params=new URLSearchParams();
        for(const [key,value] of Object.entries({...current, page: undefined, ...changes})){
            if(value!=='' && value!==undefined && value!==null) params.set(key,value);
        }
        const query=params.toString();
        return query ? `${basePath}?${query}` : basePath;
    };
}

function pageParam(value){
    return Math.max(1, Number.parseInt(value,10) || 1);
}

module.exports.index=async(req,res)=>{
    //read and sanitise the filters from the query string
    const q=typeof req.query.q==='string' ? req.query.q.trim().slice(0,100) : '';
    const category=categories.some(c=>c.slug===req.query.category) ? req.query.category : '';
    const sort=Object.hasOwn(SORTS,req.query.sort) ? req.query.sort : '';
    let minPrice=priceParam(req.query.minPrice);
    let maxPrice=priceParam(req.query.maxPrice);
    if(minPrice!=='' && maxPrice!=='' && minPrice>maxPrice) [minPrice,maxPrice]=[maxPrice,minPrice];
    const page=pageParam(req.query.page);

    const match={};
    if(q){
        const pattern=new RegExp(escapeRegex(q),'i');
        match.$or=[{title:pattern},{location:pattern},{country:pattern}];
    }
    if(category) match.category=category;
    if(minPrice!=='' || maxPrice!==''){
        match.price={};
        if(minPrice!=='') match.price.$gte=minPrice;
        if(maxPrice!=='') match.price.$lte=maxPrice;
    }

    const {listings,total,totalPages}=await findListings(match,sort,page);
    res.render('./listings/index.ejs',{
        allListings: listings, q, category, sort, minPrice, maxPrice, page, totalPages, total,
        sorts: SORTS, listingsUrl: urlBuilder('/listings',{q, category, sort, minPrice, maxPrice}),
    });
}

//the logged-in user's own listings, newest first
module.exports.myListings=async(req,res)=>{
    const page=pageParam(req.query.page);
    const {listings,total,totalPages}=await findListings({owner: req.user._id},'newest',page);
    res.render('./listings/mine.ejs',{
        allListings: listings, page, totalPages, total, listingsUrl: urlBuilder('/listings/mine',{}),
    });
}

module.exports.renderNewForm=(req,res)=>{
    res.render('./listings/new.ejs');
}

module.exports.createListing=async(req,res)=>{
    if(!req.file){
        req.flash('error','Please upload an image for the listing.');
        req.session.formData=req.body;
        return res.redirect('/listings/new');
    }
    const {location,country}=req.body.listing;
    const {geometry,error}=await geocode(location,country);
    if(error){
        req.flash('error',error);
        req.session.formData=req.body;
        return res.redirect('/listings/new');
    }

    const newListing=new Listing(req.body.listing);
    newListing.owner=req.user._id;
    newListing.image=await uploadImage(req.file);
    newListing.geometry=geometry;
    await newListing.save();

    req.flash('success','New Listing Created!');
    res.redirect(`/listings/${newListing._id}`);
}

module.exports.showListing=async(req,res)=>{
    let {id}=req.params;
    //only load the public fields of users (not their emails)
    const listing=await Listing.findById(id)
    .populate({path:'reviews',populate:{path:'author',select:'username'}})
    .populate('owner','username');
    if(!listing){
        req.flash('error','listing you requested does not exist');
        return res.redirect('/listings');
    }
    //only what the map needs; "<" is escaped so the data can't close the <script> tag
    const mapToken=process.env.MAP_TOKEN;
    const coordinates=listing.geometry?.coordinates;
    const hasMap=!!(mapToken && coordinates && coordinates.length===2);
    const mapData=JSON.stringify({
        mapToken,
        title: listing.title,
        coordinates,
    }).replace(/</g,'\\u003c');

    //can the current user leave a review?
    const user=res.locals.currUser;
    const isOwner=!!(user && listing.owner && listing.owner._id.equals(user._id));
    const myReview=user ? listing.reviews.find(r=>r.author && r.author._id.equals(user._id)) : undefined;

    res.render('./listings/show.ejs',{
        listing, mapData, hasMap, isOwner, myReview, rating: ratingStats(listing.reviews),
    });
}

module.exports.renderEditForm=async(req,res)=>{
    const {id}=req.params;
    const listing=await Listing.findById(id);
    if(!listing){
        req.flash('error','listing you requested does not exist');
        return res.redirect('/listings');
    }

    res.render('./listings/edit.ejs',{listing});
}

module.exports.updateListing=async(req,res)=>{
    const {id}=req.params;
    const listing=await Listing.findById(id);
    if(!listing){
        req.flash('error','listing you requested does not exist');
        return res.redirect('/listings');
    }

    const {title,description,price,location,country,category}=req.body.listing;
    if(location!==listing.location || country!==listing.country){
        const {geometry,error}=await geocode(location,country);
        if(error){
            req.flash('error',error);
            req.session.formData=req.body;
            return res.redirect(`/listings/${id}/edit`);
        }
        listing.geometry=geometry;
    }
    Object.assign(listing,{title,description,price,location,country,category});

    let oldImage;
    if(req.file){
        oldImage={url:listing.image?.url, filename:listing.image?.filename};   //plain copy, not a live mongoose path
        listing.image=await uploadImage(req.file);
    }
    await listing.save();
    if(oldImage) await deleteImage(oldImage);   //remove the replaced image from Cloudinary
    req.flash('success','Listing Updated!');
    res.redirect(`/listings/${id}`);
}

module.exports.destroyListing=async(req,res)=>{
    const {id}=req.params;
    const listing=await Listing.findByIdAndDelete(id);
    if(listing) await deleteImage(listing.image);
    req.flash('success','Listing Deleted!');
    res.redirect('/listings');
}
