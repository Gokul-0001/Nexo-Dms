import { createContext, useCallback, useContext, useState, type ReactNode } from 'react';
import { cn } from '@/shared/lib/cn';

const Toast = createContext<(msg: string, bad?: boolean) => void>(() => {});

export const useToast = () => useContext(Toast);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<{ id: number; msg: string; bad?: boolean }[]>([]);
  const push = useCallback((msg: string, bad?: boolean) => {
    const id = Date.now() + Math.random();
    setItems((x) => [...x, { id, msg, bad }]);
    setTimeout(() => setItems((x) => x.filter((i) => i.id !== id)), 3200);
  }, []);
  return (
    <Toast.Provider value={push}>
      {children}
      <div className="pointer-events-none fixed right-5 bottom-5 z-[60] flex flex-col gap-2" role="status">
        {items.map((t) => (
          <div
            key={t.id}
            className={cn(
              'rounded-xl border bg-card px-4 py-3 font-medium shadow-xl',
              t.bad ? 'border-danger text-danger' : 'border-success text-foreground',
            )}
          >
            {t.msg}
          </div>
        ))}
      </div>
    </Toast.Provider>
  );
}
