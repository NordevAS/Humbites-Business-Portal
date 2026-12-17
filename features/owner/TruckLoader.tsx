import { useEffect, useRef, useState, type ReactNode } from 'react';
import { FoodTruckIllustration } from '@/components/FoodTruckIllustration';
import { usePortalLanguage } from './i18n/Language';
import styles from './TruckLoader.module.css';

export function TruckLoader({
  loading,
  animateOnMount,
  children,
}: {
  loading: boolean;
  animateOnMount: boolean;
  children: ReactNode;
}) {
  const { translate } = usePortalLanguage();
  const truck = useRef<SVGSVGElement>(null);
  // Even a cached portal entry should show the full exit.
  const [finished, setFinished] = useState(!loading && !animateOnMount);

  if (loading && finished) setFinished(false);

  useEffect(() => {
    if (loading) return;
    // Cancellation and reduced motion should also reveal the dashboard.
    const exit = truck.current?.getAnimations?.()[0];
    let active = true;
    const finish = () => {
      if (active) setFinished(true);
    };
    (exit?.finished ?? Promise.resolve()).then(finish, finish);
    return () => {
      active = false;
    };
  }, [loading]);

  if (!loading && finished) return children;

  return (
    <main id="main" className="owner-portal business-home">
      <div className={styles.loader} role="status" data-leaving={!loading}>
        <FoodTruckIllustration ref={truck} />
        <span>{translate('Gjør klart eierverktøyet …')}</span>
      </div>
    </main>
  );
}
