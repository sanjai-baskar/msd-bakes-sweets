import { useEffect, useState } from 'react';

export function useCountdown(targetIso?: string) {
  const [secondsLeft, setSecondsLeft] = useState<number>(() => {
    if (!targetIso) return 0;
    return Math.max(0, Math.floor((new Date(targetIso).getTime() - Date.now()) / 1000));
  });

  useEffect(() => {
    if (!targetIso) {
      setSecondsLeft(0);
      return;
    }
    const tick = () => {
      setSecondsLeft(Math.max(0, Math.floor((new Date(targetIso).getTime() - Date.now()) / 1000)));
    };
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [targetIso]);

  const mins = Math.floor(secondsLeft / 60);
  const secs = secondsLeft % 60;
  return {
    secondsLeft,
    expired: Boolean(targetIso) && secondsLeft <= 0,
    formatted: `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`
  };
}
