import { v2 as cloudinary } from 'cloudinary';
import { env } from './env.js';

if (env.cloudinaryReady) cloudinary.config({ ...env.cloudinary, secure: true });

export default cloudinary;
