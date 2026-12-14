'use client';

import Script from 'next/script';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useSession } from '@/components/Session';
import { api } from '@/lib/api';

export default function SignIn({ catalog }) {
  const { setUser } = useSession();
  const button = useRef(null);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState('');

  const finish = useCallback((path, body) => {
    setError('');
    return api(path, { method: 'POST', body }).then((r) => setUser(r.user), (e) => setError(e.message));
  }, [setUser]);

  useEffect(() => {
    if (!loaded || !button.current) return;
    window.google.accounts.id.initialize({
      client_id: catalog.googleClientId,
      callback: ({ credential }) => finish('/auth/google', { credential }),
    });
    window.google.accounts.id.renderButton(button.current, { theme: 'filled_black', size: 'large', text: 'continue_with' });
  }, [loaded, catalog.googleClientId, finish]);

  return (
    <div className="signin">
      {catalog.demo ? (
        <button type="button" className="btn" onClick={() => finish('/auth/demo')}>Sign in as demo customer</button>
      ) : catalog.googleClientId ? (
        <>
          <Script src="https://accounts.google.com/gsi/client" onReady={() => setLoaded(true)}
            onError={() => setError('Google sign-in could not load. Check your connection or ad blocker.')} />
          <div ref={button} className="google" />
        </>
      ) : <p>Google sign-in is not set up yet.</p>}
      {error && <p className="error" role="alert">{error}</p>}
    </div>
  );
}
