const CLOUDINARY_UPLOAD_SEGMENT = "/image/upload/";

/**
 * Safely applies Cloudinary automatic format/quality/sizing transforms.
 * Leaves non-Cloudinary URLs or URLs that already contain transforms untouched.
 */
export const optimizeCloudinaryUrl = (
  url,
  { width = 800, crop = "fill", quality = "auto", format = "auto" } = {}
) => {
  if (typeof url !== "string" || !url.includes("res.cloudinary.com")) {
    return url;
  }

  const idx = url.indexOf(CLOUDINARY_UPLOAD_SEGMENT);
  if (idx === -1) return url;

  const afterUpload = url.slice(idx + CLOUDINARY_UPLOAD_SEGMENT.length);
  // Skip if transformation parameters already appear before version/publicId
  if (/^(f_|q_|w_|h_|c_)/.test(afterUpload)) {
    return url;
  }

  const transforms = [`f_${format}`, `q_${quality}`];
  if (width) transforms.push(`w_${width}`, `c_${crop}`);

  return (
    url.slice(0, idx + CLOUDINARY_UPLOAD_SEGMENT.length) +
    `${transforms.join(",")}/` +
    afterUpload
  );
};

export const getCardImageUrl = (url) =>
  optimizeCloudinaryUrl(url, { width: 640, crop: "fill" });

export const getGalleryImageUrl = (url) =>
  optimizeCloudinaryUrl(url, { width: 1280, crop: "limit" });

export const getThumbnailUrl = (url) =>
  optimizeCloudinaryUrl(url, { width: 240, crop: "fill" });

export const getAvatarUrl = (url) =>
  optimizeCloudinaryUrl(url, { width: 128, crop: "fill" });
