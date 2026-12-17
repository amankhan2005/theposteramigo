import { useEffect, useRef, useState } from 'react';

const SCRIPT = 'https://accounts.google.com/gsi/client';
let loading; // one copy of Google's script for the whole visit
let readyFor = null; // Google is set up once per page, then every button shares it
let onToken = null; // the button on screen now

function loadGoogle() {
  if (window.google?.accounts?.id) return Promise.resolve(window.google);
  loading ??= new Promise((resolve, reject) => {
    const tag = document.createElement('script');
    tag.src = SCRIPT;
    tag.async = true;
    tag.onload = () => (window.google?.accounts?.id ? resolve(window.google) : reject(new Error('Google did not load')));
    tag.onerror = () => {
      loading = null; // allow another try on the next visit to the page
      tag.remove();
      reject(new Error('Google did not load'));
    };
    document.head.appendChild(tag);
  });
  return loading;
}

/** Forget the "signed in with Google" choice on this device, so the next visitor is asked again. */
export function forgetGoogleChoice() {
  window.google?.accounts?.id?.disableAutoSelect();
}

/**
 * Google's own "Continue with Google" button (Google Identity Services).
 * Google hands back a signed ID token, which goes to our API to be checked. Nothing else is trusted.
 * If Google's script is blocked or offline, the button simply does not appear.
 */
export default function GoogleButton({ clientId, onCredential, signup = false }) {
  const box = useRef(null);
  const handler = useRef(onCredential);
  handler.current = onCredential;
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!clientId) return undefined;
    let live = true;
    const send = (credential) => handler.current(credential);
    loadGoogle()
      .then((google) => {
        if (!live || !box.current) return;
        if (readyFor !== clientId) {
          google.accounts.id.initialize({
            client_id: clientId,
            callback: (response) => response?.credential && onToken?.(response.credential),
            ux_mode: 'popup',
            auto_select: false,
            itp_support: true,
          });
          readyFor = clientId;
        }
        onToken = send;
        const width = Math.round(Math.min(400, Math.max(200, box.current.offsetWidth)));
        google.accounts.id.renderButton(box.current, {
          type: 'standard',
          theme: 'outline',
          size: 'large',
          shape: 'rectangular',
          text: signup ? 'signup_with' : 'continue_with',
          logo_alignment: 'center',
          width,
          locale: 'en',
        });
      })
      .catch(() => live && setFailed(true));
    return () => {
      live = false;
      if (onToken === send) onToken = null;
    };
  }, [clientId, signup]);

  if (!clientId || failed) return null;
  return (
    <>
      <div ref={box} className="flex min-h-[44px] w-full justify-center" />
      <div className="my-5 flex items-center gap-3 text-sm text-ink-soft" aria-hidden="true">
        <span className="h-px flex-1 bg-line" />
        or with your email
        <span className="h-px flex-1 bg-line" />
      </div>
    </>
  );
}
