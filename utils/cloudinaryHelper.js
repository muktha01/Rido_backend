const cloudinary = require('../config/cloudinary');
const fs = require('fs');

/**
 * Upload image to Cloudinary (supports both buffer and file path)
 * @param {Buffer|string} source - Image buffer from multer or file path
 * @param {string} folder - Cloudinary folder path
 * @param {Object} options - Additional upload options
 * @returns {Promise} Cloudinary upload result
 */
const uploadToCloudinary = (source, folder, options = {}) => {
  return new Promise((resolve, reject) => {
    // Merge options without applying default transformations for raw files (PDFs)
    const defaultOptions = {
      folder,
      ...options
    };
    
    // Only add image optimizations if not uploading raw files
    if (!options.resource_type || options.resource_type === 'image') {
      if (!options.format || options.format !== 'pdf') {
        Object.assign(defaultOptions, {
          resource_type: 'image',
          format: 'webp',
          quality: 'auto:good',
          fetch_format: 'auto',
          transformation: [
            { width: 1200, height: 1200, crop: 'limit' },
            { quality: 'auto:good' },
            { fetch_format: 'auto' }
          ]
        });
      }
    }

    // Check if source is a file path (string) or buffer
    if (typeof source === 'string') {
      // File path - use direct upload
      cloudinary.uploader.upload(source, defaultOptions, (error, result) => {
        if (error) {
          console.error('❌ Cloudinary upload error (file path):', {
            message: error.message,
            code: error.http_code,
            name: error.name
          });
          reject(error);
        } else {
          console.log('✅ Cloudinary upload successful:', result.secure_url);
          resolve(result);
        }
      });
    } else if (Buffer.isBuffer(source)) {
      // Buffer - use upload stream
      const uploadStream = cloudinary.uploader.upload_stream(
        defaultOptions,
        (error, result) => {
          if (error) {
            console.error('❌ Cloudinary upload error (buffer):', {
              message: error.message,
              code: error.http_code,
              name: error.name
            });
            reject(error);
          } else {
            console.log('✅ Cloudinary upload successful:', result.secure_url);
            resolve(result);
          }
        }
      );
      
      // Handle stream errors
      uploadStream.on('error', (streamError) => {
        console.error('❌ Cloudinary stream error:', streamError);
        reject(streamError);
      });
      
      uploadStream.end(source);
    } else {
      reject(new Error('Invalid source type: must be Buffer or file path string'));
    }
  });
};

/**
 * Delete image from Cloudinary
 * @param {string} publicId - Cloudinary public ID
 * @returns {Promise} Deletion result
 */
const deleteFromCloudinary = async (publicId) => {
  try {
    const result = await cloudinary.uploader.destroy(publicId);
    return result;
  } catch (error) {
    console.error('Error deleting from Cloudinary:', error);
    throw error;
  }
};

/**
 * Generate optimized image URL with transformations
 * @param {string} publicId - Cloudinary public ID
 * @param {Object} transformations - Image transformations
 * @returns {string} Optimized image URL
 */
const getOptimizedImageUrl = (publicId, transformations = {}) => {
  const defaultTransformations = {
    quality: 'auto:good',
    fetch_format: 'auto',
    ...transformations
  };

  return cloudinary.url(publicId, defaultTransformations);
};

module.exports = {
  uploadToCloudinary,
  deleteFromCloudinary,
  getOptimizedImageUrl
};