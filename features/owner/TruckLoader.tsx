import { useEffect, useRef, useState } from 'react';
import { FoodTruckIllustration } from '@/components/FoodTruckIllustration';
import styles from './TruckLoader.module.css';

export function useTruckLoader(
  loading: boolean,
  message: string,
  playOnMount = false,
) {
  const truck = useRef<SVGSVGElement>(null);
  const [finished, setFinished] = useState(!loading && !playOnMount);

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

  if (!loading && finished) return null;

  return (
    <div className={styles.loader} role="status" data-leaving={!loading}>
      <FoodTruckIllustration ref={truck} />
      <span>{message}</span>
    </div>
  );
}
