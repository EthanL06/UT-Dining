import { useEffect, useState } from 'react';
import { createQuietQueue } from '~/utils/quietQueue';

const queue = createQuietQueue({
  after: (ms, run) => {
    const timer = setTimeout(run, ms);
    return () => clearTimeout(timer);
  },
  nextFrame: (run) => {
    requestAnimationFrame(run);
  },
});

export const useReadyWhenQuiet = () => {
  const [ready, setReady] = useState(false);
  useEffect(() => queue.add(() => setReady(true)), []);
  return ready;
};
