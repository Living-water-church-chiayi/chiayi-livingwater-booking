import { useId, useLayoutEffect, useRef } from 'react';
import { CheckCircle2, ClipboardList, X } from 'lucide-react';
import { motion } from 'motion/react';
import kitchenPhoto from '../assets/mark-restaurant-kitchen.webp';
import traysPhoto from '../assets/mark-restaurant-trays.webp';
import { MARK_RESTAURANT_VENUE } from '../constants';

const CHECKLIST_SECTIONS = [
  {
    icon: '🧹',
    title: '環境清潔',
    items: ['灶台清潔乾淨', '所有桌面擦拭乾淨', '垃圾收拾並妥善丟棄'],
  },
  {
    icon: '🍽️',
    title: '餐具整理',
    items: ['餐具放入消毒鍋（冰箱隔壁）', '大型餐盤整齊擺放晾乾（如圖）'],
  },
  {
    icon: '📦',
    title: '物品歸位',
    items: ['塑膠袋折好並整齊放回原處', '免洗餐具使用後直接丟棄'],
  },
];

const REFERENCE_PHOTOS = [
  {
    src: traysPhoto,
    alt: '大型金屬餐盤交錯疊放，盤與盤之間留有空隙。',
    caption: '大型餐盤晾乾方式',
  },
  {
    src: kitchenPhoto,
    alt: '從餐廳入口望向廚房，左側是晾乾的餐盤，右側是冰箱。',
    caption: '廚房擺放全景',
  },
];

interface MarkRestaurantChecklistProps {
  bookingMessage: string;
  onClose: () => void;
}

export default function MarkRestaurantChecklist({
  bookingMessage,
  onClose,
}: MarkRestaurantChecklistProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const titleId = useId();
  const introId = useId();
  const statusId = useId();

  useLayoutEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    dialog.showModal();
    titleRef.current?.focus({ preventScroll: true });
    return () => dialog.close();
  }, []);

  const close = () => {
    dialogRef.current?.close();
    onClose();
  };

  return (
    <motion.dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      aria-describedby={bookingMessage ? `${statusId} ${introId}` : introId}
      initial={{ opacity: 0, y: 36, scale: 0.97 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ type: 'spring', stiffness: 380, damping: 32 }}
      onCancel={(event) => {
        event.preventDefault();
        close();
      }}
      onKeyDown={(event) => {
        if (event.key === 'Escape') event.stopPropagation();
      }}
      className="fixed inset-x-0 top-auto bottom-0 mx-auto my-0 max-h-[92dvh] w-full max-w-xl flex-col overflow-hidden overscroll-contain rounded-t-3xl border border-[#EAE3D8] bg-(--surface-card) text-(--ink-primary) shadow-2xl open:flex backdrop:bg-[#1E1B18]/45 backdrop:backdrop-blur-xs sm:inset-0 sm:m-auto sm:w-[calc(100%-2rem)] sm:rounded-3xl"
    >
      <header className="flex shrink-0 items-center justify-between gap-2 border-b border-[#EFEAE1] px-4 py-3 sm:px-6 sm:py-3.5">
        <div className="flex min-w-0 items-center gap-2.5">
          <div className="grid size-8 shrink-0 place-items-center rounded-xl bg-[#FFF3E3] text-(--brand-accent)">
            <ClipboardList size={16} aria-hidden="true" />
          </div>
          <h2
            id={titleId}
            ref={titleRef}
            tabIndex={-1}
            className="min-w-0 text-base font-bold text-balance sm:text-lg"
          >
            {MARK_RESTAURANT_VENUE}｜使用後整理檢查表
          </h2>
        </div>
        <button
          type="button"
          onClick={close}
          aria-label="關閉檢查表"
          className="grid size-11 shrink-0 cursor-pointer place-items-center rounded-full text-(--ink-secondary) hover:bg-[#F5F1EA] hover:text-(--ink-primary) focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--brand-accent) sm:size-9"
        >
          <X size={18} aria-hidden="true" />
        </button>
      </header>

      <div
        role="region"
        aria-label="整理項目與參考照片"
        tabIndex={0}
        className="custom-scrollbar min-h-0 overflow-y-auto overscroll-contain p-4 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-(--brand-accent) sm:p-6"
      >
        <p id={introId} className="mb-5 text-sm leading-relaxed text-(--ink-secondary)">
          感謝大家愛惜並維護馬可餐廳的環境！
          <br />
          使用完畢後，請協助完成以下整理，並由各組小組長確認。
        </p>

        <div className="grid gap-6 sm:grid-cols-2">
          <div className="min-w-0 space-y-4">
            {CHECKLIST_SECTIONS.map(({ icon, title, items }) => (
              <section key={title}>
                <h3 className="flex items-center gap-2 text-base font-bold">
                  <span aria-hidden="true">{icon}</span>
                  {title}
                </h3>
                <ul role="list" className="mt-2 space-y-1.5">
                  {items.map((item) => (
                    <li key={item} className="flex items-start gap-2.5 text-base leading-relaxed sm:text-sm">
                      <span aria-hidden="true" className="mt-1 size-3.5 shrink-0 rounded-[3px] border border-(--ink-muted)" />
                      <span className="min-w-0">{item}</span>
                    </li>
                  ))}
                </ul>
              </section>
            ))}

            <section className="border-t border-(--border-warm) pt-3">
              <h3 className="text-sm font-bold text-balance">最後確認｜小組長請協助過目</h3>
              <p className="mt-1 text-sm leading-relaxed text-(--ink-secondary)">
                以上項目完成後，請小組長確認環境及物品是否整理妥當。
                <br />
                謝謝大家一起維護馬可餐廳！
              </p>
            </section>
          </div>

          <div className="grid min-w-0 content-start gap-4">
            {REFERENCE_PHOTOS.map(({ src, alt, caption }) => (
              <figure key={src}>
                <img
                  src={src}
                  alt={alt}
                  width={1200}
                  height={900}
                  loading="lazy"
                  decoding="async"
                  className="h-auto w-full rounded-xl"
                />
                <figcaption className="mt-1.5 text-xs text-(--ink-secondary)">{caption}</figcaption>
              </figure>
            ))}
          </div>
        </div>
      </div>

      <footer className="pb-safe flex shrink-0 items-center justify-end gap-2 border-t border-[#EFEAE1] bg-(--surface-canvas) px-4 pt-3 sm:px-6 sm:py-3.5">
        {bookingMessage && (
          <p id={statusId} className="mr-auto flex min-w-0 items-center gap-2 text-sm font-semibold text-[#1F5E48]">
            <CheckCircle2 size={15} className="shrink-0" aria-hidden="true" />
            {bookingMessage}
          </p>
        )}
        <button
          type="button"
          onClick={close}
          className="group shrink-0 cursor-pointer rounded-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--brand-accent)"
        >
          <span className="flex min-h-11 items-center rounded-xl bg-(--brand-accent) px-5 text-sm font-semibold text-white shadow-xs group-hover:bg-[#9E4B18] group-active:bg-[#9E4B18] motion-safe:transition-transform motion-safe:duration-100 motion-safe:group-active:translate-y-px">
            {bookingMessage ? '我知道了' : '返回預約'}
          </span>
        </button>
      </footer>
    </motion.dialog>
  );
}
