const multer = require('multer');
const cloudinary = require('cloudinary').v2;
const { CloudinaryStorage } = require('multer-storage-cloudinary');

// Configuration de Cloudinary
cloudinary.config({
    cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
    api_key: process.env.CLOUDINARY_API_KEY,
    api_secret: process.env.CLOUDINARY_API_SECRET
});

// Configuration de Multer avec Cloudinary
const storage = new CloudinaryStorage({
    cloudinary: cloudinary,
    params: {
        folder: 'justifications',
        format: async (req, file) => 'png', // ou 'jpg', 'jpeg', etc.
        public_id: (req, file) => `justification-${Date.now()}`,
    },
});

const upload = multer({ storage: storage });

module.exports = upload;