import FadeImage from './FadeImage';

/** The cover of a collection or a category, small. */
export default function CategoryThumb({ category, className = 'w-11', sizes = '60px' }) {
  return (
    <span className={`relative block aspect-a4 shrink-0 overflow-hidden rounded bg-line ${className}`}>
      <FadeImage src={category.cover} alt="" sizes={sizes} />
    </span>
  );
}
