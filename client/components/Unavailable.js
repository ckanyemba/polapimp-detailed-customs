import { INSTAGRAM } from '@/lib/format';

export default function Unavailable() {
  return (
    <p className="panel">
      We can’t load bookings and prices right now. Please refresh in a minute, or message us
      on <a href={INSTAGRAM}>Instagram</a>.
    </p>
  );
}
