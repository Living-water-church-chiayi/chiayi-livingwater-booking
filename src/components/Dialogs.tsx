import React, { useEffect } from 'react';
import { BookingInfoDialog } from './BookingInfoDialog';
import { motion, AnimatePresence } from 'motion/react';
import type { Booking } from '../types';

function useEscapeClose(isOpen: boolean, disabled: boolean, onClose: () => void) {
  useEffect(() => {
    if (!isOpen || disabled) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, disabled, onClose]);
}

interface SeriesConfirmModalProps {
  isOpen: boolean;
  action: 'edit' | 'delete' | null;
  booking: Booking | null;
  isSubmitting: boolean;
  onClose: () => void;
  onSelectSingle: () => void;
  onSelectFuture: () => void;
}

export function SeriesConfirmModal({
  isOpen,
  action,
  isSubmitting,
  onClose,
  onSelectSingle,
  onSelectFuture,
}: SeriesConfirmModalProps) {
  useEscapeClose(isOpen, isSubmitting, onClose);
  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={() => !isSubmitting && onClose()}
          className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-[#1E1B18]/45 backdrop-blur-xs"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.96 }}
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-3xl shadow-2xl w-full max-w-sm overflow-hidden border border-[#EAE3D8]"
          >
            <div className="p-6">
              <h3 className="text-lg font-bold text-[#1E1B18] mb-1.5">
                {action === 'edit' ? '編輯重複預約' : '刪除重複預約'}
              </h3>
              <p className="text-sm text-[#6E665C] mb-5">
                這是一筆重複預約，請問要{action === 'edit' ? '套用變更' : '刪除'}到哪個範圍？
              </p>

              <div className="flex flex-col gap-2.5">
                <button
                  type="button"
                  onClick={onSelectSingle}
                  disabled={isSubmitting}
                  className="w-full px-4 py-3 text-sm font-semibold text-[#1E1B18] bg-[#F4F0E9] hover:bg-[#EAE3D8] rounded-xl transition text-left flex items-center justify-between cursor-pointer"
                >
                  <span>僅此一筆預約</span>
                  {isSubmitting && (
                    <span className="w-4 h-4 border-2 border-[#8A8177]/30 border-t-[#5C554C] rounded-full animate-spin" />
                  )}
                </button>
                <button
                  type="button"
                  onClick={onSelectFuture}
                  disabled={isSubmitting}
                  className="w-full px-4 py-3 text-sm font-semibold text-white bg-[#B85A1F] hover:bg-[#9E4B18] disabled:opacity-50 rounded-xl transition text-left flex items-center justify-between cursor-pointer"
                >
                  <span>此預約及後續所有預約</span>
                  {isSubmitting && (
                    <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                  )}
                </button>
              </div>
            </div>

            <div className="px-6 py-3.5 border-t border-[#EFEAE1] bg-[#FAF8F4] flex justify-end">
              <button
                type="button"
                onClick={onClose}
                disabled={isSubmitting}
                className="px-4 py-2 text-sm font-semibold text-[#5C554C] hover:bg-[#EDE6DC] rounded-xl transition cursor-pointer"
              >
                取消
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

interface DeleteConfirmModalProps {
  isOpen: boolean;
  applyToFuture: boolean;
  isSubmitting: boolean;
  staffName?: string;
  booking?: Booking | null;
  onClose: () => void;
  onConfirm: () => void;
}

export function DeleteConfirmModal({
  isOpen, applyToFuture, isSubmitting, staffName, booking, onClose, onConfirm,
}: DeleteConfirmModalProps) {
  if (!isOpen) return null;
  return (
    <BookingInfoDialog title={staffName ? '確認代刪這筆預約' : '確認刪除預約'} busy={isSubmitting} onClose={onClose} footer={<>
      <button type="button" onClick={onClose} disabled={isSubmitting}
        className="min-h-11 rounded-xl px-4 text-sm font-semibold text-(--ink-secondary) hover:bg-(--surface-subtle) focus-visible:outline-2 focus-visible:outline-(--brand-accent)">取消</button>
      <button type="button" onClick={onConfirm} disabled={isSubmitting}
        className="min-h-11 rounded-xl bg-[#AC3333] px-4 text-sm font-semibold text-white hover:bg-[#942C2C] focus-visible:outline-2 focus-visible:outline-[#942C2C] disabled:opacity-50 motion-safe:active:translate-y-px">
        {isSubmitting ? '刪除中…' : staffName ? '確認代刪' : '確認刪除'}
      </button>
    </>}>
      {booking && <p className="mb-2 text-sm font-semibold tabular-nums">{booking.venue}　{booking.date}　{booking.startTime}–{booking.endTime}　{booking.borrower}</p>}
      <p className="text-sm leading-relaxed text-(--ink-secondary)">
        {staffName ? `將以${staffName}的名義代為刪除這一筆預約。` : applyToFuture ? '將刪除本次及同系列之後的預約。' : '將刪除這一筆預約。'}刪除後，時段會開放借用。
      </p>
    </BookingInfoDialog>
  );
}
