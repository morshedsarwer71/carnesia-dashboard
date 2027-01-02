import { DestroyRef, inject } from '@angular/core';

/** Calls again and again while the page is seen. Call it where a component is created. */
export function everyFewSeconds(work: () => unknown, ms = 5000) {
  const timer = setInterval(() => document.hidden || work(), ms);
  const seen = () => document.hidden || work();
  document.addEventListener('visibilitychange', seen);
  inject(DestroyRef).onDestroy(() => {
    clearInterval(timer);
    document.removeEventListener('visibilitychange', seen);
  });
}
