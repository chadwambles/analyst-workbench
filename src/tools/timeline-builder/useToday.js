import { useEffect, useState } from 'react';
import { dayOf } from './dates.js';

// The number of today, by the clock of the device.
export function todayNumber() {
  const now = new Date();
  return dayOf(now.getFullYear(), now.getMonth() + 1, now.getDate());
}

// It moves with the day, also in a page that stays open.
export function useToday() {
  const [today, setToday] = useState(todayNumber);
  useEffect(() => {
    const look = () => setToday(todayNumber());
    const timer = setInterval(look, 60_000);
    // A device that slept has missed the timer.
    document.addEventListener('visibilitychange', look);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', look);
    };
  }, []);
  return today;
}
