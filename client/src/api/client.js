import axios from 'axios';

export const API_URL = (import.meta.env.VITE_API_URL || '/api').replace(/\/$/, '');

export const SESSION_ENDED = 'tpa:session-ended';

const api = axios.create({ baseURL: API_URL, withCredentials: true, timeout: 30000 });

/** Give every failure a message we can show to a customer. */
api.interceptors.response.use(
  (res) => res.data,
  (err) => {
    if (axios.isCancel(err)) return Promise.reject(err);
    const data = err.response?.data;
    const friendly = new Error(
      data?.message ||
        (err.response ? 'Something went wrong. Please try again.' : 'Could not reach the store. Check your connection and try again.')
    );
    friendly.status = err.response?.status;
    // A logged-in request was refused: the session has ended (expired, or logged out in another tab).
    // Wrong passwords on the login form are 401 too, so those are left to the form.
    if (friendly.status === 401 && !/\/auth\/(login|admin\/login|register|google)$/.test(err.config?.url || '')) {
      window.dispatchEvent(new CustomEvent(SESSION_ENDED));
    }
    friendly.fields = data?.fields || {};
    friendly.code = data?.code;
    return Promise.reject(friendly);
  }
);

/**
 * GET for pages. index.html asks for the first page's posters while this code is still downloading,
 * so use that answer if it is the one we need. If it failed, ask again the normal way.
 */
export function getPage(path, { signal }) {
  const early = window.__early;
  if (early?.path !== path) return api.get(path, { signal });
  window.__early = null;
  return early.promise.then(
    (data) => {
      if (signal.aborted) throw new axios.CanceledError();
      return data;
    },
    () => api.get(path, { signal })
  );
}

/** Upload one image. kind is a path such as "/upload/custom". */
export function uploadImage(path, file, { onProgress, signal } = {}) {
  const form = new FormData();
  form.append('image', file);
  return api.post(path, form, {
    signal,
    timeout: 180000, // large photos on slow mobile data
    onUploadProgress: (e) => e.total && onProgress?.(Math.round((e.loaded / e.total) * 100)),
  });
}

export default api;
