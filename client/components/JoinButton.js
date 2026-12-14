'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { useSession } from '@/components/Session';
import { api } from '@/lib/api';

export default function JoinButton({ planId, name }) {
  const { user, loading } = useSession();
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function join() {
    if (!user) return router.push(`/account?plan=${planId}`);
    setBusy(true);
    setError('');
    try {
      window.location.assign((await api('/subscriptions', { method: 'POST', body: { planId } })).url);
    } catch (e) {
      setError(e.message);
      setBusy(false);
    }
  }

  return (
    <>
      <button type="button" className="btn" onClick={join} disabled={busy || loading}>
        {busy ? 'Opening payment…' : `Join ${name}`}
      </button>
      {error && <p className="error" role="alert">{error}</p>}
    </>
  );
}
