import { Reveal } from './Motion';

/** Renders the simple page markup: "## Heading", "- bullet", blank line = new paragraph. Never raw HTML. */
export default function RichText({ text }) {
  const blocks = [];
  for (const raw of text.split('\n')) {
    const line = raw.trim();
    const last = blocks.at(-1);
    if (!line) blocks.push({ kind: 'gap' });
    else if (line.startsWith('## ')) blocks.push({ kind: 'h', text: line.slice(3) });
    else if (line.startsWith('- ')) last?.kind === 'ul' ? last.items.push(line.slice(2)) : blocks.push({ kind: 'ul', items: [line.slice(2)] });
    else if (last?.kind === 'p') last.text += ` ${line}`;
    else blocks.push({ kind: 'p', text: line });
  }
  // Each heading starts a section, and the sections arrive one by one
  const sections = [];
  for (const b of blocks) {
    if (b.kind === 'h' || !sections.length) sections.push([]);
    if (b.kind !== 'gap') sections.at(-1).push(b);
  }
  return (
    <div className="max-w-[65ch] leading-relaxed">
      {sections.map((section, n) => (
        <Reveal as="section" key={n} order={Math.min(n, 3)}>
          {section.map((b, i) => {
            if (b.kind === 'h') return <h2 key={i} className="mb-2 mt-8 text-xl">{b.text}</h2>;
            if (b.kind === 'ul') return <ul key={i} className="my-3 list-disc space-y-1.5 pl-5">{b.items.map((t) => <li key={t}>{t}</li>)}</ul>;
            return <p key={i} className="my-3">{b.text}</p>;
          })}
        </Reveal>
      ))}
    </div>
  );
}
