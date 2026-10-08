const cloudinary = require('cloudinary').v2;
const multer = require('multer');
const ExpressError = require('./utils/ExpressError.js');

cloudinary.config({
    cloud_name: process.env.CLOUD_NAME,
    api_key: process.env.CLOUD_APIKEY,
    api_secret: process.env.CLOUD_APISECRET,
});

const folder = process.env.CLOUD_FOLDER || 'roomify_DEV';
const allowedTypes = ['image/png', 'image/jpeg'];

// Keep the uploaded file in memory; it is only sent to Cloudinary once the
// rest of the request (validation, geocoding) has succeeded.
const upload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: 5 * 1024 * 1024, files: 1 }, // 5 MB, one image
    fileFilter: (req, file, cb) => {
        if (allowedTypes.includes(file.mimetype)) return cb(null, true);
        cb(new ExpressError(400, 'Only PNG and JPG images are allowed'));
    },
});

// Upload a multer file to Cloudinary; resolves to { url, filename }
function uploadImage(file) {
    return new Promise((resolve, reject) => {
        const stream = cloudinary.uploader.upload_stream(
            { folder, allowed_formats: ['png', 'jpg', 'jpeg'] },
            (err, result) => {
                if (err) return reject(err);
                resolve({ url: result.secure_url, filename: result.public_id });
            },
        );
        stream.end(file.buffer);
    });
}

// Delete a listing image from Cloudinary. Seed images live elsewhere (e.g. Unsplash),
// so only Cloudinary URLs are deleted. Failures are logged, never thrown.
async function deleteImage(image) {
    if (!image || !image.filename || !image.url || !image.url.includes('res.cloudinary.com')) return;
    try {
        await cloudinary.uploader.destroy(image.filename);
    } catch (err) {
        console.error('Could not delete image from Cloudinary', image.filename, err);
    }
}

module.exports = {
    cloudinary,
    upload,
    uploadImage,
    deleteImage,
};
