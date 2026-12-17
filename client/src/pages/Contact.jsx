import { Link } from 'react-router-dom';
import { Mail, MessageCircle } from 'lucide-react';
import { InstagramIcon, WhatsAppIcon } from '../components/BrandIcons';
import { Reveal } from '../components/Motion';
import PageLayout, { HeaderIcon } from '../components/PageLayout';
import RichText from '../components/RichText';
import { useStore } from '../context/StoreContext';
import { useFetch } from '../hooks/useFetch';
import { INSTAGRAM, whatsappLink } from '../utils/format';
import { fillIn } from '../utils/tokens';

export default function Contact() {
  const { settings, settingsReady } = useStore();
  const { data } = useFetch('/pages/contact');
  const ways = [
    [WhatsAppIcon, 'WhatsApp', 'Chat with us', whatsappLink(settings.whatsappNumber, 'Hi! I have a question.')],
    [InstagramIcon, 'Instagram', '@theposteramigo', INSTAGRAM],
    [Mail, 'Email', settings.contactEmail, settings.contactEmail && `mailto:${settings.contactEmail}`],
  ].filter((w) => w[3]);
  return (
    <PageLayout
      crumbs={[['Contact', '/contact']]} title={data?.page.title || 'Contact us'} side={<HeaderIcon icon={MessageCircle} />}
      text={settings.replyTime ? `We reply ${settings.replyTime}.` : 'Message us and a real person answers.'}
      seo={{ title: 'Contact us', description: 'Reach The Poster Amigo on WhatsApp, Instagram or email for orders, custom prints and bulk enquiries.' }}
    >
      <div className="wrap pt-6">
        <ul className="grid gap-3 sm:grid-cols-3">
          {ways.map(([Icon, name, text, href], i) => (
            <Reveal as="li" order={i} key={name}>
              <a href={href} target="_blank" rel="noreferrer" className="card flex h-full items-center gap-4 p-5 transition hover:-translate-y-1 hover:border-ink sm:block">
                <span><Icon size={24} /></span>
                <span className="min-w-0 sm:mt-3 sm:block"><span className="block font-semibold">{name}</span><span className="block break-words text-ink-soft">{text}</span></span>
              </a>
            </Reveal>
          ))}
        </ul>
        <div className="mt-10">{data && settingsReady && <RichText text={fillIn(data.page.body, settings)} />}</div>
        <p className="mt-8 text-ink-soft">Most questions are answered on the <Link to="/faq" className="link">FAQ page</Link>.</p>
      </div>
    </PageLayout>
  );
}
