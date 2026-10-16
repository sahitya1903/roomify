const Listing=require('../models/listing');
const Review=require('../models/review');
const categories=require('../utils/categories');
const { uploadImage, deleteImage }=require('../cloudConfig.js');
const mbxGeocoding = require('@mapbox/mapbox-sdk/services/geocoding');
const mapToken=process.env.MAP_TOKEN;
let geocodingClient;   //created on first use, so the app can start without a Mapbox token

const PAGE_SIZE=12;

//returns GeoJSON point for a place, or undefined if Mapbox can't find it
async function geocode(location,country){
    geocodingClient ??= mbxGeocoding({ accessToken: mapToken });
    let response= await geocodingClient.forwardGeocode({
        query: [location,country].filter(Boolean).join(', '),
        limit: 1,
        })
        .send();
    return response.body.features[0]?.geometry;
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

module.exports.index=async(req,res)=>{
    //read and sanitise the filters from the query string
    const q=typeof req.query.q==='string' ? req.query.q.trim().slice(0,100) : '';
    const category=categories.some(c=>c.slug===req.query.category) ? req.query.category : '';
    const sort=req.query.sort==='trending' ? 'trending' : '';
    const page=Math.max(1, Number.parseInt(req.query.page,10) || 1);

    const match={};
    if(q){
        const pattern=new RegExp(escapeRegex(q),'i');
        match.$or=[{title:pattern},{location:pattern},{country:pattern}];
    }
    if(category) match.category=category;

    //one query: filter, add rating stats, sort, and return one page plus the total count
    const [result]=await Listing.aggregate([
        {$match: match},
        {$lookup: {from: Review.collection.name, localField: 'reviews', foreignField: '_id', as: 'reviewDocs',
            pipeline: [{$project: {rating: 1}}]}},
        {$addFields: {
            reviewCount: {$size: '$reviewDocs'},
            avgRating: {$ifNull: [{$round: [{$avg: '$reviewDocs.rating'}, 1]}, 0]},
        }},
        {$project: {reviewDocs: 0, reviews: 0}},
        {$sort: sort==='trending' ? {avgRating: -1, reviewCount: -1, _id: 1} : {_id: 1}},
        {$facet: {
            listings: [{$skip: (page-1)*PAGE_SIZE}, {$limit: PAGE_SIZE}],
            total: [{$count: 'count'}],
        }},
    ]);
    const total=result.total[0]?.count || 0;
    const totalPages=Math.max(1, Math.ceil(total/PAGE_SIZE));

    //builds /listings?... links that keep the current filters
    const current={q, category, sort};
    const listingsUrl=(changes={})=>{
        const params=new URLSearchParams();
        for(const [key,value] of Object.entries({...current, page: undefined, ...changes})){
            if(value) params.set(key,value);
        }
        const query=params.toString();
        return query ? `/listings?${query}` : '/listings';
    };

    res.render('./listings/index.ejs',{
        allListings: result.listings, q, category, sort, page, totalPages, total, listingsUrl,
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
    const geometry=await geocode(location,country);
    if(!geometry){
        req.flash('error','Could not find that location on the map. Please check it and try again.');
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
    const mapData=JSON.stringify({
        mapToken,
        title: listing.title,
        coordinates: listing.geometry?.coordinates,
    }).replace(/</g,'\\u003c');

    //can the current user leave a review?
    const user=res.locals.currUser;
    const isOwner=!!(user && listing.owner && listing.owner._id.equals(user._id));
    const hasReviewed=!!(user && listing.reviews.some(r=>r.author && r.author._id.equals(user._id)));

    res.render('./listings/show.ejs',{
        listing, mapData, isOwner, hasReviewed, rating: ratingStats(listing.reviews),
    });
}

module.exports.renderEditForm=async(req,res)=>{
    const {id}=req.params;
    const listing=await Listing.findById(id);
    if(!listing){
        req.flash('error','listing you requested does not exist');
        return res.redirect('/listings');
    }

    let originalImageUrl=listing.image.url;
    originalImageUrl=originalImageUrl.replace('/upload','/upload/h_200,w_300')
    res.render('./listings/edit.ejs',{listing, originalImageUrl});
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
        const geometry=await geocode(location,country);
        if(!geometry){
            req.flash('error','Could not find that location on the map. Please check it and try again.');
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
