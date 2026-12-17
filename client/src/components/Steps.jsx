import { Item, Reveal } from './Motion';

/** Numbered steps in a row: [[icon, title, text], ...]. They stand under each other on phones. */
export default function Steps({ items, stacked = false }) {
  return (
    <Reveal as="ol" kind="stagger" className={`grid gap-5 ${stacked ? '' : 'sm:grid-cols-3 sm:gap-6'}`}>
      {items.map(([Icon, title, text], i) => (
        <Item as="li" key={title} className="flex items-start gap-4">
          <span className="relative flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-brand">
            <Icon size={20} aria-hidden="true" />
            <span className="absolute -right-1 -top-1 flex h-5 w-5 items-center justify-center rounded-full bg-ink text-xs font-bold text-white" aria-hidden="true">{i + 1}</span>
          </span>
          <div><h3 className="text-lg leading-snug">{title}</h3><p className="mt-1 text-ink-soft">{text}</p></div>
        </Item>
      ))}
    </Reveal>
  );
}
