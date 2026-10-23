const express=require('express');
const router=express.Router();
const wrapAsync=require('../utils/wrapAsync.js');
const {isLoggedIn, isOwner, validateListing}=require('../middleware.js');
const listingController=require('../controllers/listing.js');
const { upload }=require('../cloudConfig.js');


router.route('/')
    .get(wrapAsync(listingController.index))
    .post(isLoggedIn,upload.single('listing[image]'),validateListing,
    wrapAsync(listingController.createListing));

//NEW Route
router.get('/new',isLoggedIn,listingController.renderNewForm);

//MY LISTINGS Route (before /:id so "mine" isn't read as an id)
router.get('/mine',isLoggedIn,wrapAsync(listingController.myListings));

router.route('/:id')
.get(wrapAsync(listingController.showListing))
.put(isLoggedIn,isOwner,upload.single('listing[image]'),validateListing,wrapAsync(listingController.updateListing))
.delete(isLoggedIn,isOwner,wrapAsync(listingController.destroyListing));

//EDIT Route 
router.get('/:id/edit',isLoggedIn,isOwner,wrapAsync(listingController.renderEditForm))

module.exports=router;