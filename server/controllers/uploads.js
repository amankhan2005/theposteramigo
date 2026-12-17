import Upload from '../models/Upload.js';

export const saveUpload = (kind) => async (req, res) => {
  const { url, public_id } = await Upload.create({ ...req.image, kind });
  res.status(201).json({ url, public_id });
};
