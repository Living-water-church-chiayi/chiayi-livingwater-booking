import { useId, useRef, useState } from 'react';
import { ClipboardList, ChevronDown, Trash2 } from 'lucide-react';
import staffNames from '../../firebase-functions/staff-names.json';
import { MARK_RESTAURANT_VENUE } from '../constants';
import type { Booking } from '../types';
import { formatDateShort, getBookingType, getBookingVenueLabel, isChurchWideBooking, isChurchWideBookingType } from '../utils/bookingUtils';
import { BookingInfoDialog } from './BookingInfoDialog';

interface Props {
  booking: Booking;
  onClose: () => void;
  onViewRestaurantChecklist: (trigger: HTMLButtonElement) => void;
  onStaffDelete?: (staffName: string) => void;
}

export function BookingDetails({ booking, onClose, onViewRestaurantChecklist, onStaffDelete }: Props) {
  const churchEvent = isChurchWideBookingType(getBookingType(booking));
  const venue = churchEvent && !isChurchWideBooking(booking) ? '全教會活動（不封鎖場地）' : getBookingVenueLabel(booking);
  const panelId = useId();
  const nameId = useId();
  const nameRef = useRef<HTMLInputElement>(null);
  const [staffOpen, setStaffOpen] = useState(false);
  const [staffName, setStaffName] = useState('');
  const [staffError, setStaffError] = useState('');

  function confirmStaff(event: React.FormEvent) {
    event.preventDefault();
    const name = staffName.trim();
    if (!staffNames.includes(name)) {
      setStaffError(name ? '這個姓名不在全職同工名單內。請確認姓名。' : '請輸入你自己的姓名。');
      nameRef.current?.focus();
      return;
    }
    setStaffName('');
    setStaffError('');
    setStaffOpen(false);
    onStaffDelete?.(name);
  }

  return (
    <BookingInfoDialog title="預約詳情" onClose={onClose}>
      <h3 className="text-xl font-bold text-balance">{venue}</h3>
      <p className="mt-1 text-sm font-semibold tabular-nums text-(--ink-secondary)">
        {booking.date.slice(0, 4)} 年 {formatDateShort(booking.date)}　{booking.startTime}–{booking.endTime}
      </p>
      <dl className="mt-5 grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-2 border-y border-(--border-warm) py-4 text-sm">
        <dt className="text-(--ink-secondary)">借用人／單位</dt><dd className="wrap-anywhere font-semibold">{booking.borrower}</dd>
        <dt className="text-(--ink-secondary)">借用用途</dt><dd className="whitespace-pre-line wrap-anywhere">{booking.purpose}</dd>
      </dl>
      {!churchEvent && booking.venue === MARK_RESTAURANT_VENUE && (
        <button type="button" aria-haspopup="dialog" onClick={(event) => onViewRestaurantChecklist(event.currentTarget)}
          className="mt-3 inline-flex min-h-11 items-center gap-2 rounded-xl px-2 text-sm font-semibold text-[#8E4716] hover:bg-[#FFF5EA] focus-visible:outline-2 focus-visible:outline-(--brand-accent) motion-safe:active:translate-y-px">
          <ClipboardList size={17} aria-hidden="true" />查看餐廳整理檢查表
        </button>
      )}
      <p className="mt-4 text-sm leading-relaxed text-(--ink-secondary)">
        {booking.ownerUid ? '這筆預約由建立預約的人管理。' : '這是改版前的預約。如需更動，請聯絡教會同工。'}
      </p>
      {onStaffDelete && (
        <div className="mt-4 border-t border-(--border-warm) pt-1">
          <button type="button" aria-expanded={staffOpen} aria-controls={panelId}
            onClick={() => { setStaffOpen(!staffOpen); setStaffName(''); setStaffError(''); }}
            className="flex min-h-11 items-center gap-2 rounded-lg text-sm font-semibold text-(--ink-secondary) hover:text-(--ink-primary) focus-visible:outline-2 focus-visible:outline-(--brand-accent)">
            <Trash2 size={14} aria-hidden="true" />全職同工代刪
            <ChevronDown size={14} aria-hidden="true" className={`motion-safe:transition-transform ${staffOpen ? 'rotate-180' : ''}`} />
          </button>
          <div id={panelId} hidden={!staffOpen}>
            <form onSubmit={confirmStaff} className="space-y-2 pt-1">
              <label htmlFor={nameId} className="block text-sm font-semibold">代刪同工姓名</label>
              <p id={nameId + '-hint'} className="text-sm text-(--ink-secondary)">請填寫你自己的姓名，下一步確認要刪除的預約。</p>
              <input ref={nameRef} id={nameId} name="staffName" autoComplete="off" enterKeyHint="go" maxLength={30}
                value={staffName} onChange={(event) => { setStaffName(event.target.value); setStaffError(''); }}
                aria-invalid={!!staffError} aria-describedby={staffError ? nameId + '-error' : nameId + '-hint'}
                className="block min-h-11 w-full rounded-xl border border-(--border-warm) px-3 py-2 text-base focus-visible:outline-2 focus-visible:outline-(--brand-accent)" />
              {staffError && <p id={nameId + '-error'} role="alert" className="text-sm font-semibold text-[#9A2B2B]">{staffError}</p>}
              <button type="submit" className="min-h-11 rounded-xl bg-(--surface-subtle) px-4 text-sm font-semibold text-(--ink-primary) hover:bg-[#EDE6DC] focus-visible:outline-2 focus-visible:outline-(--brand-accent) motion-safe:active:translate-y-px">下一步</button>
            </form>
          </div>
        </div>
      )}
    </BookingInfoDialog>
  );
}
