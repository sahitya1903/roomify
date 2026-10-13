const express=require('express');
const wrapAsync = require('../utils/wrapAsync');
const router=express.Router();
const passport=require('passport');
const { saveRedirectUrl, authLimiter, validateSignup } = require('../middleware');
const userController=require('../controllers/user');

router.route('/signup')
.get(userController.renderSignupForm)
.post(authLimiter,validateSignup,wrapAsync(userController.signup));

router.route('/login')
.get(userController.renderLoginForm)
.post(authLimiter,saveRedirectUrl,
    passport.authenticate('local',{failureRedirect:'/login',failureFlash:true}),
    wrapAsync(userController.login)
);

router.post('/logout',userController.logout);

module.exports=router;
