import { afterEach, vi } from 'vitest';
import { forget } from '../store';

afterEach(() => {
  vi.useRealTimers();
  localStorage.clear();
  forget();
  document.body.replaceChildren();
  history.replaceState(null, '', '/');
});
