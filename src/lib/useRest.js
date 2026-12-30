import { useEffect, useState } from 'react';

// The value as it was when it last stayed the same for a while.
export function useRest(value, wait) {
  const [settled, setSettled] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setSettled(value), wait);
    return () => clearTimeout(timer);
  }, [value, wait]);
  return settled;
}
