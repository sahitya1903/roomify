const Review=require('../models/review.js');
const Listing=require('../models/listing.js');

module.exports.createReview=async(req,res)=>{
    let listing=await Listing.findById(req.params.id);
    if(!listing){
        req.flash('error','listing you requested does not exist');
        return res.redirect('/listings');
    }
    const userId=req.user._id;
    if(listing.owner && listing.owner.equals(userId)){
        req.flash('error',"You can't review your own listing.");
        return res.redirect(`/listings/${listing.id}`);
    }
    if(await Review.exists({_id:{$in:listing.reviews}, author:userId})){
        req.flash('error','You have already reviewed this listing.');
        return res.redirect(`/listings/${listing.id}`);
    }
    let newReview=new Review(req.body.review);
    newReview.author=req.user._id;
    listing.reviews.push(newReview);

    await newReview.save();
    await listing.save();
    req.flash('success','New Review Created!');
    res.redirect(`/listings/${listing.id}`);
}

module.exports.deleteReview=async(req,res)=>{
    let {id, reviewId}=req.params;
    await Listing.findByIdAndUpdate(id,{$pull: {reviews: reviewId}}); ///delete review object id from listing array
    await Review.findByIdAndDelete(reviewId);
    req.flash('success','Review Deleted!');
    res.redirect(`/listings/${id}`);
}