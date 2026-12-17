import { Mail } from 'lucide-react';
import { InstagramIcon, WhatsAppIcon } from '../components/BrandIcons';
import { Reveal } from '../components/Motion';
import RichText from '../components/RichText';
import Seo from '../components/Seo';
import { useStore } from '../context/StoreContext';
import { useFetch } from '../hooks/useFetch';
import { fillIn, INSTAGRAM, whatsappLink } from '../utils/format';

export default function Contact() {
  const { settings } = useStore();
  const { data } = useFetch('/pages/contact');
  const ways = [
    [WhatsAppIcon, 'WhatsApp', 'Chat with us', whatsappLink(settings.whatsappNumber, 'Hi! I have a question.')],
    [InstagramIcon, 'Instagram', '@theposteramigo', INSTAGRAM],
    [Mail, 'Email', settings.contactEmail, settings.contactEmail && `mailto:${settings.contactEmail}`],
  ].filter((w) => w[3]);
  return (
    <div className="wrap max-w-4xl py-8 sm:py-12">
      <Seo title="Contact us" description="Reach The Poster Amigo on WhatsApp, Instagram or email for orders, custom prints and bulk enquiries." />
      <h1 className="page-title animate-rise">{data?.page.title || 'Contact Us'}</h1>
      <ul className="mt-8 grid gap-3 sm:grid-cols-3">
        {ways.map(([Icon, name, text, href], i) => (
          <Reveal as="li" order={i} key={name}>
            <a href={href} target="_blank" rel="noreferrer" className="card flex h-full items-center gap-4 p-5 transition hover:-translate-y-1 hover:border-ink sm:block">
              <span><Icon size={24} /></span>
              <span className="min-w-0 sm:mt-3 sm:block"><span className="block font-semibold">{name}</span><span className="block break-words text-ink-soft">{text}</span></span>
            </a>
          </Reveal>
        ))}
      </ul>
      <div className="mt-8">{data && <RichText text={fillIn(data.page.body, settings)} />}</div>
    </div>
  );
}
