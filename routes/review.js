const express=require('express');
const router=express.Router({mergeParams:true});
const wrapAsync=require('../utils/wrapAsync.js');
const {validateReview, isLoggedIn, isReviewAuthor}=require('../middleware.js');
const reviewController=require('../controllers/review.js');

//ADD Review Route
router.post("/",isLoggedIn,validateReview,wrapAsync(reviewController.createReview));

//Update / Delete Review Routes
router.route("/:reviewId")
.put(isLoggedIn,isReviewAuthor,validateReview,wrapAsync(reviewController.updateReview))
.delete(isLoggedIn,isReviewAuthor,wrapAsync(reviewController.deleteReview));

//Edit Review Form Route
router.get("/:reviewId/edit",isLoggedIn,isReviewAuthor,wrapAsync(reviewController.renderEditForm));

module.exports=router;