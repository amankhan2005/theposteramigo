import { Link } from 'react-router-dom';
import PageLayout from '../components/PageLayout';

export default function NotFound({ what = 'page' }) {
  return (
    <PageLayout
      crumbs={[['Not found', '/']]} title="There is nothing on this wall" text={`We could not find that ${what}. It may have moved or been taken down.`} seo={{ title: 'Not found', noindex: true }}
      actions={<><Link to="/shop" className="btn-primary">Shop posters</Link><Link to="/new" className="btn-outline">See what is new</Link></>}
    >
      <div className="min-h-[30vh]" />
    </PageLayout>
  );
}
