const User=require('../models/user');

module.exports.renderSignupForm=(req,res)=>{
    res.render('./users/signup.ejs');
}

module.exports.signup=async(req,res,next)=>{
    let {username,email,password}=req.body;
    email=email.toLowerCase();
    const signupFailed=(message)=>{
        req.flash('error',message);
        req.session.formData={username,email};   //refill the form, never the password
        res.redirect('/signup');
    };

    if(await User.exists({email})){
        return signupFailed('An account with that email already exists.');
    }
    let registeredUser;
    try{
        registeredUser=await User.register(new User({email,username}),password);
    }catch(err){
        if(err.name==='UserExistsError') return signupFailed('That username is already taken.');
        if(err.code===11000) return signupFailed('An account with that email already exists.');
        throw err;   //anything else is a real error -> error page
    }
    req.login(registeredUser,(err)=>{       //automatic login after signup
        if(err) return next(err);
        req.flash('success','Welcome to Roomify');
        res.redirect('/listings');
    })
}

module.exports.renderLoginForm=(req,res)=>{
    res.render('./users/login.ejs');
}

module.exports.login=async(req,res)=>{
    req.flash('success','Welcome to Roomify! You are logged in!');
    const redirectUrl=res.locals.redirectUrl || '/listings';
    res.redirect(redirectUrl);
}

module.exports.logout=(req,res,next)=>{
    req.logOut(err=>{
        if(err){
            return next(err);
        }else{
            req.flash('success','You are logged out!');
            res.redirect('/listings');
        }
    });
}