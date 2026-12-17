import { ApiError } from '../utils/ApiError.js';

/** validate({ body, query, params }) puts the parsed, whitelisted input on req.valid. */
export const validate = (schemas) => (req, _res, next) => {
  req.valid = {};
  for (const [part, schema] of Object.entries(schemas)) {
    const result = schema.safeParse(req[part] ?? {});
    if (!result.success) {
      const fields = {};
      for (const issue of result.error.issues) fields[issue.path.join('.') || part] ??= issue.message;
      throw new ApiError(400, Object.values(fields)[0] || 'Invalid input', { fields });
    }
    req.valid[part] = result.data;
  }
  next();
};
