import { useCallback, useState } from 'react';

export function useRecharge(): { open: () => void; close: () => void; isOpen: boolean } {
  const [isOpen, setIsOpen] = useState(false);
  return {
    open: useCallback(() => setIsOpen(true), []),
    close: useCallback(() => setIsOpen(false), []),
    isOpen,
  };
}
