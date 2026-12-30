
const cloudinary = require("../config/cloudinary");

const uploadImageBuffer = (fileBuffer, folder = "propnexa/properties") => {
  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      {
        folder,
        resource_type: "image",
      },
      (error, result) => {
        if (error) {
          return reject(error);
        }

        resolve({
          url: result.secure_url,
          publicId: result.public_id,
        });
      }
    );

    stream.end(fileBuffer);
  });
};

const uploadImageFile = async (filePath, folder = "propnexa/properties") => {
  const result = await cloudinary.uploader.upload(filePath, {
    folder,
    resource_type: "image",
  });

  return {
    url: result.secure_url,
    publicId: result.public_id,
  };
};

const uploadVideoBuffer = (fileBuffer, folder = "propnexa/properties/videos") => {
  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      {
        folder,
        resource_type: "video",
      },
      (error, result) => {
        if (error) {
          return reject(error);
        }

        resolve({
          url: result.secure_url,
          publicId: result.public_id,
        });
      }
    );

    stream.end(fileBuffer);
  });
};

const uploadVideoFile = (filePath, folder = "propnexa/properties/videos") => {
  return new Promise((resolve, reject) => {
    cloudinary.uploader.upload_large(
      filePath,
      {
        folder,
        resource_type: "video",
        chunk_size: 6 * 1024 * 1024,
      },
      (error, result) => {
        if (error) {
          return reject(error);
        }

        resolve({
          url: result.secure_url,
          publicId: result.public_id,
        });
      }
    );
  });
};

const destroyMedia = (publicId, resourceType = "image") => {
  if (!publicId) return Promise.resolve({ result: "skipped" });
  return cloudinary.uploader.destroy(publicId, { resource_type: resourceType });
};

const uploadToCloudinary = (fileBuffer, folder = "propnexa/properties") =>
  uploadImageBuffer(fileBuffer, folder);

uploadToCloudinary.uploadImageBuffer = uploadImageBuffer;
uploadToCloudinary.uploadImageFile = uploadImageFile;
uploadToCloudinary.uploadVideoBuffer = uploadVideoBuffer;
uploadToCloudinary.uploadVideoFile = uploadVideoFile;
uploadToCloudinary.destroyMedia = destroyMedia;

module.exports = uploadToCloudinary;
