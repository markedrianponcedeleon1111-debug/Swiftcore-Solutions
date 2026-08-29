const multer = require('multer');

const { categoryForMimeType, CATEGORY_LIMITS_MB } = require('../config/uploads');

const fileFilter = (req, file, cb) => {
  const category = categoryForMimeType(file.mimetype);
  if (!category) {
    return cb(new Error('This file type is not allowed.'));
  }
  req.uploadCategory = category; // read by the controller after upload completes
  cb(null, true);
};

// A generous ceiling at the multer level (largest category limit) — the
// exact per-category limit (image vs video vs document) is enforced in
// the controller once the file's category is known.
const overallMaxMb = Math.max(...Object.values(CATEGORY_LIMITS_MB));

const upload = multer({
  // Keep the upload in memory only long enough to transfer it to the private
  // Supabase bucket. Railway's application filesystem is ephemeral.
  storage: multer.memoryStorage(),
  fileFilter,
  limits: { fileSize: overallMaxMb * 1024 * 1024 },
});

// Wraps multer so upload errors (wrong type, too large) come back as a
// clean 400 JSON response instead of falling through to the generic
// 500 error handler.
function uploadSingleFile(fieldName) {
  return (req, res, next) => {
    upload.single(fieldName)(req, res, (err) => {
      if (err) {
        const status = err.code === 'LIMIT_FILE_SIZE' ? 413 : 400;
        return res.status(status).json({ error: err.message || 'File upload failed.' });
      }
      next();
    });
  };
}

module.exports = { uploadSingleFile };
