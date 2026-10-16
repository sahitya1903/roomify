const Joi=require('joi');
const categories=require('./utils/categories');

// show messages like "Title is required" instead of '"listing.title" is required'
const options={ errors:{ wrap:{ label:false } } };

module.exports.listingSchema=Joi.object({
    listing: Joi.object({
        title: Joi.string().trim().max(100).required().label('Title'),
        description: Joi.string().trim().max(2000).required().label('Description'),
        location: Joi.string().trim().max(100).required().label('Location'),
        country: Joi.string().trim().max(100).required().label('Country'),
        category: Joi.string().valid(...categories.map(c=>c.slug)).required().label('Category')
            .messages({ 'any.only': 'Please choose a category', 'any.required': 'Please choose a category' }),
        price: Joi.number().min(0).max(10000000).required().label('Price'),
    }).required()
}).required().prefs(options);


module.exports.reviewSchema=Joi.object({
    review: Joi.object({
        rating: Joi.number().integer().min(1).max(5).required()
            .messages({ '*': 'Please select a star rating' }),
        comment: Joi.string().trim().max(1000).required().label('Comment'),
    }).required()
}).required().prefs(options);


module.exports.signupSchema=Joi.object({
    username: Joi.string().trim().alphanum().min(3).max(30).required().label('Username')
        .messages({ 'string.alphanum': 'Username can only contain letters and numbers' }),
    email: Joi.string().trim().email().max(254).required().label('Email'),
    password: Joi.string().min(8).max(128).required().label('Password'),
}).required().prefs(options);
