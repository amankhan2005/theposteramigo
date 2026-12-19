import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import api from '../api/client';
import PageLayout from '../components/PageLayout';

/** "Stop review emails" from the footer of a review email. Order emails (dispatch, tracking) still come. */
export default function Unsubscribe() {
  const [params] = useSearchParams();
  const token = params.get('t');
  const [state, setState] = useState({});
  // A button, not on page load: mail scanners open links, and that should not unsubscribe anyone
  const stop = async () => {
    setState({ busy: true });
    try {
      setState({ done: (await api.post('/emails/unsubscribe', { t: token })).email });
    } catch (error) {
      setState({ error });
    }
  };
  return (
    <PageLayout crumbs={[['Email settings', '/unsubscribe']]} title="Review emails" seo={{ title: 'Review emails', noindex: true }}>
      <div className="wrap pt-4"><div className="card max-w-xl space-y-4 p-5 sm:p-6">
        {state.done ? (
          <>
            <p className="text-lg font-semibold">Done. We will not ask {state.done} for reviews again.</p>
            <p className="text-ink-soft">You still get the emails about your orders, like dispatch and tracking.</p>
            <Link to="/" className="btn-outline">Back to the shop</Link>
          </>
        ) : (
          <>
            <p>Stop the emails that ask how your posters look? You will still get the emails about your orders, like dispatch and tracking.</p>
            {state.error && <p role="alert" className="notice-error">{state.error.message}</p>}
            {token ? <button type="button" className="btn-primary" disabled={state.busy} onClick={stop}>{state.busy ? 'Saving…' : 'Stop review emails'}</button> : <p className="notice-error">This link is not complete. Please open it again from your email.</p>}
          </>
        )}
      </div></div>
    </PageLayout>
  );
}
