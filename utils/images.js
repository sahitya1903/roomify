// Ask Cloudinary for a resized, optimised version of an uploaded image.
// Other URLs (e.g. the Unsplash seed images) are returned unchanged.
const SIZES = {
    card: 'w_600,h_400,c_fill',      // listing cards
    large: 'w_1200,c_limit',         // listing page
    thumb: 'w_300,h_200,c_fill',     // edit page preview
};

function imageUrl(url, size = 'large') {
    if (!url || !url.includes('res.cloudinary.com') || !url.includes('/upload/')) return url;
    return url.replace('/upload/', `/upload/${SIZES[size]},q_auto,f_auto/`);
}

module.exports = { imageUrl };
