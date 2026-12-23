import { LanguageProvider, SkipLink } from '@/features/owner/i18n/Language';
import { cookies } from 'next/headers';
import { OwnerSessionProvider } from '@/features/owner/OwnerSession';
import type { Metadata } from 'next';
import { CatalogueProvider } from '@/components/CatalogueProvider';
import { ConfirmationProvider } from '@/components/ConfirmationProvider';
import './globals.css';
import './marketplace-and-booking.css';
import './booking-service.css';
import './confirmation-dialogs.css';
import './humbites-theme.css';
import '@/features/owner/owner-palette.css';
export const dynamic = 'force-dynamic';
export const metadata: Metadata = {
  metadataBase: process.env.SITE_URL
    ? new URL(process.env.SITE_URL)
    : undefined,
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
    <html lang="nb" suppressHydrationWarning>
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: `(() => {
              let mode;
              try { mode = localStorage.getItem("hb-dashboard-theme"); } catch {}
              const dark = mode === "dark" ||
                (mode !== "light" && window.matchMedia("(prefers-color-scheme: dark)").matches);
              document.documentElement.dataset.theme = dark ? "dark" : "light";
            })()`,
          }}
        />
      </head>
      <body>
        <LanguageProvider initialLanguage={language}>
          <ConfirmationProvider>
            <CatalogueProvider>
              <SkipLink />
              <OwnerSessionProvider>{children}</OwnerSessionProvider>
            </CatalogueProvider>
          </ConfirmationProvider>
        </LanguageProvider>
      </body>
    </html>
  );
}
