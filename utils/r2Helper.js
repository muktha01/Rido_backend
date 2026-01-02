const { PutObjectCommand, DeleteObjectCommand } = require('@aws-sdk/client-s3');
const r2Client = require('../config/r2');
const crypto = require('crypto');
const path = require('path');
const fs = require('fs').promises;

/**
 * Upload file to Cloudflare R2 storage
 * @param {Buffer|string} source - File buffer or path to file
 * @param {string} folder - Folder path in R2 bucket
 * @param {Object} options - Additional upload options
 * @returns {Promise} Upload result with URL
 */
const uploadToR2 = async (source, folder, options = {}) => {
  try {
    let fileBuffer;
    let contentType = options.contentType || 'image/jpeg';
    let originalFilename = options.originalFilename || 'file';

    // Handle both buffer and file path
    if (Buffer.isBuffer(source)) {
      fileBuffer = source;
    } else if (typeof source === 'string') {
      // Read file from path
      fileBuffer = await fs.readFile(source);
      // Determine content type from file extension
      const ext = path.extname(source).toLowerCase();
      const contentTypeMap = {
        '.jpg': 'image/jpeg',
        '.jpeg': 'image/jpeg',
        '.png': 'image/png',
        '.webp': 'image/webp',
        '.pdf': 'application/pdf'
      };
      contentType = contentTypeMap[ext] || 'application/octet-stream';
      originalFilename = path.basename(source);
    } else {
      throw new Error('Invalid source: must be Buffer or file path string');
    }

    // Generate unique filename
    const timestamp = Date.now();
    const randomString = crypto.randomBytes(8).toString('hex');
    const extension = path.extname(originalFilename) || '.jpg';
    const filename = `${timestamp}-${randomString}${extension}`;
    const key = folder ? `${folder}/${filename}` : filename;

    // Upload to R2
    const command = new PutObjectCommand({
      Bucket: process.env.R2_BUCKET_NAME,
      Key: key,
      Body: fileBuffer,
      ContentType: contentType,
      Metadata: {
        originalName: originalFilename,
        uploadedAt: new Date().toISOString()
      }
    });

    await r2Client.send(command);

    // Construct public URL
    const publicUrl = `${process.env.R2_PUBLIC_URL}/${key}`;

    console.log(`✅ File uploaded to R2: ${publicUrl}`);

    return {
      success: true,
      url: publicUrl,
      secure_url: publicUrl,
      key: key,
      bucket: process.env.R2_BUCKET_NAME,
      filename: filename,
      contentType: contentType,
      size: fileBuffer.length,
      uploadedAt: new Date().toISOString()
    };
  } catch (error) {
    console.error('❌ R2 upload error:', error);
    throw error;
  }
};

/**
 * Delete file from Cloudflare R2
 * @param {string} key - The file key/path in R2 bucket
 * @returns {Promise} Deletion result
 */
const deleteFromR2 = async (key) => {
  try {
    const command = new DeleteObjectCommand({
      Bucket: process.env.R2_BUCKET_NAME,
      Key: key
    });

    await r2Client.send(command);
    
    console.log(`✅ File deleted from R2: ${key}`);
    return { success: true, key };
  } catch (error) {
    console.error('❌ R2 deletion error:', error);
    throw error;
  }
};

/**
 * Extract R2 key from URL
 * @param {string} url - Full R2 URL
 * @returns {string} R2 key
 */
const getR2KeyFromUrl = (url) => {
  if (!url) return null;
  const publicUrl = process.env.R2_PUBLIC_URL;
  if (url.startsWith(publicUrl)) {
    return url.replace(`${publicUrl}/`, '');
  }
  return null;
};

module.exports = {
  uploadToR2,
  deleteFromR2,
  getR2KeyFromUrl
};
