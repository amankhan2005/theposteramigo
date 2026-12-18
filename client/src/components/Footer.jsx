import { Link } from 'react-router-dom';
import { Mail } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { INSTAGRAM, whatsappLink } from '../utils/format';
import Logo from './Logo';
import { InstagramIcon, WhatsAppIcon } from './BrandIcons';

const SHOP = [['/new', 'New posters'], ['/shop', 'All posters'], ['/split-posters', 'Split posters'], ['/custom-print', 'Custom print'], ['/polaroids', 'Custom polaroids'], ['/collab', 'Creator collab']];
const HELP = [['/faq', 'FAQ'], ['/track-order', 'Track order'], ['/account', 'My account'], ['/contact', 'Contact us'], ['/about', 'About us']];
const POLICIES = [['/policies/shipping', 'Shipping'], ['/policies/refunds', 'Refunds & cancellation'], ['/policies/privacy', 'Privacy'], ['/policies/terms', 'Terms']];

const Links = ({ title, links }) => (
  <nav aria-label={title}>
    <h2 className="text-sm font-bold text-white">{title}</h2>
    <ul className="mt-2 text-[.95rem]">
      {links.map(([to, label]) => <li key={to}><Link to={to} className="block py-1.5 hover:text-brand">{label}</Link></li>)}
    </ul>
  </nav>
);

export default function Footer() {
  const { settings, hasSplits } = useStore();
  const wa = whatsappLink(settings.whatsappNumber, 'Hi! I have a question about your posters.');
  const contact = 'flex items-center gap-2.5 py-1.5 hover:text-brand';
  return (
    <footer className="on-dark bg-ink text-mist">
      <div className="wrap grid grid-cols-2 gap-x-6 gap-y-10 py-12 md:grid-cols-4 lg:grid-cols-[1.5fr_1fr_1fr_1fr_1.3fr] md:py-16">
        <div className="col-span-2 md:col-span-4 lg:col-span-1">
          <Logo variant="light" loading="lazy" className="h-20" />
        </div>
        <Links title="Shop" links={SHOP.filter(([to]) => (hasSplits || to !== '/split-posters') && (settings.polaroidsEnabled || to !== '/polaroids'))} />
        <Links title="Help" links={HELP} />
        <Links title="Policies" links={POLICIES} />
        <div className="max-md:col-span-2">
          <h2 className="text-sm font-bold text-white">Say hello</h2>
          <div className="mt-2 text-[.95rem]">
            <a href={INSTAGRAM} target="_blank" rel="noreferrer" className={contact}><InstagramIcon size={20} /> @theposteramigo</a>
            {wa && <a href={wa} target="_blank" rel="noreferrer" className={contact}><WhatsAppIcon size={20} /> WhatsApp</a>}
            {settings.contactEmail && (
              <a href={`mailto:${settings.contactEmail}`} className={`${contact} break-all`}><Mail size={20} className="shrink-0" aria-hidden="true" /> {settings.contactEmail}</a>
            )}
          </div>
        </div>
      </div>
      <div className="border-t border-white/10">
        {/* Space on the right keeps the WhatsApp button off the text */}
        <p className="wrap py-5 pr-20 text-sm">© 2026 The Poster Amigo</p>
      </div>
    </footer>
  );
}
