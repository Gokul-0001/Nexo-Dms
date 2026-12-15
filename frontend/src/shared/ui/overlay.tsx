import * as Dialog from '@radix-ui/react-dialog';
import type { ReactNode } from 'react';
import { X } from 'lucide-react';
import { cn } from '@/shared/lib/cn';
import { Button } from './button';
import { Actions } from './layout';
import { useState } from 'react';

/** Centered dialog with a fixed header and a scrolling body. Handles Escape, focus trap and click-outside. */
export function Modal({
  title,
  sub,
  onClose,
  children,
  wide,
}: {
  title: string;
  sub?: string;
  onClose: () => void;
  children: ReactNode;
  wide?: boolean;
}) {
  return (
    <Dialog.Root open onOpenChange={(o) => !o && onClose()}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/60 backdrop-blur-[2px]" />
        <Dialog.Content
          aria-describedby={undefined}
          className={cn(
            'fixed top-1/2 left-1/2 z-50 flex max-h-[92vh] w-[calc(100%-2rem)] -translate-x-1/2 -translate-y-1/2 flex-col overflow-hidden rounded-2xl border border-border bg-card shadow-2xl outline-none',
            wide ? 'max-w-[780px]' : 'max-w-[520px]',
          )}
        >
          <div className="flex items-start justify-between gap-3 border-b border-border px-6 py-4">
            <div>
              <Dialog.Title className="text-lg font-bold">{title}</Dialog.Title>
              {sub && <p className="mt-0.5 text-muted-foreground">{sub}</p>}
            </div>
            <Dialog.Close className="rounded-md p-1 text-muted-foreground hover:bg-muted hover:text-foreground" aria-label="Close">
              <X className="size-5" />
            </Dialog.Close>
          </div>
          <div
            className={cn(
              'overflow-auto px-6 pt-1 pb-5',
              // a trailing <Actions> becomes a footer pinned to the bottom edge, flush with the dialog border
              'has-[>.modal-actions:last-child]:pb-0',
              '[&>.modal-actions:last-child]:sticky [&>.modal-actions:last-child]:bottom-0 [&>.modal-actions:last-child]:z-10',
              '[&>.modal-actions:last-child]:-mx-6 [&>.modal-actions:last-child]:mt-6 [&>.modal-actions:last-child]:border-t',
              '[&>.modal-actions:last-child]:border-border [&>.modal-actions:last-child]:bg-card [&>.modal-actions:last-child]:px-6 [&>.modal-actions:last-child]:py-4',
            )}
          >
            {children}
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

/** Side panel that slides in from the right. */
export function Drawer({ onClose, children }: { onClose: () => void; children: ReactNode }) {
  return (
    <Dialog.Root open onOpenChange={(o) => !o && onClose()}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/50" />
        <Dialog.Content
          aria-describedby={undefined}
          aria-label="Details"
          className="fixed inset-y-0 right-0 z-50 w-[560px] max-w-full overflow-auto border-l border-border bg-card p-5 shadow-2xl outline-none"
        >
          <Dialog.Title className="sr-only">Details</Dialog.Title>
          {children}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

export function useConfirm() {
  const [state, set] = useState<{ msg: string; ok: () => void } | null>(null);
  const node = state ? (
    <Modal title="Are you sure?" onClose={() => set(null)}>
      <p className="mt-3">{state.msg}</p>
      <Actions>
        <Button variant="secondary" onClick={() => set(null)}>
          Cancel
        </Button>
        <Button
          variant="danger"
          onClick={() => {
            state.ok();
            set(null);
          }}
        >
          Confirm
        </Button>
      </Actions>
    </Modal>
  ) : null;
  return { ask: (msg: string, ok: () => void) => set({ msg, ok }), node };
}
