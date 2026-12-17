import { Link } from 'react-router-dom';
import { Upload } from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { rupees } from '../../utils/format';
import { Reveal } from '../Motion';
import Collage from './Collage';

export default function HomePolaroids({ samples }) {
  const { settings, settingsReady } = useStore();
  const { packSize, price } = settings.polaroids || {};
  return (
    <section className="on-dark overflow-x-clip bg-ink text-white">
      <div className="wrap section lg:grid lg:grid-cols-[2fr_3fr] lg:items-center lg:gap-16">
        <Reveal>
          <h2 className="section-title">Custom polaroids</h2>
          <p className="mt-3 max-w-md text-mist lg:text-lg">{settingsReady ? `${packSize} of your own photos as polaroids for ${rupees(price)}` : ' '}</p>
          <div className="hidden lg:block"><Start /></div>
        </Reveal>
        <Reveal kind="scaleIn"><Collage samples={samples} className="mt-4 lg:mt-0" /></Reveal>
        <div className="lg:hidden"><Start /></div>
      </div>
    </section>
  );
}

const Start = () => <Link to="/polaroids#builder" className="btn-primary w-full sm:w-auto lg:mt-7"><Upload size={16} aria-hidden="true" /> Upload your photos</Link>;
