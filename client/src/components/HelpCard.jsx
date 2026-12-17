import { Clock, Mail } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { whatsappLink } from '../utils/format';
import { WhatsAppIcon } from './BrandIcons';

/** "Still need help?" with WhatsApp, email and the usual reply time. */
export default function HelpCard({ className = '' }) {
  const { settings } = useStore();
  const { contactEmail, replyTime } = settings;
  const wa = whatsappLink(settings.whatsappNumber, 'Hi! I have a question.');
  return (
    <aside className={`on-dark rounded-2xl bg-ink p-6 text-white ${className}`} aria-label="Contact">
      <p className="text-lg font-bold">Still need help?</p>
      <p className="mt-1 text-mist">A real person answers.</p>
      <div className="mt-5 flex flex-wrap gap-2.5">
        {wa && <a href={wa} target="_blank" rel="noreferrer" className="btn-primary btn-sm"><WhatsAppIcon size={20} /> WhatsApp</a>}
        {contactEmail && <a href={`mailto:${contactEmail}`} className={`${wa ? 'btn-on-dark' : 'btn-primary'} btn-sm`}><Mail size={16} aria-hidden="true" /> Email us</a>}
      </div>
      {replyTime && <p className="mt-5 flex items-center gap-2 text-sm text-mist"><Clock size={16} className="shrink-0" aria-hidden="true" /> We reply {replyTime}</p>}
    </aside>
  );
}
