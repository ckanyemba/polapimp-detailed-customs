import { Alfa_Slab_One, Barlow } from 'next/font/google';
import Header from '@/components/Header';
import { SessionProvider } from '@/components/Session';
import { INSTAGRAM } from '@/lib/format';
import './globals.css';

const display = Alfa_Slab_One({ weight: '400', subsets: ['latin'], variable: '--font-display' });
const body = Barlow({ weight: ['400', '500', '600', '700'], subsets: ['latin'], variable: '--font-body' });

export const metadata = {
  title: { default: 'PolaPimp Customs | Car detailing in Johannesburg', template: '%s | PolaPimp Customs' },
  description: 'Car detailing, valeting and customising in Johannesburg. Book a time and pay online.',
};

export default function RootLayout({ children }) {
  return (
    <html lang="en-ZA" className={`${display.variable} ${body.variable}`} data-scroll-behavior="smooth">
      <body>
        <SessionProvider>
          <Header />
          <main>{children}</main>
        </SessionProvider>
        <footer className="footer">
          <div className="checker" aria-hidden="true" />
          <div className="wrap footer-row">
            <p className="wordmark">PolaPimp <span>Customs</span></p>
            <p>Just Pimp It</p>
            <a href={INSTAGRAM}>@officialpolapimp_customs</a>
          </div>
        </footer>
      </body>
    </html>
  );
}
