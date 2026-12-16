import { LanguageProvider, SkipLink } from '@/features/owner/i18n/Language';
import { cookies } from 'next/headers';
import { OwnerSessionProvider } from '@/features/owner/OwnerSession';
import type { Metadata } from 'next';
import { DemoProvider } from '@/components/DemoProvider';
import { ShowcaseBar } from '@/components/ShowcaseBar';
import { ConfirmationProvider } from '@/components/ConfirmationProvider';
import { isShowcase } from '@/lib/booking/showcase';
import { getMode } from '@/lib/booking/mode';
import './globals.css';
import './pulse.css';
import './booking-service.css';
import './showcase.css';
import './discovery.css';
import './theme.css';
import '@/features/owner/palette.css';
export const dynamic = 'force-dynamic';
export const metadata: Metadata = {
  metadataBase: new URL(
    process.env.SITE_URL ||
      'https://humbites-booking-demo.matiaspilnyh.chatgpt.site',
  ),
  title: { default: 'Humbites for bedrifter', template: '%s | Humbites' },
  description: 'Bedriftsdashboard for Humbites.',
  robots: { index: false, follow: false },
};
export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const language =
    (await cookies()).get('hb_portal_language')?.value === 'en' ? 'en' : 'nb';
  return (
    <html lang="nb">
      <body>
        <LanguageProvider initialLanguage={language}>
          <ConfirmationProvider>
            <DemoProvider
              mode={isShowcase() ? 'live' : getMode()}
              showcase={isShowcase()}
            >
              <SkipLink />
              <ShowcaseBar />
              <OwnerSessionProvider>{children}</OwnerSessionProvider>
            </DemoProvider>
          </ConfirmationProvider>
        </LanguageProvider>
      </body>
    </html>
  );
}
