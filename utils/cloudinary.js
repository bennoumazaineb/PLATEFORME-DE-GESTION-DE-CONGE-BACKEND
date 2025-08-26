const cloudinary = require("cloudinary");

cloudinary.config({ 
   cloud_name: 'dc7ekobb3', 
        api_key: '842872719544225', 
        api_secret: 'hbCPeKooR9zpA7v5waUk5fmV980' ,// Click 'View API Keys' above to copy your API secret
    secure: true,
  });
  const cloudinaryUploadImg = async (fileToUploads) => {
    return new Promise((resolve) => {
      cloudinary.uploader.upload(fileToUploads, (result) => {
        resolve(
          {
            url: result.secure_url,
            asset_id: result.asset_id, 
            public_id: result.public_id,
          }, 
          {
            resource_type: "auto",
          }
        );
      });
    });
  };
  const cloudinaryDeleteImg = async (fileToDelete) => {
    return new Promise((resolve) => {
      cloudinary.uploader.destroy(fileToDelete, (result) => {
        resolve(
          {
            url: result.secure_url,
            asset_id: result.asset_id,
            public_id: result.public_id,
          },
          {
            resource_type: "auto",
          }
        );
      });
    });
  };
  
  module.exports = { cloudinaryUploadImg, cloudinaryDeleteImg };