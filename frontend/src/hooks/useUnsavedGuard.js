import { useEffect } from 'react';

export function useUnsavedGuard(aktif) {
  useEffect(() => {
    if (!aktif) return undefined;
    const tangani = (e) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', tangani);
    return () => window.removeEventListener('beforeunload', tangani);
  }, [aktif]);
}