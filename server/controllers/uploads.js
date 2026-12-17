import Upload from '../models/Upload.js';

export const saveUpload = (kind) => async (req, res) => {
  const { url, public_id } = await Upload.create({ ...req.image, kind });
  res.status(201).json({ url, public_id });
};

/** custom-polaroids/2026-12 */
export const polaroidFolder = () => `custom-polaroids/${new Date(Date.now() + 5.5 * 3600 * 1000).toISOString().slice(0, 7)}`;
