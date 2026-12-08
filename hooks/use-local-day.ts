'use client';

import { useMemo, useSyncExternalStore } from 'react';
import { parseISO } from 'date-fns';
import { getLocalDay } from '@/lib/medicine-utils';

function subscribe(callback: () => void) {
  let timer: ReturnType<typeof setTimeout>;
  const update = () => {
    clearTimeout(timer);
    const now = new Date();
    const midnight = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
    timer = setTimeout(update, midnight.getTime() - now.getTime());
    callback();
  };
  update();
  window.addEventListener('focus', update);
  document.addEventListener('visibilitychange', update);
  return () => {
    clearTimeout(timer);
    window.removeEventListener('focus', update);
    document.removeEventListener('visibilitychange', update);
  };
}

export function useLocalDay() {
  const day = useSyncExternalStore(subscribe, getLocalDay, getLocalDay);
  return useMemo(() => parseISO(day), [day]);
}
