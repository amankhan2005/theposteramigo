import mongoose from 'mongoose';
import multer from 'multer';
import { ApiError } from '../utils/ApiError.js';

export const notFound = (req, _res, next) => next(new ApiError(404, `Not found: ${req.method} ${req.path}`));

// eslint-disable-next-line no-unused-vars
export function errorHandler(err, req, res, _next) {
  let { status, message, details } = err instanceof ApiError ? err : {};

  if (!status) {
    if (err instanceof multer.MulterError) {
      status = err.code === 'LIMIT_FILE_SIZE' ? 413 : 400;
      message = err.code === 'LIMIT_FILE_SIZE' ? 'That image is over 10 MB. Please choose a smaller one.' : err.message;
    } else if (err instanceof mongoose.Error.CastError) {
      status = 404;
      message = 'Not found';
    } else if (err instanceof mongoose.Error.ValidationError) {
      status = 400;
      message = Object.values(err.errors)[0]?.message || 'Invalid data';
    } else if (err.code === 11000) {
      status = 409;
      message = `That ${Object.keys(err.keyPattern || { value: 1 })[0]} is already in use`;
    } else if (err.type === 'entity.parse.failed' || err.type === 'entity.too.large') {
      status = err.status;
      message = 'Invalid request body';
    } else {
      status = 500;
      message = 'Something went wrong on our side. Please try again.';
      console.error(`${req.method} ${req.originalUrl}`, err);
    }
  }
  res.status(status).json({ message, ...details });
}
