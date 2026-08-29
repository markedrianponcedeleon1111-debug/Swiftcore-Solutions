const path = require('path');

// Local disk storage for development. Swap this for a real cloud bucket
// (S3, Cloudinary, etc.) before going to production — everything else
// (the files table, the download route, the size/type validation) stays
// the same; only where the bytes physically live changes.
// Railway's application filesystem is ephemeral. Set UPLOAD_DIR to a mounted
// Railway Volume (for example /data/uploads) in production so file records
// remain valid after a redeploy or instance restart.
const UPLOAD_DIR = process.env.UPLOAD_DIR || path.join(__dirname, '..', '..', 'uploads');

const CATEGORY_LIMITS_MB = {
  image: Number(process.env.MAX_IMAGE_SIZE_MB || 10),
  video: Number(process.env.MAX_VIDEO_SIZE_MB || 50),
  document: Number(process.env.MAX_DOCUMENT_SIZE_MB || 20),
};

// Whitelist only — anything not explicitly listed here is rejected.
// This is deliberately conservative: no executables, scripts, or
// archive formats that commonly carry malware.
const MIME_CATEGORY_MAP = {
  'image/jpeg': 'image',
  'image/png': 'image',
  'image/gif': 'image',
  'image/webp': 'image',

  'video/mp4': 'video',
  'video/quicktime': 'video',
  'video/webm': 'video',

  'application/pdf': 'document',
  'application/msword': 'document',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': 'document',
  'application/vnd.ms-excel': 'document',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': 'document',
  'application/vnd.ms-powerpoint': 'document',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation': 'document',
  'text/plain': 'document',
  'text/csv': 'document',
};

function categoryForMimeType(mimeType) {
  return MIME_CATEGORY_MAP[mimeType] || null;
}

function maxBytesForCategory(category) {
  return (CATEGORY_LIMITS_MB[category] || CATEGORY_LIMITS_MB.document) * 1024 * 1024;
}

module.exports = {
  UPLOAD_DIR,
  CATEGORY_LIMITS_MB,
  MIME_CATEGORY_MAP,
  categoryForMimeType,
  maxBytesForCategory,
};
