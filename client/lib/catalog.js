import { connection } from 'next/server';

/** Packages, plans, hours and location from the server. Null when it cannot be reached. */
export async function getCatalog() {
  await connection();
  const api = (process.env.API_URL || 'http://localhost:4000').replace(/\/$/, '');
  try {
    const res = await fetch(`${api}/api/catalog`, { next: { revalidate: 60 }, signal: AbortSignal.timeout(8000) });
    if (!res.ok) throw new Error(`status ${res.status}`);
    return await res.json();
  } catch (err) {
    console.error('Could not load the catalog:', err.message);
    return null;
  }
}
