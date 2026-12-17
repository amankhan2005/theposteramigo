/** Platforms where "@name" is enough, and the sites their links lead to. */
const HANDLES = {
  Instagram: ['instagram.com', (name) => `https://www.instagram.com/${name}/`],
  YouTube: ['youtube.com', (name) => `https://www.youtube.com/@${name}`],
  Snapchat: ['snapchat.com', (name) => `https://www.snapchat.com/add/${name}`],
  'X/Twitter': ['x.com', (name) => `https://x.com/${name}`],
};

/**
 * Turns "@name" or a link into a full link: { url } or { problem }.
 * The admin clicks these, so only normal web links get through.
 * Keep in step with client/src/utils/profileLink.js.
 */
export function profileLink(platform, value) {
  const typed = String(value).trim();
  const handle = HANDLES[platform];
  // On Instagram a bare "name" is a user name too
  if (handle && (/^@[\w.-]{1,60}$/.test(typed) || (platform === 'Instagram' && /^[\w.]{1,30}$/.test(typed) && !/\.(com|in|net|org)$/i.test(typed)))) return { url: handle[1](typed.replace('@', '')) };
  const problem = handle ? `Paste the link to your profile, or type @username` : 'Paste the full link to your profile';
  let url;
  try {
    url = new URL(/^[a-z][a-z\d+.-]*:/i.test(typed) ? typed : `https://${typed}`);
  } catch {
    return { problem };
  }
  if (!['http:', 'https:'].includes(url.protocol) || url.username || !/^([a-z\d-]+\.)+[a-z]{2,}$/i.test(url.hostname)) return { problem };
  if (platform === 'Instagram' && !/(^|\.)instagram\.com$/i.test(url.hostname)) return { problem: 'That is not an Instagram link. Paste your profile link, or type @username' };
  return { url: url.href };
}
