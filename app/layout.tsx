import './globals.css';
import type { Metadata } from 'next';
import { Atkinson_Hyperlegible_Next } from 'next/font/google';
import { Providers } from './providers';

const meditrackSans = Atkinson_Hyperlegible_Next({
  subsets: ['latin'],
  variable: '--font-meditrack-sans',
  display: 'swap',
  fallback: ['system-ui', 'sans-serif'],
  adjustFontFallback: false,
});

export const metadata: Metadata = {
  title: 'MediTrack',
  description:
    'Smart medicine inventory and expiry tracker with AI scanning and assistance.',
  openGraph: {
    title: 'MediTrack',
    description:
      'Smart medicine inventory and expiry tracker with AI scanning and assistance.',
    type: 'website',
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      lang="en"
      data-astryx-theme="meditrack"
      data-theme="light"
      className={meditrackSans.variable}
      suppressHydrationWarning
    >
      <body suppressHydrationWarning>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
