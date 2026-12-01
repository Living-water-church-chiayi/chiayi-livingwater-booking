import React, { memo, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import {
  Calendar as CalendarIcon,
  ChevronLeft,
  ChevronRight,
  ClipboardPaste,
  Clock,
  Copy,
  Edit2,
  Eye,
  MapPin,
  Plus,
  Repeat,
  Search,
  Users,
  X,
} from 'lucide-react';
import { motion } from 'motion/react';
import { LATEST_START_TIME, MONTH_NAMES, VENUES, WEEKDAYS } from '../constants';
import type { Booking } from '../types';
import {
  addDaysToDateStr,
  compareBookingsForDisplay,
  formatDateShort,
  formatDurationLabel,
  getBookingStyle,
  getBookingType,
  getBookingVenueLabel,
  getCurrentTimeStr,
  getTodayStr,
  getVenueStyle,
  isChurchWideBooking,
  isChurchWideBookingType,
} from '../utils/bookingUtils';

interface MonthCalendarProps {
  bookings: Booking[];
  orderedVenues?: string[];
  isInitialLoading: boolean;
  isDataUnavailable?: boolean;
  currentDate: Date;
  selectedDateStr: string;
  selectedVenues: string[];
  searchQuery: string;
  clipboardBooking: Booking | null;
  onSearchChange: (q: string) => void;
  onToggleVenue: (venue: string) => void;
  onSelectAllVenues: () => void;
  onPrevMonth: () => void;
  onNextMonth: () => void;
  onGoToToday: () => void;
  onSelectDate: (dateStr: string) => void;
  onContextMenuDate: (event: React.MouseEvent<HTMLElement>, dateStr: string) => void;
  onNewBooking: (dateStr: string) => void;
  onEditBooking: (booking: Booking) => void;
  canEditBooking?: (booking: Booking) => boolean;
  onCopyBooking: (booking: Booking) => void;
  onPasteToDate: (dateStr: string) => void;
}

const MOBILE_SHORT_VENUE: Record<string, string> = {
  '2F主堂': '2F主堂',
  '飛鷹堂': '飛鷹堂',
  '副堂': '副堂',
  '馬可餐廳': '馬可',
  '4F': '4F',
  '3F大空間': '3F空間',
  '3F幼幼班': '幼幼班',
  '3F會議室': '會議室',
  '方舟小棧': '方舟',
  '豐盛教室': '豐盛',
  '地下室': '地下室',
};

const getMobileEventLabel = (booking: Booking): string => {
  if (isChurchWideBookingType(getBookingType(booking))) {
    return booking.purpose || '全教會';
  }
  return MOBILE_SHORT_VENUE[booking.venue] || booking.venue;
};

const MonthCalendar = memo(function MonthCalendar({
  bookings,
  orderedVenues,
  isInitialLoading,
  isDataUnavailable = false,
  currentDate,
  selectedDateStr,
  selectedVenues,
  searchQuery,
  clipboardBooking,
  onSearchChange,
  onToggleVenue,
  onSelectAllVenues,
  onPrevMonth,
  onNextMonth,
  onGoToToday,
  onSelectDate,
  onContextMenuDate,
  onNewBooking,
  onEditBooking,
  canEditBooking,
  onCopyBooking,
  onPasteToDate,
}: MonthCalendarProps) {
  const swipeStartRef = useRef<{ x: number; y: number } | null>(null);
  const sheetDragStartYRef = useRef<number | null>(null);
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false);
  const [mobileSheetOpen, setMobileSheetOpen] = useState(false);

  const searchRef = useRef<HTMLInputElement>(null);
  useLayoutEffect(() => {
    if (mobileSearchOpen) searchRef.current?.focus();
  }, [mobileSearchOpen]);

  const sheetRef = useRef<HTMLDialogElement>(null);
  const gridRef = useRef<HTMLDivElement>(null);
  const focusSelectedDay = useRef(false);

  useLayoutEffect(() => {
    if (focusSelectedDay.current) {
      gridRef.current?.querySelector<HTMLButtonElement>('button[aria-pressed="true"]')?.focus();
      focusSelectedDay.current = false;
    }
  }, [selectedDateStr]);

  useLayoutEffect(() => {
    const sheet = sheetRef.current;
    if (!mobileSheetOpen || !sheet) return;
    sheet.showModal();
    return () => sheet.close();
  }, [mobileSheetOpen]);

  const closeMobileSheet = () => {
    const sheet = sheetRef.current;
    if (!sheet?.open) return;
    sheet.close();
    setMobileSheetOpen(false);
    if (document.activeElement === document.body || gridRef.current?.contains(document.activeElement)) {
      gridRef.current?.querySelector<HTMLButtonElement>('button[aria-pressed="true"]')?.focus({ preventScroll: true });
    }
  };

  // Close mobile bottom sheet automatically if viewport expands to desktop split-view
  useEffect(() => {
    if (!mobileSheetOpen) return;
    const onResize = () => {
      if (window.innerWidth >= 1024) setMobileSheetOpen(false);
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, [mobileSheetOpen]);

  // Lock background scroll while mobile day sheet is open
  useEffect(() => {
    if (!mobileSheetOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [mobileSheetOpen]);

  const todayStr = getTodayStr();
  const year = currentDate.getFullYear();
  const month = currentDate.getMonth();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const firstDayOfMonth = new Date(year, month, 1).getDay();

  const normalizedQuery = searchQuery.trim().toLowerCase();
  const isAllVenuesSelected = selectedVenues.length === VENUES.length;
  const selectedVenueSet = useMemo(() => new Set(selectedVenues), [selectedVenues]);

  // Pre-index bookings by date once
  const bookingsByDate = useMemo(() => {
    const byDate = new Map<string, Booking[]>();

    for (const b of bookings) {
      const churchWide = isChurchWideBookingType(getBookingType(b));
      if (!churchWide && !selectedVenueSet.has(b.venue)) continue;

      if (normalizedQuery) {
        const hay = `${b.borrower} ${b.purpose} ${b.venue} ${getBookingVenueLabel(b)}`.toLowerCase();
        if (!hay.includes(normalizedQuery)) continue;
      }

      const arr = byDate.get(b.date);
      if (arr) arr.push(b);
      else byDate.set(b.date, [b]);
    }

    byDate.forEach((arr) => arr.sort(compareBookingsForDisplay));
    return byDate;
  }, [bookings, selectedVenueSet, normalizedQuery]);

  const currentMonthPrefix = `${year}-${String(month + 1).padStart(2, '0')}-`;
  const monthBookingCount = useMemo(() => {
    let total = 0;
    bookingsByDate.forEach((arr, dateStr) => {
      if (dateStr.startsWith(currentMonthPrefix)) total += arr.length;
    });
    return total;
  }, [bookingsByDate, currentMonthPrefix]);

  const selectedDateBookings = bookingsByDate.get(selectedDateStr) ?? [];

  const handleTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    if (e.touches.length !== 1) {
      swipeStartRef.current = null;
      return;
    }
    const t = e.changedTouches[0];
    swipeStartRef.current = { x: t.clientX, y: t.clientY };
  };

  const handleTouchEnd = (e: React.TouchEvent<HTMLDivElement>) => {
    const start = swipeStartRef.current;
    swipeStartRef.current = null;
    if (!start || e.touches.length > 0) return;
    const t = e.changedTouches[0];
    const dx = t.clientX - start.x;
    const dy = t.clientY - start.y;
    if (Math.abs(dx) < 55 || Math.abs(dx) <= Math.abs(dy) * 1.2) return;
    if (dx > 0) onPrevMonth();
    else onNextMonth();
  };

  const handleDateCellClick = (dateStr: string) => {
    onSelectDate(dateStr);
    if (typeof window !== 'undefined' && window.innerWidth < 1024) {
      setMobileSheetOpen(true);
    }
  };

  const stepSelectedDay = (delta: number) => {
    onSelectDate(addDaysToDateStr(selectedDateStr, delta));
  };

  const firstBookableDay = getCurrentTimeStr() >= LATEST_START_TIME ? addDaysToDateStr(todayStr, 1) : todayStr;
  const canBookDay = selectedDateStr >= firstBookableDay;
  const hasFilters = Boolean(normalizedQuery) || !isAllVenuesSelected;
  const dayCountLabel = isDataUnavailable ? '無法取得預約資料' : isInitialLoading ? '讀取預約中…' : `共 ${selectedDateBookings.length} 筆預約`;

  const handleDayKey = (event: React.KeyboardEvent<HTMLButtonElement>, date: string) => {
    if (event.altKey || event.metaKey || event.ctrlKey || event.shiftKey) return;
    const offset: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 };
    if (event.key in offset) {
      event.preventDefault();
      focusSelectedDay.current = true;
      onSelectDate(addDaysToDateStr(date, offset[event.key]));
    } else if (event.key === 'Enter' && date >= firstBookableDay && window.matchMedia('(min-width: 1024px)').matches) {
      event.preventDefault();
      onNewBooking(date);
    }
  };

  const renderAgendaContent = (compact = false) => (
    <div>
      {isDataUnavailable ? (
        <p className="rounded-2xl border border-[#E2D9CC] bg-[#FAF8F4] p-4 text-sm text-[#5C554C]">
          無法取得當日預約。請連線後重新整理。
        </p>
      ) : isInitialLoading ? (
        <div className="space-y-2.5">
          {Array.from({ length: 3 }).map((_, i) => (
            <div
              key={i}
              className="h-24 rounded-2xl bg-[#F7F4EE] border border-[#ECE5DA] motion-safe:animate-pulse"
            />
          ))}
        </div>
      ) : selectedDateBookings.length === 0 ? (
        <div className="py-10 text-center rounded-2xl border border-dashed border-[#E2D9CC] bg-[#FCFBF8]">
          <div className="w-11 h-11 rounded-2xl bg-white border border-[#EAE3D8] flex items-center justify-center mx-auto mb-2.5 text-[#C2B7A9]">
            <CalendarIcon size={20} />
          </div>
          <p className="text-sm font-semibold text-[#6E665C]">
            {hasFilters ? '當日沒有符合篩選條件的預約' : '當日尚無場地預約'}
          </p>
          {hasFilters && (
            <button
              type="button"
              onClick={() => { onSearchChange(''); onSelectAllVenues(); }}
              className="mt-3 px-3.5 py-2 rounded-xl bg-[#FFF3E3] text-xs font-bold text-[#B85A1F] hover:bg-[#FDE7CC] active:scale-95 transition inline-flex items-center gap-1 cursor-pointer"
            >
              清除篩選
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-2.5 lg:max-h-[calc(100vh-220px)] lg:overflow-y-auto custom-scrollbar lg:pr-0.5">
          {selectedDateBookings.map((b, idx) => {
            const style = getBookingStyle(b);
            const duration = formatDurationLabel(b.startTime, b.endTime);
            const editable = canEditBooking?.(b) === true;
            const action = editable ? '編輯' : '查看';
            const churchWide = isChurchWideBookingType(getBookingType(b));
            const venueLabel = churchWide && !isChurchWideBooking(b) ? '全教會活動（不封鎖場地）' : getBookingVenueLabel(b);

            return (
              <motion.article
                key={b.id}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.18, delay: Math.min(idx * 0.03, 0.15) }}
                className={`relative rounded-2xl border p-3.5 transition-colors flex flex-col gap-2 ${style.card}`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 flex-wrap min-w-0">
                    <span className="inline-flex items-center gap-1 text-sm font-bold tabular-nums text-[#1E1B18]">
                      <Clock size={13} className="opacity-70 shrink-0" />
                      {b.startTime}–{b.endTime}
                    </span>
                    {duration && (
                      <span className="px-1.5 py-0.5 rounded-md bg-white/80 text-[10px] font-semibold text-[#5C554C]">
                        {duration}
                      </span>
                    )}
                    {b.groupId && (
                      <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-md bg-white/80 text-[10px] font-semibold text-[#5C554C]">
                        <Repeat size={10} />
                        重複
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        if (compact) closeMobileSheet();
                        onCopyBooking(b);
                      }}
                      className="relative z-10 grid size-10 sm:size-8 place-items-center rounded-lg bg-white/85 text-[#5C554C] hover:bg-white hover:text-[#B85A1F] focus-visible:outline-2 focus-visible:outline-[#B85A1F] motion-safe:active:scale-95 cursor-pointer"
                      aria-label={`複製 ${b.venue} ${b.startTime} ${b.borrower} 的預約`}
                      title="複製此預約"
                    >
                      <Copy size={14} aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        if (compact) closeMobileSheet();
                        onEditBooking(b);
                      }}
                      className="grid size-10 sm:size-8 place-items-center rounded-lg bg-white/85 text-[#5C554C] hover:bg-white hover:text-[#B85A1F] cursor-pointer after:absolute after:inset-0 after:rounded-2xl focus-visible:after:outline-2 focus-visible:after:outline-[#B85A1F]"
                      aria-label={`${action} ${b.venue} ${b.startTime} ${b.borrower} 的預約`}
                      title={`${action}此預約`}
                    >
                      {editable ? <Edit2 size={14} aria-hidden="true" /> : <Eye size={14} aria-hidden="true" />}
                    </button>
                  </div>
                </div>

                <div className="flex items-center gap-2.5 flex-wrap text-xs sm:text-sm">
                  <span className="inline-flex items-center gap-1 font-bold text-[#1E1B18]">
                    <MapPin size={13} className="opacity-70 shrink-0" />
                    {venueLabel}
                  </span>
                  <span className="inline-flex items-center gap-1 text-[#4A433C] font-medium">
                    <Users size={13} className="opacity-65 shrink-0" />
                    {b.borrower}
                  </span>
                </div>

                <p className="text-xs text-[#5C554C] bg-white/65 rounded-xl px-3 py-1.5 border border-black/5 truncate">
                  {b.purpose}
                </p>
              </motion.article>
            );
          })}
        </div>
      )}
    </div>
  );

  return (
    /* Responsive Layout:
       - Phone & Tablet Portrait (< 1024px): single-screen readable calendar + instant slide-up Day Bottom Sheet (zero scroll back-and-forth!)
       - Tablet Landscape & Desktop (>= 1024px): side-by-side Calendar + Sticky Agenda panel! */
    <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_360px] xl:grid-cols-[minmax(0,1fr)_400px] gap-4 sm:gap-5 items-start">
      {/* LEFT / TOP: Month Calendar Card */}
      <div className="bg-white rounded-3xl border border-[#E8E1D6] shadow-[0_4px_20px_rgba(30,27,24,0.04)] overflow-hidden p-2.5 sm:p-5">
        {/* Month Header + Search */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 mb-3">
          <div className="flex items-center justify-between sm:justify-start gap-2.5">
            <div className="flex items-center gap-2 min-w-0">
              <h2 className="text-base sm:text-xl font-bold text-[#1E1B18] tracking-tight tabular-nums whitespace-nowrap">
                {year} 年 {MONTH_NAMES[month]}
              </h2>
              <span className="text-[11px] font-semibold text-[#7A7167] bg-[#F3EFE8] px-2 py-0.5 rounded-full tabular-nums shrink-0">
                {isDataUnavailable ? '待同步' : isInitialLoading ? '讀取中…' : `${monthBookingCount} 筆`}
              </span>
            </div>

            <div className="flex items-center gap-1">
              {/* Mobile search toggle icon */}
              <button
                type="button"
                onClick={() => setMobileSearchOpen((v) => !v)}
                className={`sm:hidden w-9 h-9 rounded-xl flex items-center justify-center border transition cursor-pointer ${
                  mobileSearchOpen || searchQuery
                    ? 'bg-[#FFF3E3] text-[#B85A1F] border-[#E8C59B]'
                    : 'bg-[#F5F1EA] text-[#5C554C] border-transparent'
                }`}
                aria-label={mobileSearchOpen ? '收合搜尋' : searchQuery ? '展開已套用的搜尋' : '搜尋預約'}
                aria-expanded={mobileSearchOpen}
                aria-controls="calendar-search"
              >
                <Search size={16} />
              </button>

              <div className="flex items-center gap-0.5 bg-[#F5F1EA] p-1 rounded-xl">
                <button
                  type="button"
                  onClick={onPrevMonth}
                  className="w-8 h-8 sm:w-8 sm:h-8 flex items-center justify-center hover:bg-white rounded-lg text-[#5C554C] hover:text-[#1E1B18] active:scale-95 transition cursor-pointer"
                  aria-label="上個月"
                >
                  <ChevronLeft size={17} />
                </button>
                <button
                  type="button"
                  onClick={onGoToToday}
                  className="px-2.5 h-8 text-xs font-semibold text-[#5C554C] hover:text-[#B85A1F] hover:bg-white rounded-lg active:scale-95 transition cursor-pointer whitespace-nowrap"
                >
                  今天
                </button>
                <button
                  type="button"
                  onClick={onNextMonth}
                  className="w-8 h-8 sm:w-8 sm:h-8 flex items-center justify-center hover:bg-white rounded-lg text-[#5C554C] hover:text-[#1E1B18] active:scale-95 transition cursor-pointer"
                  aria-label="下個月"
                >
                  <ChevronRight size={17} />
                </button>
              </div>
            </div>
          </div>

          {/* Search Bar: Always visible on Tablet/Desktop; clean collapsible on Phone */}
          <div className={`${mobileSearchOpen ? 'block' : 'hidden'} sm:block relative w-full sm:w-56 xl:w-64`}>
            <Search
              size={15}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-[#9A9085] pointer-events-none"
            />
            <input
              ref={searchRef}
              id="calendar-search"
              name="bookingSearch"
              aria-label="搜尋借用人、用途、場地"
              type="text"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="搜尋借用人、用途、場地…"
              className="w-full pl-9 pr-8 py-2 rounded-xl bg-[#FAF8F4] border border-[#E6DFD3] focus:bg-white focus:border-[#B85A1F] focus:ring-2 focus:ring-[#B85A1F]/15 text-[16px] sm:text-sm text-[#1E1B18] placeholder:text-[#9A9085] outline-none transition"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => { onSearchChange(''); searchRef.current?.focus(); }}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-[#8A8177] hover:text-[#1E1B18] cursor-pointer"
                aria-label="清除搜尋"
              >
                <X size={14} />
              </button>
            )}
          </div>
        </div>

        {/* Venue Filter Strip — smooth horizontal snap on phone, neat wrap on tablet/desktop */}
        <div className="flex items-center gap-1.5 mb-3 overflow-x-auto pb-1 no-scrollbar snap-x -mx-3 px-3 sm:mx-0 sm:px-0 sm:flex-wrap">
          <button
            type="button"
            onClick={onSelectAllVenues}
            aria-pressed={isAllVenuesSelected}
            className={`px-3 py-1.5 sm:py-1 rounded-full text-xs sm:text-[11px] font-semibold whitespace-nowrap motion-safe:transition-transform motion-safe:active:scale-[0.98] border shrink-0 snap-start cursor-pointer ${
              isAllVenuesSelected
                ? 'bg-[#1E1B18] text-[#FAF8F4] border-[#1E1B18]'
                : 'bg-white text-[#6E665C] border-[#E0D8CC] hover:bg-[#F5F1EA]'
            }`}
          >
            全部場地
          </button>

          {(orderedVenues ?? VENUES).map((venue) => {
            const isSelected = selectedVenueSet.has(venue);
            const style = getVenueStyle(venue);
            return (
              <button
                key={venue}
                type="button"
                onClick={() => onToggleVenue(venue)}
                aria-pressed={isSelected && !isAllVenuesSelected}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 sm:py-1 rounded-full text-xs sm:text-[11px] font-semibold whitespace-nowrap motion-safe:transition-transform motion-safe:active:scale-[0.98] border shrink-0 snap-start cursor-pointer ${
                  isSelected && !isAllVenuesSelected
                    ? `${style.pillActive} shadow-2xs`
                    : isSelected
                    ? 'bg-[#FAF8F4] text-[#4E4740] border-[#E5DDD1] hover:border-[#CFC4B4]'
                    : 'bg-white text-[#A39A90] border-[#ECE6DD] hover:text-[#5C554C]'
                }`}
              >
                <span
                  className={`w-1.5 h-1.5 rounded-full ${isSelected ? style.dot : 'bg-[#D2C9BC]'}`}
                />
                {venue}
              </button>
            );
          })}
        </div>

        {/* Month Grid */}
        <div
          onTouchStart={handleTouchStart}
          onTouchEnd={handleTouchEnd}
          onTouchCancel={() => {
            swipeStartRef.current = null;
          }}
          className="[touch-action:pan-y_pinch-zoom] select-none"
        >
          <div className="rounded-2xl overflow-hidden border border-[#EAE3D8] bg-[#EAE3D8]">
            <div className="grid grid-cols-7 gap-px">
              {WEEKDAYS.map((day, i) => (
                <div
                  key={day}
                  className={`bg-[#FAF8F4] py-2 text-center text-[11px] font-bold tracking-wider ${
                    i === 0 ? 'text-[#B84637]' : i === 6 ? 'text-[#8A6D46]' : 'text-[#7A7167]'
                  }`}
                >
                  {day}
                </div>
              ))}
            </div>

              <div ref={gridRef} className="grid grid-cols-7 gap-px mt-px">
                {Array.from({ length: firstDayOfMonth }).map((_, idx) => (
                  <div
                    key={`pad-${idx}`}
                    className="bg-[#FDFCFA] min-h-[72px] sm:min-h-[84px] lg:min-h-[92px]"
                  />
                ))}

                {Array.from({ length: daysInMonth }).map((_, idx) => {
                  const day = idx + 1;
                  const dateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
                  const dayBookings = bookingsByDate.get(dateStr) ?? [];
                  const isToday = dateStr === todayStr;
                  const isSelected = dateStr === selectedDateStr;
                  const isPast = dateStr < todayStr;

                  return (
                    <button
                      key={dateStr}
                      type="button"
                      data-date={dateStr}
                      tabIndex={isSelected ? 0 : -1}
                      aria-pressed={isSelected}
                      aria-current={isToday ? 'date' : undefined}
                      aria-label={`${year}年${formatDateShort(dateStr)}${isDataUnavailable || isInitialLoading ? '' : `，${dayBookings.length} 筆預約`}`}
                      onKeyDown={(event) => handleDayKey(event, dateStr)}
                      onClick={() => handleDateCellClick(dateStr)}
                      onContextMenu={(e) => onContextMenuDate(e, dateStr)}
                      className={`min-w-0 text-left focus-visible:z-10 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[#8E4716] min-h-[72px] sm:min-h-[84px] lg:min-h-[92px] p-0.5 sm:p-1.5 transition-colors cursor-pointer relative flex flex-col active:bg-[#FFF3E3] ${
                        isSelected ? 'bg-[#FFF8F0]' : 'bg-white hover:bg-[#FBF9F5]'
                      }`}
                    >
                      {/* Smooth spring selection frame that glides between tapped dates */}
                      {isSelected && (
                        <motion.span
                          layoutId="calendar-selected-day"
                          transition={{ type: 'spring', stiffness: 480, damping: 36 }}
                          className="pointer-events-none absolute inset-0 ring-2 ring-inset ring-[#C86D2D] z-10"
                        />
                      )}

                      {/* Day Number */}
                      <span className="flex items-center justify-center sm:justify-end mb-0.5 sm:mb-1">
                        <span
                          className={`inline-flex items-center justify-center w-5 h-5 sm:w-6 sm:h-6 rounded-full text-[11px] sm:text-xs font-semibold tabular-nums transition-colors ${
                            isToday
                              ? 'bg-[#B85A1F] text-white shadow-xs'
                              : isSelected
                              ? 'bg-[#FBE7D3] text-[#8E4716] font-bold'
                              : isPast
                              ? 'text-[#A89F95]'
                              : 'text-[#2D2823]'
                          }`}
                        >
                          {day}
                        </span>
                      </span>

                      {/* Phone: Readable Mini Color-Coded Event Labels (no mystery dots!) */}
                      <span className="flex sm:hidden flex-col gap-[2px] flex-1 overflow-hidden w-full">
                        {dayBookings.slice(0, 3).map((b) => {
                          const style = getBookingStyle(b);
                          return (
                            <span
                              key={b.id}
                              className={`w-full px-1 py-[1px] rounded-[4px] text-[9.5px] leading-[1.25] font-semibold truncate text-center ${style.chip}`}
                            >
                              {getMobileEventLabel(b)}
                            </span>
                          );
                        })}
                        {dayBookings.length > 3 && (
                          <span className="text-[9px] font-bold text-[#8A8177] leading-none text-center mt-0.5 tabular-nums">
                            +{dayBookings.length - 3}
                          </span>
                        )}
                      </span>

                      {/* Tablet & Desktop: Clean Mini Event Pills with Start Time */}
                      <span className="hidden sm:flex flex-col gap-0.5 flex-1 overflow-hidden">
                        {dayBookings.slice(0, 3).map((b) => {
                          const style = getBookingStyle(b);
                          const churchWide = isChurchWideBookingType(getBookingType(b));
                          const label = churchWide ? b.purpose || '全教會' : b.venue;
                          return (
                            <span
                              key={b.id}
                              title={`${b.startTime}–${b.endTime} ${getBookingVenueLabel(b)} · ${b.borrower} (${b.purpose})`}
                              className={`px-1 py-0.5 rounded-[5px] text-[10px] font-medium truncate leading-tight flex items-center gap-1 ${style.chip}`}
                            >
                              <span className="tabular-nums text-[9px] opacity-75 shrink-0">{b.startTime}</span>
                              <span className="truncate font-semibold">{label}</span>
                            </span>
                          );
                        })}
                        {dayBookings.length > 3 && (
                          <span className="text-[10px] font-semibold text-[#8A8177] pl-1 leading-tight">
                            +{dayBookings.length - 3} 筆
                          </span>
                        )}
                      </span>
                    </button>
                  );
                })}
              </div>
          </div>

          {/* Mobile / Tablet Portrait: Compact 1-Line Selected Day Trigger (Zero Back-and-Forth Scrolling!) */}
          <div className="lg:hidden mt-2.5 flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => setMobileSheetOpen(true)}
              className="w-full flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-2xl bg-[#FAF8F4] hover:bg-[#F3EFE8] border border-[#E6DFD3] active:scale-[0.99] transition cursor-pointer"
            >
              <div className="flex items-center gap-2 min-w-0">
                <span className="text-xs sm:text-sm font-bold text-[#1E1B18] whitespace-nowrap">
                  {formatDateShort(selectedDateStr)}
                </span>
                {selectedDateStr === todayStr && (
                  <span className="px-1.5 py-0.5 rounded-full bg-[#B85A1F] text-white text-[10px] font-bold shrink-0">
                    今天
                  </span>
                )}
                <span className="text-xs text-[#7A7167] tabular-nums truncate">
                  · {dayCountLabel}
                </span>
              </div>
              <span className="inline-flex items-center gap-0.5 text-xs font-bold text-[#B85A1F] shrink-0">
                查看詳情
                <ChevronRight size={14} />
              </span>
            </button>
          </div>

          <div className="flex items-center justify-between mt-2 px-1 text-[11px] text-[#8A8177]">
            <span className="lg:hidden">點選日期直接彈出當日詳情 · 左右滑動換月</span>
            <span className="hidden lg:inline">點選日期查看右側詳情 · 紅底標籤為全教會時段</span>
          </div>
        </div>
      </div>

      {/* Desktop day agenda */}
      <div className="hidden lg:block bg-white rounded-3xl border border-[#E8E1D6] shadow-[0_4px_20px_rgba(30,27,24,0.04)] p-5 lg:sticky lg:top-20">
        {/* Date Header + Quick Prev/Next Day Stepper */}
        <div className="flex items-center justify-between gap-2 pb-3.5 mb-3.5 border-b border-[#F2ECE3]">
          <div className="flex items-center gap-2 min-w-0">
            <div className="flex items-center bg-[#F5F1EA] rounded-xl p-0.5 shrink-0">
              <button
                type="button"
                onClick={() => stepSelectedDay(-1)}
                className="w-8 h-8 flex items-center justify-center rounded-lg text-[#5C554C] hover:bg-white active:scale-95 transition cursor-pointer"
                aria-label="前一天"
              >
                <ChevronLeft size={16} />
              </button>
              <button
                type="button"
                onClick={() => stepSelectedDay(1)}
                className="w-8 h-8 flex items-center justify-center rounded-lg text-[#5C554C] hover:bg-white active:scale-95 transition cursor-pointer"
                aria-label="後一天"
              >
                <ChevronRight size={16} />
              </button>
            </div>

            <div className="min-w-0">
              <div className="flex items-center gap-1.5 flex-wrap">
                <h3 className="text-base font-bold text-[#1E1B18] whitespace-nowrap">
                  {formatDateShort(selectedDateStr)}
                </h3>
                {selectedDateStr === todayStr && (
                  <span className="px-1.5 py-0.5 rounded-full bg-[#B85A1F] text-white text-[10px] font-bold">
                    今天
                  </span>
                )}
              </div>
              <p className="text-[11px] text-[#8A8177] tabular-nums">
                {dayCountLabel}
              </p>
            </div>
          </div>

          <div className="flex shrink-0 gap-1.5">
            {canBookDay && clipboardBooking && (
              <button
                type="button"
                onClick={() => onPasteToDate(selectedDateStr)}
                className="inline-flex items-center gap-1 px-2.5 h-9 rounded-xl text-xs font-semibold text-[#8E4716] bg-[#FFF3E3] hover:bg-[#FDE6CA] border border-[#E8C59B] active:scale-95 transition shrink-0 cursor-pointer"
                title="貼上複製的預約到此日"
              >
                <ClipboardPaste size={14} />
                <span>貼上</span>
              </button>
            )}
            {canBookDay && (
              <button
                type="button"
                onClick={() => onNewBooking(selectedDateStr)}
                aria-label={`新增 ${formatDateShort(selectedDateStr)} 預約`}
                className="inline-flex h-9 items-center gap-1 rounded-xl bg-[#B85A1F] px-3 text-xs font-semibold text-white hover:bg-[#9E4B18] cursor-pointer"
              >
                <Plus size={14} aria-hidden="true" /> 新增
              </button>
            )}
          </div>
        </div>

        {renderAgendaContent(false)}
      </div>

      {/* MOBILE / TABLET PORTRAIT (< 1024px): Instant Slide-Up Day Agenda Bottom Sheet */}
      {mobileSheetOpen && (
        <motion.dialog
          ref={sheetRef}
          aria-label="當日預約詳情"
          onCancel={(event) => { event.preventDefault(); closeMobileSheet(); }}
          onClick={(event) => { if (event.target === event.currentTarget) closeMobileSheet(); }}
          initial={{ y: 24, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          transition={{ duration: 0.16, ease: 'easeOut' }}
          className="fixed inset-x-0 top-auto bottom-0 mx-auto my-0 max-h-[78dvh] w-full max-w-xl overflow-hidden rounded-t-3xl border-t border-[#E8E1D6] bg-white text-[#1E1B18] shadow-2xl backdrop:bg-[#1E1B18]/45 backdrop:backdrop-blur-[2px] lg:hidden"
        >
          <div className="flex max-h-[78dvh] flex-col">
              {/* Drag Handle + Header (Swipe down to dismiss cleanly) */}
              <div
                onTouchStart={(e) => {
                  sheetDragStartYRef.current = e.changedTouches[0].clientY;
                }}
                onTouchCancel={() => { sheetDragStartYRef.current = null; }}
                onTouchEnd={(e) => {
                  const startY = sheetDragStartYRef.current;
                  sheetDragStartYRef.current = null;
                  if (startY !== null && e.changedTouches[0].clientY - startY > 55) {
                    closeMobileSheet();
                  }
                }}
                className="px-4 pt-2.5 pb-3 border-b border-[#F2ECE3] bg-[#FAF8F4]/90 shrink-0"
              >
                <div className="w-10 h-1 rounded-full bg-[#D8CFC2] mx-auto mb-2.5" />
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <div className="flex items-center bg-white border border-[#E6DFD3] rounded-xl p-0.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => stepSelectedDay(-1)}
                        className="w-8 h-8 flex items-center justify-center rounded-lg text-[#5C554C] active:bg-[#F5F1EA] transition cursor-pointer"
                        aria-label="前一天"
                      >
                        <ChevronLeft size={16} />
                      </button>
                      <button
                        type="button"
                        onClick={() => stepSelectedDay(1)}
                        className="w-8 h-8 flex items-center justify-center rounded-lg text-[#5C554C] active:bg-[#F5F1EA] transition cursor-pointer"
                        aria-label="後一天"
                      >
                        <ChevronRight size={16} />
                      </button>
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <h3 className="text-base font-bold text-[#1E1B18] whitespace-nowrap">
                          {formatDateShort(selectedDateStr)}
                        </h3>
                        {selectedDateStr === todayStr && (
                          <span className="px-1.5 py-0.5 rounded-full bg-[#B85A1F] text-white text-[10px] font-bold">
                            今天
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-[#8A8177] tabular-nums">
                        {dayCountLabel}
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={closeMobileSheet}
                    className="w-8 h-8 rounded-full bg-white border border-[#E6DFD3] text-[#6E665C] flex items-center justify-center active:scale-95 transition shrink-0 cursor-pointer"
                    aria-label="關閉當日詳情"
                  >
                    <X size={16} />
                  </button>
                </div>
              </div>

              {/* Scrollable Day Agenda List */}
              <div className="p-4 overflow-y-auto overscroll-contain custom-scrollbar flex-1">
                {renderAgendaContent(true)}
              </div>

              {/* Single Focused Action Footer (Bottom nav is covered by sheet, so strictly ONE booking CTA!) */}
              {canBookDay && (
                <div className="px-4 py-3 pb-safe border-t border-[#F0EAE0] bg-[#FAF8F4] flex items-center gap-2 shrink-0">
                {clipboardBooking && (
                  <button
                    type="button"
                    onClick={() => { closeMobileSheet(); onPasteToDate(selectedDateStr); }}
                    className="inline-flex items-center justify-center gap-1.5 px-3.5 h-11 rounded-2xl text-xs font-bold text-[#8E4716] bg-[#FFF3E3] border border-[#E8C59B] active:scale-95 transition shrink-0 cursor-pointer"
                  >
                    <ClipboardPaste size={15} />
                    <span>貼上到此日</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => { closeMobileSheet(); onNewBooking(selectedDateStr); }}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 h-11 rounded-2xl text-sm font-bold text-white bg-[#B85A1F] hover:bg-[#9E4B18] shadow-[0_4px_14px_rgba(184,90,31,0.28)] active:scale-[0.98] transition cursor-pointer"
                >
                  <Plus size={16} />
                  <span>新增 {formatDateShort(selectedDateStr)} 預約</span>
                </button>
                </div>
              )}
          </div>
        </motion.dialog>
      )}
    </div>
  );
});

export default MonthCalendar;
