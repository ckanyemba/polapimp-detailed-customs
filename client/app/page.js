import Image from 'next/image';
import Link from 'next/link';
import JoinButton from '@/components/JoinButton';
import Unavailable from '@/components/Unavailable';
import { getCatalog } from '@/lib/catalog';
import { INSTAGRAM, rand } from '@/lib/format';

export default async function Home() {
  const catalog = await getCatalog();
  return (
    <>
      <section className="hero wrap">
        <div>
          <h1>Your car, <em>looking its&nbsp;best.</em></h1>
          <p className="lead">Hand washes, full valets, paint correction and ceramic coating in Johannesburg. Pick a time, pay online, and we’ll do the rest.</p>
          <div className="actions">
            <Link href="/book" className="btn">Book a detail</Link>
            <a href="#packages" className="btn ghost">See prices</a>
          </div>
        </div>
        <Image src="/logo.jpg" alt="PolaPimp Customs logo: two classic cars either side of a red PC monogram" width={720} height={616} priority />
      </section>
      <div className="checker" aria-hidden="true" />
      {catalog ? <Catalog catalog={catalog} /> : <div className="wrap section"><Unavailable /></div>}
    </>
  );
}

function Catalog({ catalog }) {
  const { packages, plans, sizes, location } = catalog;
  const packageName = (id) => packages.find((p) => p.id === id)?.name;
  return (
    <>
      <section id="packages" className="section wrap">
        <div className="section-head">
          <h2>Packages</h2>
          {catalog.isExample && <p className="notice">Example prices. Final pricing still to be confirmed.</p>}
        </div>
        <ul className="menu">
          {packages.map((p) => (
            <li key={p.id}>
              <div className="menu-main">
                <h3>{p.name}</h3>
                <p>{p.summary}</p>
                <p className="meta">{p.duration} · {p.mobile ? 'Workshop or we come to you' : 'Workshop only'}</p>
              </div>
              <ul className="ticks">{p.includes.map((i) => <li key={i}>{i}</li>)}</ul>
              <dl className="prices">
                {sizes.map((s) => <div key={s.id}><dt>{s.name}</dt><dd>{rand(p.price[s.id])}</dd></div>)}
              </dl>
              <Link href={`/book?package=${p.id}`} className="btn ghost" aria-label={`Book ${p.name}`}>Book</Link>
            </li>
          ))}
        </ul>
      </section>

      <section id="memberships" className="dark">
        <div className="wrap section">
          <h2>Memberships</h2>
          <p className="lead">One monthly payment covers your regular details, for any size vehicle. Credits renew on the 1st and don’t roll over. Cancel any time.</p>
          <div className="plans">
            {plans.map((plan) => (
              <article key={plan.id}>
                <h3>{plan.name}</h3>
                <p>{plan.summary}</p>
                <p className="price">{rand(plan.price)} <small>a month</small></p>
                <ul>{Object.entries(plan.credits).map(([id, n]) => <li key={id}><b>{n} ×</b> {packageName(id)}</li>)}</ul>
                <JoinButton planId={plan.id} name={plan.name} />
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="section wrap split">
        <div>
          <h2>More than a wash</h2>
          <p>PolaPimp is a one-stop shop for customising and styling. Ask us about audio installation and bodywork, and we’ll quote you on your car.</p>
          <a href={INSTAGRAM} className="btn ghost">Message us on Instagram</a>
        </div>
        <div id="location">
          <h2>Find us</h2>
          <dl className="facts">
            <div><dt>Workshop</dt><dd>{location.address}</dd></div>
            <div><dt>Hours</dt><dd>{location.hours}</dd></div>
            <div><dt>We come to you</dt><dd>{location.mobileArea}, {rand(location.mobileFee)} call-out</dd></div>
          </dl>
        </div>
      </section>
    </>
  );
}
