import { LayoutDashboard } from 'lucide-react';
import { cookies } from 'next/headers';
import Link from '@/components/AppLink';
import { businessUrl } from '@/features/owner/business-url';
import { translator } from '@/features/owner/i18n/translate';
import styles from './not-found.module.css';

export default async function NotFound() {
  const language =
    (await cookies()).get('hb_portal_language')?.value === 'en' ? 'en' : 'nb';
  const t = translator(language);
  return (
    <main id="main" lang={language} className={`owner-portal ${styles.page}`}>
      <div className={styles.truck} aria-hidden="true" />
      <span className={styles.label}>404 · {t('SIDEN FINNES IKKE')}</span>
      <h1>{t('Vi fant ikke denne siden.')}</h1>
      <p>{t('Gå tilbake til bedriftsdashboardet.')}</p>
      <Link href={businessUrl()} className={styles.dashboard}>
        <LayoutDashboard size={18} aria-hidden="true" />
        {t('Åpne dashboardet')}
      </Link>
    </main>
  );
}
