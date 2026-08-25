const multer = require('multer');
const path = require('path');
const crypto = require('crypto');
const fs = require('fs');

const { UPLOAD_DIR, categoryForMimeType, CATEGORY_LIMITS_MB } = require('../config/uploads');

if (!fs.existsSync(UPLOAD_DIR)) {
  fs.mkdirSync(UPLOAD_DIR, { recursive: true });
}

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, UPLOAD_DIR),
  // Never trust the uploaded filename for the file actually written to
  // disk — a random name avoids path traversal, collisions, and hides
  // the original name from anyone who might guess/enumerate URLs.
  // The original name is preserved separately in the database for display.
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    cb(null, `${crypto.randomUUID()}${ext}`);
  },
});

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
  storage,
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
        return res.status(400).json({ error: err.message || 'File upload failed.' });
      }
      next();
    });
  };
}

module.exports = { uploadSingleFile };
