import { v2 as cloudinary } from "cloudinary";

/**
 * Configures Cloudinary using environment variables on demand so ESM import
 * order cannot cause missing credentials before dotenv.config() runs.
 */
function configureCloudinary() {
  const cloudName = process.env.CLOUDINARY_CLOUD_NAME;
  const apiKey = process.env.CLOUDINARY_API_KEY;
  const apiSecret = process.env.CLOUDINARY_API_SECRET;

  if (!cloudName || !apiKey || !apiSecret) {
    throw new Error(
      "Missing Cloudinary credentials in .env (CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, CLOUDINARY_API_SECRET)."
    );
  }

  cloudinary.config({
    cloud_name: cloudName,
    api_key: apiKey,
    api_secret: apiSecret,
  });

  return cloudinary;
}

/**
 * Streams an in-memory Multer image buffer directly to Cloudinary.
 *
 * @param {Buffer} buffer - Raw image file buffer from req.file.buffer.
 * @param {object} [options]
 * @param {string} [options.folder="labelguard-ai/scans"] - Target Cloudinary folder.
 * @returns {Promise<{ imageUrl: string, imagePublicId: string }>}
 */
export function uploadImageBuffer(buffer, { folder = "labelguard-ai/scans" } = {}) {
  const client = configureCloudinary();

  return new Promise((resolve, reject) => {
    const uploadStream = client.uploader.upload_stream(
      {
        folder,
        resource_type: "image",
        transformation: [{ quality: "auto", fetch_format: "auto" }],
      },
      (error, result) => {
        if (error) {
          reject(new Error(`Cloudinary upload failed: ${error.message}`));
          return;
        }
        resolve({
          imageUrl: result.secure_url,
          imagePublicId: result.public_id,
        });
      }
    );

    uploadStream.end(buffer);
  });
}

export default cloudinary;
