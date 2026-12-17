import { Link } from 'react-router-dom';

const LINK = /\[([^\]]+)\]\((\/[^)\s]*|https:\/\/[^)\s]+|mailto:[^)\s]+)\)/g;
const escape = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** The words of a search, as one pattern. null when there is nothing to look for. */
export const wordPattern = (query) => {
  const words = query.trim().split(/\s+/).filter(Boolean);
  return words.length ? new RegExp(`(${words.map(escape).sort((a, b) => b.length - a.length).join('|')})`, 'gi') : null;
};

const Marked = ({ text, pattern }) => (pattern ? text.split(pattern).map((part, i) => (i % 2 ? <mark key={i} className="rounded-sm bg-brand text-ink">{part}</mark> : part)) : text);

/** Text that can hold [a link](/page). pattern highlights the words of a search in yellow. Never raw HTML. */
export default function InlineText({ text, pattern }) {
  // split() gives: text, link name, address, text, ...
  return text.split(LINK).map((part, i, all) => {
    if (i % 3 === 2) return null;
    const content = <Marked key={i} text={part} pattern={pattern} />;
    if (i % 3 === 0) return content;
    const to = all[i + 1];
    return to.startsWith('/')
      ? <Link key={i} to={to} className="link">{content}</Link>
      : <a key={i} href={to} target="_blank" rel="noreferrer" className="link">{content}</a>;
  });
}
