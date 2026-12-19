import Breadcrumb, { breadcrumbData } from './Breadcrumb';
import { TiltLabel } from './Heading';
import Seo from './Seo';

/**
 * The frame of every page: breadcrumb, title, one grey line, and an optional row of chips that stays in view.
 * The category page is the model. Keep changes to spacing and type here, so all pages stay the same.
 *
 * crumbs: [[name, path], ...] after Home. side: a picture or icon on the right, on computers only.
 * actions: buttons under the text. chips: the content of the sticky bar. Without a title it holds the space while loading.
 */
export default function PageLayout({ crumbs = [], title, text, side, actions, chips, seo = {}, children }) {
  const { jsonLd, ...meta } = seo;
  return (
    <div className="pb-16 lg:pb-24">
      {title && <Seo title={typeof title === 'string' ? title : undefined} {...meta} jsonLd={meta.noindex ? undefined : [breadcrumbData(crumbs), jsonLd].filter(Boolean)} />}
      <header className="wrap min-h-[8.5rem] pt-5 lg:min-h-[11rem] lg:pt-8">
        {title && (
          <div className="flex animate-rise items-end justify-between gap-12">
            <div className="min-w-0 lg:self-start">
              <Breadcrumb items={crumbs} />
              <TiltLabel className="mt-4" />
              <h1 className="page-title mt-3 break-words">{title}</h1>
              {text && <p className="mt-2 max-w-2xl text-pretty text-ink-soft" role="status">{text}</p>}
              {actions && <div className="mt-4 flex flex-wrap gap-2">{actions}</div>}
            </div>
            {side && <div className="hidden shrink-0 lg:block">{side}</div>}
          </div>
        )}
      </header>
      {chips && (
        <div className="sticky top-14 z-20 mt-2 min-h-[4rem] border-b border-line bg-paper lg:top-16"><div className="wrap">{chips}</div></div>
      )}
      {children}
    </div>
  );
}

/** A round yellow icon for the right side of the header. */
export const HeaderIcon = ({ icon: Icon }) => <span className="flex h-16 w-16 items-center justify-center rounded-full border-2 border-ink bg-brand shadow-hard-sm"><Icon size={24} aria-hidden="true" /></span>;
