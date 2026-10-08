const Listing=require('../models/listing');
const { uploadImage, deleteImage }=require('../cloudConfig.js');
const mbxGeocoding = require('@mapbox/mapbox-sdk/services/geocoding');
const mapToken=process.env.MAP_TOKEN;
let geocodingClient;   //created on first use, so the app can start without a Mapbox token

//returns GeoJSON point for a location, or undefined if Mapbox can't find it
async function geocode(location){
    geocodingClient ??= mbxGeocoding({ accessToken: mapToken });
    let response= await geocodingClient.forwardGeocode({
        query: location,
        limit: 1,
        })
        .send();
    return response.body.features[0]?.geometry;
}

module.exports.index=async(req,res)=>{
    const allListings=await Listing.find({});
    res.render('./listings/index.ejs',{allListings});
}

module.exports.renderNewForm=(req,res)=>{
    res.render('./listings/new.ejs');
}

module.exports.createListing=async(req,res)=>{
    if(!req.file){
        req.flash('error','Please upload an image for the listing.');
        return res.redirect('/listings/new');
    }
    const geometry=await geocode(req.body.listing.location);
    if(!geometry){
        req.flash('error','Could not find that location on the map. Please check it and try again.');
        return res.redirect('/listings/new');
    }

    const newListing=new Listing(req.body.listing);
    newListing.owner=req.user._id;
    newListing.image=await uploadImage(req.file);
    newListing.geometry=geometry;
    await newListing.save();

    req.flash('success','New Listing Created!');
    res.redirect('/listings');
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
    res.render('./listings/show.ejs',{listing, mapData});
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

    const {title,description,price,location,country}=req.body.listing;
    if(location!==listing.location){
        const geometry=await geocode(location);
        if(!geometry){
            req.flash('error','Could not find that location on the map. Please check it and try again.');
            return res.redirect(`/listings/${id}/edit`);
        }
        listing.geometry=geometry;
    }
    Object.assign(listing,{title,description,price,location,country});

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
