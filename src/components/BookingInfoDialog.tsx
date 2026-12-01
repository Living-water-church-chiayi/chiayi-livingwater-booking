import { useId, useLayoutEffect, useRef, type ReactNode } from 'react';
import { motion } from 'motion/react';
import { X } from 'lucide-react';

interface Props {
  title: string;
  children: ReactNode;
  onClose: () => void;
  busy?: boolean;
  footer?: ReactNode;
}

export function BookingInfoDialog({ title, children, onClose, busy = false, footer }: Props) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const titleId = useId();

  useLayoutEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    dialog.showModal();
    titleRef.current?.focus({ preventScroll: true });
    return () => dialog.close();
  }, []);

  return (
    <motion.dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.16 }}
      onKeyDown={(event) => { if (event.key === 'Escape') event.stopPropagation(); }}
      onCancel={(event) => { event.preventDefault(); if (!busy) onClose(); }}
      className="fixed inset-x-0 top-auto bottom-0 mx-auto my-0 max-h-[92dvh] w-full max-w-md flex-col overflow-hidden rounded-t-3xl border border-(--border-warm) bg-(--surface-card) text-(--ink-primary) shadow-2xl open:flex backdrop:bg-[#1E1B18]/45 backdrop:backdrop-blur-xs sm:inset-0 sm:m-auto sm:w-[calc(100%-2rem)] sm:rounded-3xl"
    >
      <header className="flex shrink-0 items-center justify-between gap-3 border-b border-(--border-warm) px-5 py-2.5 sm:px-6">
        <h2 id={titleId} ref={titleRef} tabIndex={-1} className="text-base font-bold text-balance sm:text-lg">{title}</h2>
        <button type="button" aria-label={`關閉${title}`} onClick={onClose} disabled={busy}
          className="grid size-11 shrink-0 place-items-center rounded-xl text-(--ink-secondary) hover:bg-(--surface-subtle) focus-visible:outline-2 focus-visible:outline-(--brand-accent) disabled:opacity-50">
          <X size={18} aria-hidden="true" />
        </button>
      </header>
      <div className="custom-scrollbar min-h-0 overflow-y-auto overscroll-contain px-5 py-5 sm:px-6">{children}</div>
      {footer && <footer className="pb-safe flex shrink-0 flex-wrap justify-end gap-2 border-t border-(--border-warm) bg-(--surface-canvas) px-5 py-3 sm:px-6">{footer}</footer>}
    </motion.dialog>
  );
}
