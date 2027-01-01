'use client';

import {
  ChevronDoubleLeftIcon,
  ChevronDoubleRightIcon,
  ChevronDownIcon,
  BuildingStorefrontIcon,
  ChartBarIcon,
  ClockIcon,
  ClipboardDocumentListIcon,
  Cog6ToothIcon,
  CreditCardIcon,
  CubeIcon,
  DocumentTextIcon,
  ShoppingCartIcon,
  Squares2X2Icon,
  StarIcon,
  UserCircleIcon,
  UserPlusIcon,
  UsersIcon,
} from '@heroicons/react/24/solid';
import Link from 'next/link';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import { useEffect, useId, useMemo, useRef, useState } from 'react';
import type { KeyboardEvent, PointerEvent as ReactPointerEvent, ReactNode } from 'react';
import { useTranslation } from 'react-i18next';

import { formatLocaleCurrency, formatLocaleDateOnly, localeMetadata } from '@maramaralu/i18n';
import type { LocaleCode } from '@maramaralu/i18n';

import { ProductCard } from '../../components/ui';
import { BrandIcon } from '../../components/brand-icon';
import type { BrandIconName } from '../../components/brand-icon';
import { AppDownloadPanel } from '../../components/app-download-panel';
import { LanguageSelector } from '../../components/language-selector';
import { ThemeSelector } from '../../components/theme-selector';
import { useAuth } from '../../auth/auth-provider';
import { NotificationBell } from '../../auth/notification-provider';
import { useLanguage } from '../../i18n/language-provider';
import {
  createDemoOrders,
  demoFeedback,
  demoProducts,
  demoStaff,
  getBusinessDateIso,
  parseDemoOrders,
} from './demo-data';
import type {
  DemoFeedback,
  DemoPaymentMethod,
  DemoOrder,
  DemoOrderStatus,
  DemoProduct,
  DemoRating,
} from './demo-data';
import styles from './demo-workspace.module.css';

type DemoView =
  | 'storefront'
  | 'cart'
  | 'my-orders'
  | 'overview'
  | 'orders'
  | 'inventory'
  | 'customers'
  | 'feedback'
  | 'payments'
  | 'reports'
  | 'staff'
  | 'settings';

const viewIcons = {
  storefront: BuildingStorefrontIcon,
  cart: ShoppingCartIcon,
  'my-orders': DocumentTextIcon,
  overview: Squares2X2Icon,
  orders: ClipboardDocumentListIcon,
  inventory: CubeIcon,
  customers: UsersIcon,
  feedback: StarIcon,
  payments: CreditCardIcon,
  reports: ChartBarIcon,
  staff: UserPlusIcon,
  settings: Cog6ToothIcon,
} satisfies Record<DemoView, typeof Squares2X2Icon>;

function DemoNavIcon({ view }: { view: DemoView }) {
  const Icon = viewIcons[view];
  return <Icon aria-hidden="true" className={styles.navIcon} focusable="false" />;
}

type DemoStatsRange =
  'today' | 'yesterday' | '3d' | '7d' | '14d' | '30d' | '90d' | '1y' | '2y' | 'custom';
type SelectOption<Value extends string> = {
  value: Value;
  label: string;
  shortLabel?: string;
};

const businessTimeZoneOptions = [
  { value: 'Asia/Kolkata', label: 'India Standard Time · Asia/Kolkata', shortLabel: 'IST' },
  { value: 'UTC', label: 'Coordinated Universal Time · UTC', shortLabel: 'UTC' },
  { value: 'Asia/Dubai', label: 'Gulf Standard Time · Asia/Dubai', shortLabel: 'GST' },
  { value: 'Asia/Singapore', label: 'Singapore Time · Asia/Singapore', shortLabel: 'SGT' },
  { value: 'Europe/London', label: 'United Kingdom · Europe/London', shortLabel: 'UK' },
  { value: 'America/New_York', label: 'Eastern Time · America/New_York', shortLabel: 'ET' },
] as const;

type BusinessTimeZone = (typeof businessTimeZoneOptions)[number]['value'];

const ratingScale = [5, 4, 3, 2, 1] as const satisfies readonly DemoRating[];
const demoStatsStorageKey = 'maramaralu.demo.stats-range';
const demoCustomStartStorageKey = 'maramaralu.demo.stats-start';
const demoCustomEndStorageKey = 'maramaralu.demo.stats-end';
const demoOrdersStorageKey = 'maramaralu.demo.orders.v1';
const demoShopNameStorageKey = 'maramaralu.demo.shop-name';
const millisecondsPerDay = 24 * 60 * 60 * 1000;

function getScrollThumbSize(trackSize: number, clientSize: number, scrollSize: number): number {
  if (trackSize <= 0 || scrollSize <= 0) return 0;
  return Math.min(trackSize, Math.max(28, (trackSize * clientSize) / scrollSize));
}

function moveNavigationWithScrollbar(
  navigation: HTMLElement,
  scrollbar: HTMLElement,
  clientY: number,
  dragOffset: number,
): void {
  const track = scrollbar.getBoundingClientRect();
  const thumbHeight = getScrollThumbSize(
    track.height,
    navigation.clientHeight,
    navigation.scrollHeight,
  );
  const thumbTravel = track.height - thumbHeight;
  const scrollTravel = navigation.scrollHeight - navigation.clientHeight;
  if (thumbTravel <= 0 || scrollTravel <= 0) return;

  const thumbTop = Math.max(0, Math.min(thumbTravel, clientY - track.top - dragOffset));
  navigation.scrollTop = (thumbTop / thumbTravel) * scrollTravel;
}

function moveMetricsWithScrollbar(
  metrics: HTMLElement,
  scrollbar: HTMLElement,
  clientX: number,
  dragOffset: number,
): void {
  const track = scrollbar.getBoundingClientRect();
  const thumbWidth = getScrollThumbSize(track.width, metrics.clientWidth, metrics.scrollWidth);
  const thumbTravel = track.width - thumbWidth;
  const scrollTravel = metrics.scrollWidth - metrics.clientWidth;
  if (thumbTravel <= 0 || scrollTravel <= 0) return;

  const thumbLeft = Math.max(0, Math.min(thumbTravel, clientX - track.left - dragOffset));
  metrics.scrollLeft = (thumbLeft / thumbTravel) * scrollTravel;
}

interface DemoSalesDay {
  date: string;
  totalPaise: number;
  orderCount: number;
}

function isDemoStatsRange(value: string | null): value is DemoStatsRange {
  return (
    value === 'today' ||
    value === 'yesterday' ||
    value === '3d' ||
    value === '7d' ||
    value === '14d' ||
    value === '30d' ||
    value === '90d' ||
    value === '1y' ||
    value === '2y' ||
    value === 'custom'
  );
}

function isIsoDate(value: string | null): value is string {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00.000Z`);
  return Number.isFinite(date.valueOf()) && date.toISOString().slice(0, 10) === value;
}

function getDateRange(
  range: DemoStatsRange,
  customStart: string,
  customEnd: string,
  endDate: string,
): { startDate: string; endDate: string } {
  if (range === 'custom') return { startDate: customStart, endDate: customEnd };
  if (range === 'yesterday') {
    const yesterday = new Date(Date.parse(`${endDate}T00:00:00.000Z`) - millisecondsPerDay);
    const yesterdayIso = yesterday.toISOString().slice(0, 10);
    return { startDate: yesterdayIso, endDate: yesterdayIso };
  }

  const days = {
    today: 1,
    '3d': 3,
    '7d': 7,
    '14d': 14,
    '30d': 30,
    '90d': 90,
    '1y': 365,
    '2y': 730,
  }[range];
  const start = new Date(Date.parse(`${endDate}T00:00:00.000Z`) - (days - 1) * millisecondsPerDay);
  return { startDate: start.toISOString().slice(0, 10), endDate };
}

function groupSalesForChart(days: DemoSalesDay[], locale: keyof typeof localeMetadata) {
  if (days.length === 0) return [];
  const bucketCount = Math.min(days.length, 12);
  const bucketSize = Math.ceil(days.length / bucketCount);
  const dateFormatter = new Intl.DateTimeFormat(localeMetadata[locale].intlLocale, {
    day: 'numeric',
    month: 'short',
    timeZone: 'UTC',
  });

  return Array.from({ length: bucketCount }, (_, index) => {
    const bucket = days.slice(index * bucketSize, (index + 1) * bucketSize);
    const firstDay = bucket[0];
    if (!firstDay) return null;
    const date = new Date(`${firstDay.date}T12:00:00.000Z`);
    return {
      date: firstDay.date,
      label: dateFormatter.format(date),
      totalPaise: bucket.reduce((total, day) => total + day.totalPaise, 0),
    };
  }).filter((item) => item !== null);
}

function getSalesDays(orders: DemoOrder[]): DemoSalesDay[] {
  const salesByDate = new Map<string, DemoSalesDay>();
  for (const order of orders) {
    if (order.payment !== 'paid') continue;
    const day = salesByDate.get(order.pickupDateIso) ?? {
      date: order.pickupDateIso,
      totalPaise: 0,
      orderCount: 0,
    };
    day.totalPaise += order.totalPaise;
    day.orderCount += 1;
    salesByDate.set(order.pickupDateIso, day);
  }
  return [...salesByDate.values()].sort((first, second) => first.date.localeCompare(second.date));
}

function nextDemoOrderSequence(orders: DemoOrder[]): number {
  return (
    orders.reduce((maximum, order) => {
      const match = /^MM-DEMO-(\d+)$/.exec(order.number);
      return match?.[1] ? Math.max(maximum, Number(match[1])) : maximum;
    }, 0) + 1
  );
}

function getCalendarCells(month: string): Array<{ date: string; day: number } | null> {
  const [yearValue, monthValue] = month.split('-').map(Number);
  const year = yearValue ?? 0;
  const monthNumber = monthValue ?? 1;
  const firstWeekday = new Date(Date.UTC(year, monthNumber - 1, 1)).getUTCDay();
  const daysInMonth = new Date(Date.UTC(year, monthNumber, 0)).getUTCDate();
  const cellCount = Math.ceil((firstWeekday + daysInMonth) / 7) * 7;

  return Array.from({ length: cellCount }, (_, index) => {
    const day = index - firstWeekday + 1;
    if (day < 1 || day > daysInMonth) return null;
    return { date: `${month}-${String(day).padStart(2, '0')}`, day };
  });
}

function nextOrderStatus(status: DemoOrderStatus): DemoOrderStatus | null {
  if (status === 'requested') return 'accepted';
  if (status === 'accepted') return 'preparing';
  if (status === 'preparing') return 'ready';
  if (status === 'ready') return 'collected';
  return null;
}

function actionForStatus(status: DemoOrderStatus) {
  if (status === 'requested') return 'orderManagement.accept';
  if (status === 'accepted') return 'orderManagement.prepare';
  if (status === 'preparing') return 'orderManagement.markReady';
  if (status === 'ready') return 'orderManagement.collect';
  return 'orderStatus.collected';
}

function Status({ label, tone }: { label: string; tone: 'success' | 'warning' | 'neutral' }) {
  return <span className={`${styles.status} ${styles[`status${tone}`]}`}>{label}</span>;
}

function RatingStars({ rating, label }: { rating: number; label: string }) {
  return (
    <span className={styles.ratingStars} role="img" aria-label={label}>
      {Array.from({ length: 5 }, (_, index) => (
        <span aria-hidden="true" key={index}>
          {index < rating ? '★' : '☆'}
        </span>
      ))}
    </span>
  );
}

function getInitials(name: string) {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => Array.from(part)[0] ?? '')
    .join('')
    .toLocaleUpperCase();
}

function OptionSelect<Value extends string>({
  id,
  label,
  onChange,
  options,
  value,
  variant = 'field',
}: {
  id: string;
  label: string;
  onChange: (value: Value) => void;
  options: readonly SelectOption<Value>[];
  value: Value;
  variant?: 'field' | 'inline';
}) {
  const [isOpen, setIsOpen] = useState(false);
  const [opensAbove, setOpensAbove] = useState(false);
  const [menuMaxHeight, setMenuMaxHeight] = useState(416);
  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const optionRefs = useRef<Array<HTMLDivElement | null>>([]);
  const selectedIndex = options.findIndex((option) => option.value === value);
  const currentSelectedIndex = selectedIndex === -1 ? 0 : selectedIndex;
  const [activeIndex, setActiveIndex] = useState(currentSelectedIndex);
  const selectedOption = options[currentSelectedIndex];

  useEffect(() => {
    if (!isOpen) return;
    const root = rootRef.current;
    if (!root) return;
    const handlePointerDown = (event: PointerEvent) => {
      if (event.target instanceof Node && !root.contains(event.target)) setIsOpen(false);
    };
    document.addEventListener('pointerdown', handlePointerDown);
    return () => document.removeEventListener('pointerdown', handlePointerDown);
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    optionRefs.current[activeIndex]?.scrollIntoView?.({ block: 'nearest' });
  }, [activeIndex, isOpen]);

  if (!selectedOption) return null;

  const optionId = (index: number) => `${id}-option-${index}`;
  const labelId = `${id}-label`;
  const listboxId = `${id}-options`;

  function chooseOption(index: number) {
    const option = options[index];
    if (!option) return;
    onChange(option.value);
    setActiveIndex(index);
    setIsOpen(false);
    triggerRef.current?.focus();
  }

  function openMenu() {
    const triggerBounds = triggerRef.current?.getBoundingClientRect();
    if (triggerBounds) {
      const desiredHeight = Math.min(256, options.length * 24 + 8);
      const spaceAbove = Math.max(0, triggerBounds.top - 8);
      const spaceBelow = Math.max(0, window.innerHeight - triggerBounds.bottom - 8);
      const openAbove = spaceBelow < desiredHeight && spaceAbove > spaceBelow;
      const availableSpace = openAbove ? spaceAbove : spaceBelow;
      setOpensAbove(openAbove);
      setMenuMaxHeight(Math.max(120, Math.min(desiredHeight, availableSpace)));
    }
    setActiveIndex(currentSelectedIndex);
    setIsOpen(true);
  }

  function handleKeyDown(event: KeyboardEvent<HTMLButtonElement>) {
    if (event.key === 'Tab') {
      setIsOpen(false);
      return;
    }

    if (event.key === 'Escape' && isOpen) {
      event.preventDefault();
      setIsOpen(false);
      return;
    }

    if (!isOpen) {
      if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
        event.preventDefault();
        openMenu();
      } else if (event.key === 'Home' || event.key === 'End') {
        event.preventDefault();
        openMenu();
        if (event.key === 'Home') setActiveIndex(0);
        else setActiveIndex(options.length - 1);
      } else if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        openMenu();
      }
      return;
    }

    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      setActiveIndex((index) =>
        event.key === 'ArrowDown'
          ? (index + 1) % options.length
          : (index - 1 + options.length) % options.length,
      );
    } else if (event.key === 'Home' || event.key === 'End') {
      event.preventDefault();
      setActiveIndex(event.key === 'Home' ? 0 : options.length - 1);
    } else if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      chooseOption(activeIndex);
    }
  }

  const isInline = variant === 'inline';

  return (
    <div className={isInline ? styles.inlineRangeField : styles.rangeField}>
      {isInline ? null : <span id={labelId}>{label}</span>}
      <div
        className={
          isInline ? `${styles.rangeSelect} ${styles.inlineRangeSelect}` : styles.rangeSelect
        }
        ref={rootRef}
      >
        <button
          aria-activedescendant={isOpen ? optionId(activeIndex) : undefined}
          aria-controls={listboxId}
          aria-expanded={isOpen}
          aria-haspopup="listbox"
          aria-label={isInline ? label : undefined}
          aria-labelledby={isInline ? undefined : labelId}
          aria-valuetext={selectedOption.label}
          className={
            isInline
              ? `${styles.rangeSelectTrigger} ${styles.inlineRangeSelectTrigger}`
              : styles.rangeSelectTrigger
          }
          onClick={() => {
            if (isOpen) setIsOpen(false);
            else openMenu();
          }}
          onKeyDown={handleKeyDown}
          ref={triggerRef}
          role="combobox"
          type="button"
        >
          <span className={isInline ? styles.businessClockZone : undefined}>
            {selectedOption.shortLabel ?? selectedOption.label}
          </span>
          <ChevronDownIcon aria-hidden="true" className={styles.rangeSelectIcon} />
        </button>
        <div
          aria-label={isInline ? label : undefined}
          aria-labelledby={isInline ? undefined : labelId}
          className={[
            styles.rangeOptions,
            isInline ? styles.inlineRangeOptions : '',
            opensAbove ? styles.rangeOptionsAbove : '',
          ]
            .filter(Boolean)
            .join(' ')}
          hidden={!isOpen}
          id={listboxId}
          role="listbox"
          style={{ maxHeight: menuMaxHeight }}
        >
          {options.map((option, index) => {
            const isSelected = option.value === value;
            return (
              <div
                aria-selected={isSelected}
                className={styles.rangeOption}
                data-active={index === activeIndex}
                id={optionId(index)}
                key={option.value}
                onClick={() => chooseOption(index)}
                onMouseMove={() => setActiveIndex(index)}
                ref={(element) => {
                  optionRefs.current[index] = element;
                }}
                role="option"
              >
                <span aria-hidden="true" className={styles.rangeOptionMark}>
                  {isSelected ? '✓' : ''}
                </span>
                <span>{option.label}</span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

function BusinessClock({ locale, timeZone }: { locale: LocaleCode; timeZone: BusinessTimeZone }) {
  const [clockNow, setClockNow] = useState<number | null>(null);
  const formatter = useMemo(
    () =>
      new Intl.DateTimeFormat(localeMetadata[locale].intlLocale, {
        dateStyle: 'medium',
        timeStyle: 'medium',
        timeZone,
      }),
    [locale, timeZone],
  );
  const zoneFormatter = useMemo(
    () =>
      new Intl.DateTimeFormat(localeMetadata[locale].intlLocale, {
        timeZone,
        timeZoneName: 'short',
      }),
    [locale, timeZone],
  );

  useEffect(() => {
    const updateClock = () => setClockNow(Date.now());
    updateClock();
    const timerId = window.setInterval(updateClock, 1_000);
    return () => window.clearInterval(timerId);
  }, []);

  if (clockNow === null) return null;

  const now = new Date(clockNow);
  const formattedClock = formatter.format(now);
  const timeZoneName = zoneFormatter
    .formatToParts(now)
    .find((part) => part.type === 'timeZoneName')?.value;
  if (!timeZoneName) throw new RangeError(`Unable to format timezone name for ${timeZone}.`);

  return (
    <time
      aria-label={`${formattedClock} ${timeZoneName} (${timeZone})`}
      className={styles.businessClock}
      dateTime={now.toISOString()}
      title={timeZone}
    >
      <ClockIcon aria-hidden="true" className={styles.businessClockIcon} />
      <span>{formattedClock}</span>
    </time>
  );
}

function MetricStrip({ children, label }: { children: ReactNode; label: string }) {
  const metricsId = useId();
  const metricsRef = useRef<HTMLDivElement>(null);
  const dragOffset = useRef<number | null>(null);
  const [scrollMetrics, setScrollMetrics] = useState({
    clientWidth: 0,
    scrollLeft: 0,
    scrollWidth: 0,
  });
  const maxScroll = Math.max(0, scrollMetrics.scrollWidth - scrollMetrics.clientWidth);
  const hasOverflow = maxScroll > 0;
  const thumbWidthPercent =
    scrollMetrics.scrollWidth > 0
      ? Math.min(100, (scrollMetrics.clientWidth / scrollMetrics.scrollWidth) * 100)
      : 100;
  const thumbTravelPercent = 100 - thumbWidthPercent;

  useEffect(() => {
    const metrics = metricsRef.current;
    if (!metrics) return;

    const updateScrollMetrics = () => {
      const next = {
        clientWidth: metrics.clientWidth,
        scrollLeft: Math.round(metrics.scrollLeft),
        scrollWidth: metrics.scrollWidth,
      };
      setScrollMetrics((current) =>
        current.clientWidth === next.clientWidth &&
        current.scrollLeft === next.scrollLeft &&
        current.scrollWidth === next.scrollWidth
          ? current
          : next,
      );
    };

    updateScrollMetrics();
    metrics.addEventListener('scroll', updateScrollMetrics, { passive: true });
    window.addEventListener('resize', updateScrollMetrics);
    const resizeObserver =
      typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(updateScrollMetrics);
    resizeObserver?.observe(metrics);
    for (const child of metrics.children) resizeObserver?.observe(child);

    return () => {
      metrics.removeEventListener('scroll', updateScrollMetrics);
      window.removeEventListener('resize', updateScrollMetrics);
      resizeObserver?.disconnect();
    };
  }, []);

  const handleScrollbarPointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    const metrics = metricsRef.current;
    if (!metrics) return;

    const track = event.currentTarget.getBoundingClientRect();
    const thumbWidth = getScrollThumbSize(track.width, metrics.clientWidth, metrics.scrollWidth);
    const thumbTravel = track.width - thumbWidth;
    const pointerPosition = event.clientX - track.left;
    const thumbLeft = maxScroll > 0 ? (metrics.scrollLeft / maxScroll) * thumbTravel : 0;
    const isOnThumb = pointerPosition >= thumbLeft && pointerPosition <= thumbLeft + thumbWidth;
    dragOffset.current = isOnThumb ? pointerPosition - thumbLeft : thumbWidth / 2;
    event.currentTarget.setPointerCapture(event.pointerId);
    moveMetricsWithScrollbar(metrics, event.currentTarget, event.clientX, dragOffset.current);
  };

  const handleScrollbarPointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    const metrics = metricsRef.current;
    if (!metrics || dragOffset.current === null) return;
    moveMetricsWithScrollbar(metrics, event.currentTarget, event.clientX, dragOffset.current);
  };

  const handleScrollbarPointerUp = (event: ReactPointerEvent<HTMLDivElement>) => {
    dragOffset.current = null;
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
  };

  const handleScrollbarKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const metrics = metricsRef.current;
    if (!metrics) return;

    let nextScrollLeft: number | undefined;
    switch (event.key) {
      case 'ArrowLeft':
        nextScrollLeft = metrics.scrollLeft - 40;
        break;
      case 'ArrowRight':
        nextScrollLeft = metrics.scrollLeft + 40;
        break;
      case 'PageUp':
        nextScrollLeft = metrics.scrollLeft - metrics.clientWidth;
        break;
      case 'PageDown':
        nextScrollLeft = metrics.scrollLeft + metrics.clientWidth;
        break;
      case 'Home':
        nextScrollLeft = 0;
        break;
      case 'End':
        nextScrollLeft = metrics.scrollWidth;
        break;
      default:
        return;
    }

    event.preventDefault();
    metrics.scrollLeft = nextScrollLeft;
  };

  return (
    <div className={styles.metricStrip}>
      <div
        aria-label={label}
        className={styles.metricGrid}
        id={metricsId}
        ref={metricsRef}
        role="group"
        tabIndex={0}
      >
        {children}
      </div>
      {hasOverflow ? (
        <div
          aria-controls={metricsId}
          aria-label={label}
          aria-orientation="horizontal"
          aria-valuemax={maxScroll}
          aria-valuemin={0}
          aria-valuenow={Math.min(maxScroll, scrollMetrics.scrollLeft)}
          className={styles.metricScrollbar}
          onKeyDown={handleScrollbarKeyDown}
          onPointerCancel={handleScrollbarPointerUp}
          onPointerDown={handleScrollbarPointerDown}
          onPointerMove={handleScrollbarPointerMove}
          onPointerUp={handleScrollbarPointerUp}
          role="scrollbar"
          tabIndex={0}
        >
          <span
            aria-hidden="true"
            className={styles.metricScrollbarThumb}
            style={{
              left: `${maxScroll ? (scrollMetrics.scrollLeft / maxScroll) * thumbTravelPercent : 0}%`,
              width: `${thumbWidthPercent}%`,
            }}
          />
        </div>
      ) : null}
    </div>
  );
}

export function DemoWorkspace() {
  const { t } = useTranslation();
  const { locale } = useLanguage();
  const { client, profile, status: authStatus, user } = useAuth();
  const accountName = profile?.fullName.trim() || user?.email || t('auth.signOut');
  const router = useRouter();
  const [todayDateIso] = useState(() => getBusinessDateIso());
  const [clockTimeZone, setClockTimeZone] = useState<BusinessTimeZone>('Asia/Kolkata');
  const [initialOrders] = useState(() => createDemoOrders(todayDateIso));
  const [view, setView] = useState<DemoView>('overview');
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);
  const [orders, setOrders] = useState<DemoOrder[]>(initialOrders);
  const [selectedPaymentMethod, setSelectedPaymentMethod] = useState<DemoPaymentMethod | null>(
    null,
  );
  const [ordersReady, setOrdersReady] = useState(false);
  const [stock, setStock] = useState(
    demoProducts.map((product) => ({ productId: product.id, grams: product.stockGrams })),
  );
  const [staff, setStaff] = useState(demoStaff.map((member) => ({ ...member })));
  const [whatsappInfoOpen, setWhatsappInfoOpen] = useState(false);
  const [accountError, setAccountError] = useState<string | null>(null);
  const [isSigningOut, setIsSigningOut] = useState(false);
  const [feedback, setFeedback] = useState<DemoFeedback[]>(demoFeedback);
  const [demoFeedbackSequence, setDemoFeedbackSequence] = useState(1);
  const [selectedRating, setSelectedRating] = useState<DemoRating | null>(null);
  const [feedbackName, setFeedbackName] = useState('');
  const [feedbackComment, setFeedbackComment] = useState('');
  const [feedbackProductId, setFeedbackProductId] = useState('');
  const [cart, setCart] = useState<Record<string, number>>({});
  const [customerSearch, setCustomerSearch] = useState('');
  const [notice, setNotice] = useState('');
  const [shopName, setShopName] = useState('Sri Lakshmi Mudi Mill');
  const [statsRange, setStatsRange] = useState<DemoStatsRange>('7d');
  const [customStart, setCustomStart] = useState(() =>
    new Date(Date.parse(`${todayDateIso}T00:00:00.000Z`) - 29 * millisecondsPerDay)
      .toISOString()
      .slice(0, 10),
  );
  const [customEnd, setCustomEnd] = useState(todayDateIso);
  const [calendarMonth, setCalendarMonth] = useState(todayDateIso.slice(0, 7));
  const [selectedCalendarDate, setSelectedCalendarDate] = useState(todayDateIso);
  const [rangePreferenceError, setRangePreferenceError] = useState(false);
  const [navigationScroll, setNavigationScroll] = useState({
    clientHeight: 0,
    scrollHeight: 0,
    scrollTop: 0,
  });
  const navigationRef = useRef<HTMLElement | null>(null);
  const navigationScrollbarDragOffset = useRef<number | null>(null);
  const skipOrderPersistence = useRef(false);
  const topScrollProgressRef = useRef<HTMLSpanElement | null>(null);

  useEffect(() => {
    let isMobile = window.innerWidth <= 768;
    if (isMobile) setIsSidebarCollapsed(true);

    const handleResize = () => {
      const nextIsMobile = window.innerWidth <= 768;
      if (nextIsMobile === isMobile) return;
      isMobile = nextIsMobile;
      setIsSidebarCollapsed(nextIsMobile);
    };

    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  useEffect(() => {
    const progressBar = topScrollProgressRef.current;
    if (!progressBar) return;

    const updateProgress = () => {
      const scrollElement = document.scrollingElement ?? document.documentElement;
      const maxScroll = scrollElement.scrollHeight - scrollElement.clientHeight;
      const progress =
        maxScroll > 0 ? Math.max(0, Math.min(1, scrollElement.scrollTop / maxScroll)) : 0;
      progressBar.style.width = `${progress * 100}%`;
    };

    updateProgress();
    window.addEventListener('scroll', updateProgress, { passive: true });
    window.addEventListener('resize', updateProgress);

    return () => {
      window.removeEventListener('scroll', updateProgress);
      window.removeEventListener('resize', updateProgress);
    };
  }, []);

  useEffect(() => {
    const navigation = navigationRef.current;
    if (!navigation) return;

    const updateNavigationScroll = () => {
      setNavigationScroll({
        clientHeight: navigation.clientHeight,
        scrollHeight: navigation.scrollHeight,
        scrollTop: navigation.scrollTop,
      });
    };

    updateNavigationScroll();
    navigation.addEventListener('scroll', updateNavigationScroll, { passive: true });
    window.addEventListener('resize', updateNavigationScroll);

    const resizeObserver =
      typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(updateNavigationScroll);
    if (resizeObserver) {
      resizeObserver.observe(navigation);
      for (const child of navigation.children) resizeObserver.observe(child);
    }

    return () => {
      navigation.removeEventListener('scroll', updateNavigationScroll);
      window.removeEventListener('resize', updateNavigationScroll);
      resizeObserver?.disconnect();
    };
  }, [locale]);

  useEffect(() => {
    const restoreShopName = (value: string | null) => {
      const savedName = value?.trim();
      setShopName(savedName && savedName.length <= 80 ? savedName : 'Sri Lakshmi Mudi Mill');
    };

    try {
      restoreShopName(window.localStorage.getItem(demoShopNameStorageKey));
    } catch {
      setNotice(t('demo.preferenceSaveFailed'));
    }

    const handleStorage = (event: StorageEvent) => {
      if (event.key === demoShopNameStorageKey || event.key === null) {
        restoreShopName(event.key === null ? null : event.newValue);
      }
    };
    window.addEventListener('storage', handleStorage);
    return () => window.removeEventListener('storage', handleStorage);
  }, [t]);

  useEffect(() => {
    try {
      const savedRange = window.localStorage.getItem(demoStatsStorageKey);
      const savedStart = window.localStorage.getItem(demoCustomStartStorageKey);
      const savedEnd = window.localStorage.getItem(demoCustomEndStorageKey);
      if (isDemoStatsRange(savedRange)) setStatsRange(savedRange);
      if (isIsoDate(savedStart)) setCustomStart(savedStart);
      if (isIsoDate(savedEnd)) setCustomEnd(savedEnd);
    } catch {
      setRangePreferenceError(true);
    }
  }, []);

  useEffect(() => {
    const restoreOrders = (value: string | null) => {
      if (value === null) {
        skipOrderPersistence.current = true;
        setOrders(initialOrders);
        return;
      }
      const savedOrders = parseDemoOrders(value);
      if (savedOrders) {
        skipOrderPersistence.current = true;
        setOrders(savedOrders);
      } else {
        setNotice(t('demo.preferenceSaveFailed'));
        skipOrderPersistence.current = false;
        setOrders(initialOrders);
      }
    };

    try {
      restoreOrders(window.localStorage.getItem(demoOrdersStorageKey));
    } catch {
      setNotice(t('demo.preferenceSaveFailed'));
    }
    setOrdersReady(true);

    const handleStorage = (event: StorageEvent) => {
      if (event.key !== demoOrdersStorageKey && event.key !== null) return;
      restoreOrders(event.key === null ? null : event.newValue);
    };
    window.addEventListener('storage', handleStorage);
    return () => window.removeEventListener('storage', handleStorage);
  }, [initialOrders, t]);

  useEffect(() => {
    if (!ordersReady) return;
    if (skipOrderPersistence.current) {
      skipOrderPersistence.current = false;
      return;
    }
    try {
      window.localStorage.setItem(demoOrdersStorageKey, JSON.stringify(orders));
    } catch {
      setNotice(t('demo.preferenceSaveFailed'));
    }
  }, [orders, ordersReady, t]);

  const pageDetails: Record<DemoView, { title: string; description: string }> = {
    storefront: {
      title: t('demo.pages.storefront.title'),
      description: t('demo.pages.storefront.description'),
    },
    cart: { title: t('demo.pages.cart.title'), description: t('demo.pages.cart.description') },
    'my-orders': {
      title: t('demo.pages.myOrders.title'),
      description: t('demo.pages.myOrders.description'),
    },
    overview: {
      title: t('demo.pages.overview.title'),
      description: t('demo.pages.overview.description'),
    },
    orders: {
      title: t('demo.pages.orders.title'),
      description: t('demo.pages.orders.description'),
    },
    inventory: {
      title: t('demo.pages.inventory.title'),
      description: t('demo.pages.inventory.description'),
    },
    customers: {
      title: t('demo.pages.customers.title'),
      description: t('demo.pages.customers.description'),
    },
    feedback: {
      title: t('demo.pages.feedback.title'),
      description: t('demo.pages.feedback.description'),
    },
    payments: {
      title: t('demo.pages.payments.title'),
      description: t('demo.pages.payments.description'),
    },
    reports: {
      title: t('demo.pages.reports.title'),
      description: t('demo.pages.reports.description'),
    },
    staff: { title: t('demo.pages.staff.title'), description: t('demo.pages.staff.description') },
    settings: {
      title: t('demo.pages.settings.title'),
      description: t('demo.pages.settings.description'),
    },
  };
  const navGroups = [
    {
      label: t('demo.customerArea'),
      items: [
        { view: 'storefront' as const, label: pageDetails.storefront.title },
        { view: 'cart' as const, label: pageDetails.cart.title },
        { view: 'my-orders' as const, label: pageDetails['my-orders'].title },
      ],
    },
    {
      label: t('demo.storeArea'),
      items: [
        { view: 'overview' as const, label: pageDetails.overview.title },
        { view: 'orders' as const, label: pageDetails.orders.title },
        { view: 'inventory' as const, label: pageDetails.inventory.title },
        { view: 'customers' as const, label: pageDetails.customers.title },
        { view: 'feedback' as const, label: pageDetails.feedback.title },
        { view: 'payments' as const, label: pageDetails.payments.title },
        { view: 'reports' as const, label: pageDetails.reports.title },
        { view: 'staff' as const, label: pageDetails.staff.title },
      ],
    },
  ];
  const settingsNavItem = { view: 'settings' as const, label: pageDetails.settings.title };
  const cartCount = Object.values(cart).reduce((sum, count) => sum + count, 0);
  const activePage = pageDetails[view];
  const activeArea =
    view === 'storefront' || view === 'cart' || view === 'my-orders'
      ? t('demo.customerArea')
      : t('demo.storeArea');
  const productById = (id: string): DemoProduct =>
    demoProducts.find((product) => product.id === id) ?? demoProducts[0]!;
  const formatMoney = (amountPaise: number) => formatLocaleCurrency(amountPaise, locale);
  const averageRating =
    feedback.length === 0
      ? 0
      : feedback.reduce((total, item) => total + item.rating, 0) / feedback.length;
  const getStock = (productId: string) =>
    stock.find((item) => item.productId === productId)?.grams ?? 0;
  const cartTotalPaise = demoProducts.reduce(
    (total, product) => total + product.pricePaise * (cart[product.id] ?? 0),
    0,
  );
  const dateRange = getDateRange(statsRange, customStart, customEnd, todayDateIso);
  const validDateRange =
    isIsoDate(dateRange.startDate) &&
    isIsoDate(dateRange.endDate) &&
    dateRange.startDate <= dateRange.endDate &&
    dateRange.endDate <= todayDateIso;
  const ordersInRange = useMemo(
    () =>
      validDateRange
        ? orders.filter(
            (order) =>
              order.pickupDateIso >= dateRange.startDate &&
              order.pickupDateIso <= dateRange.endDate,
          )
        : [],
    [dateRange.endDate, dateRange.startDate, orders, validDateRange],
  );
  const salesInRange = useMemo(() => getSalesDays(ordersInRange), [ordersInRange]);
  const salesTotalPaise = ordersInRange
    .filter((order) => order.payment === 'paid')
    .reduce((total, order) => total + order.totalPaise, 0);
  const chartData = groupSalesForChart(salesInRange, locale);
  const chartPeak = Math.max(1, ...chartData.map((day) => day.totalPaise));
  const customerOrders = orders.filter(
    (order) => order.customer === 'Demo customer' || order.customer === 'Sowmya Reddy',
  );
  const customerOrdersInRange = validDateRange
    ? customerOrders.filter(
        (order) =>
          order.pickupDateIso >= dateRange.startDate && order.pickupDateIso <= dateRange.endDate,
      )
    : [];
  const customerTotalSpent = customerOrdersInRange.reduce(
    (total, order) => total + (order.payment === 'paid' ? order.totalPaise : 0),
    0,
  );
  const customers = useMemo(() => {
    const byName = new Map<string, { name: string; count: number; totalPaise: number }>();
    for (const order of orders) {
      const current = byName.get(order.customer) ?? {
        name: order.customer,
        count: 0,
        totalPaise: 0,
      };
      current.count += 1;
      current.totalPaise += order.totalPaise;
      byName.set(order.customer, current);
    }
    return [...byName.values()].filter((customer) =>
      customer.name.toLocaleLowerCase().includes(customerSearch.toLocaleLowerCase()),
    );
  }, [customerSearch, orders]);

  function saveStatsPreferences(range: DemoStatsRange, start: string, end: string) {
    try {
      window.localStorage.setItem(demoStatsStorageKey, range);
      window.localStorage.setItem(demoCustomStartStorageKey, start);
      window.localStorage.setItem(demoCustomEndStorageKey, end);
      setRangePreferenceError(false);
    } catch {
      setRangePreferenceError(true);
      setNotice(t('demo.preferenceSaveFailed'));
    }
  }

  async function signOutFromDemo() {
    if (!client) {
      setAccountError(t('auth.signOutFailed'));
      return;
    }

    setIsSigningOut(true);
    setAccountError(null);
    try {
      const { error } = await client.auth.signOut();
      if (error) setAccountError(`${t('auth.signOutFailed')} ${error.message}`);
    } catch (error) {
      const detail = error instanceof Error ? error.message : String(error);
      setAccountError(`${t('auth.signOutFailed')} ${detail}`);
    } finally {
      setIsSigningOut(false);
    }
  }

  function updateStatsRange(range: DemoStatsRange) {
    setStatsRange(range);
    saveStatsPreferences(range, customStart, customEnd);
  }

  function updateCustomStart(value: string) {
    setCustomStart(value);
    saveStatsPreferences(statsRange, value, customEnd);
  }

  function updateCustomEnd(value: string) {
    setCustomEnd(value);
    saveStatsPreferences(statsRange, customStart, value);
  }

  function updateOrder(id: string, update: (order: DemoOrder) => DemoOrder) {
    setOrders((current) => current.map((order) => (order.id === id ? update(order) : order)));
    setNotice(t('demo.previewNotice'));
  }

  function addToCart(productId: string) {
    setCart((current) => ({ ...current, [productId]: (current[productId] ?? 0) + 1 }));
    setNotice(t('demo.previewNotice'));
  }

  function placeDemoOrder() {
    const firstItem = demoProducts.find((product) => (cart[product.id] ?? 0) > 0);
    if (!firstItem) return;
    const quantity = cart[firstItem.id] ?? 1;
    const sequence = nextDemoOrderSequence(orders);
    const newOrder: DemoOrder = {
      id: `demo-order-${sequence}`,
      number: `MM-DEMO-${String(sequence).padStart(3, '0')}`,
      customer: 'Demo customer',
      productId: firstItem.id,
      quantity,
      pickupDate: formatLocaleDateOnly(todayDateIso, locale),
      pickupDateIso: todayDateIso,
      pickupWindow: '14:00–15:00',
      totalPaise: firstItem.pricePaise * quantity,
      status: 'requested',
      payment: 'due',
    };
    setOrders((current) => [newOrder, ...current]);
    setCart({});
    setNotice(t('demo.previewNotice'));
    setView('my-orders');
  }

  const orderRows = (visibleOrders: DemoOrder[], showAction: boolean) => (
    <div className={styles.tableWrap}>
      <table className={styles.table}>
        <thead>
          <tr>
            <th scope="col">{t('orderManagement.orderReference')}</th>
            <th scope="col">{t('orderManagement.customer')}</th>
            <th scope="col">{t('orderRequest.items')}</th>
            <th scope="col">{t('orderManagement.total')}</th>
            <th scope="col">{t('orderManagement.status')}</th>
            {showAction ? <th scope="col">{t('orderManagement.moreActions')}</th> : null}
          </tr>
        </thead>
        <tbody>
          {visibleOrders.map((order) => {
            const product = productById(order.productId);
            return (
              <tr key={order.id}>
                <td data-label={t('orderManagement.orderReference')}>
                  <strong>{order.number}</strong>
                </td>
                <td data-label={t('orderManagement.customer')}>{order.customer}</td>
                <td data-label={t('orderRequest.items')}>
                  {order.quantity} × {product.names[locale]}
                </td>
                <td data-label={t('orderManagement.total')}>{formatMoney(order.totalPaise)}</td>
                <td data-label={t('orderManagement.status')}>
                  <Status
                    label={t(`orderStatus.${order.status}`)}
                    tone={
                      order.status === 'ready' || order.status === 'collected'
                        ? 'success'
                        : 'warning'
                    }
                  />
                </td>
                {showAction ? (
                  <td data-label={t('orderManagement.moreActions')}>
                    <button
                      className={styles.smallButton}
                      disabled={order.status === 'collected'}
                      onClick={() => {
                        const nextStatus = nextOrderStatus(order.status);
                        if (nextStatus) {
                          updateOrder(order.id, (current) => ({ ...current, status: nextStatus }));
                        }
                      }}
                      type="button"
                    >
                      {t(actionForStatus(order.status))}
                    </button>
                  </td>
                ) : null}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );

  const renderOrderCalendar = (visibleOrders: DemoOrder[]) => {
    const orderCounts = new Map<string, number>();
    for (const order of visibleOrders) {
      orderCounts.set(order.pickupDateIso, (orderCounts.get(order.pickupDateIso) ?? 0) + 1);
    }
    const monthDate = new Date(`${calendarMonth}-01T12:00:00.000Z`);
    const monthLabel = new Intl.DateTimeFormat(localeMetadata[locale].intlLocale, {
      month: 'long',
      timeZone: 'UTC',
      year: 'numeric',
    }).format(monthDate);
    const weekdayFormatter = new Intl.DateTimeFormat(localeMetadata[locale].intlLocale, {
      weekday: 'short',
      timeZone: 'UTC',
    });
    const weekdayLabels = Array.from({ length: 7 }, (_, index) =>
      weekdayFormatter.format(new Date(Date.UTC(2023, 0, index + 1))),
    );
    const selectedOrders = visibleOrders.filter(
      (order) => order.pickupDateIso === selectedCalendarDate,
    );
    const calendarCells = getCalendarCells(calendarMonth);

    function changeCalendarMonth(offset: number) {
      const currentDate = new Date(`${calendarMonth}-01T00:00:00.000Z`);
      currentDate.setUTCMonth(currentDate.getUTCMonth() + offset);
      const nextMonth = `${currentDate.getUTCFullYear()}-${String(
        currentDate.getUTCMonth() + 1,
      ).padStart(2, '0')}`;
      setCalendarMonth(nextMonth);
      setSelectedCalendarDate(`${nextMonth}-01`);
    }

    return (
      <section className={styles.calendarSection} aria-labelledby="demo-order-calendar-heading">
        <div className={styles.sectionHeading}>
          <h2 className={styles.calendarTitle} id="demo-order-calendar-heading">
            {t('demo.orderCalendar')}
          </h2>
          <div className={styles.calendarMonthControls}>
            <button
              aria-label={t('demo.previousMonth')}
              className={styles.iconButton}
              onClick={() => changeCalendarMonth(-1)}
              type="button"
            >
              ‹
            </button>
            <strong aria-live="polite">{monthLabel}</strong>
            <button
              aria-label={t('demo.nextMonth')}
              className={styles.iconButton}
              onClick={() => changeCalendarMonth(1)}
              type="button"
            >
              ›
            </button>
          </div>
        </div>
        <div className={styles.calendarContent}>
          <div className={styles.calendarMonthView}>
            <div className={styles.calendarWeekdays} aria-hidden="true">
              {weekdayLabels.map((label, index) => (
                <span key={`${index}-${label}`}>{label}</span>
              ))}
            </div>
            <div className={styles.calendarGrid} role="group" aria-label={monthLabel}>
              {calendarCells.map((cell, index) =>
                cell ? (
                  <button
                    aria-label={`${formatLocaleDateOnly(cell.date, locale)}: ${t(
                      'demo.ordersCount',
                      {
                        count: orderCounts.get(cell.date) ?? 0,
                      },
                    )}`}
                    aria-pressed={selectedCalendarDate === cell.date}
                    className={styles.calendarDay}
                    key={cell.date}
                    onClick={() => setSelectedCalendarDate(cell.date)}
                    type="button"
                  >
                    <span>{cell.day}</span>
                    {(orderCounts.get(cell.date) ?? 0) > 0 ? (
                      <span className={styles.calendarCount}>{orderCounts.get(cell.date)}</span>
                    ) : null}
                  </button>
                ) : (
                  <span
                    aria-hidden="true"
                    className={styles.calendarBlank}
                    key={`blank-${index}`}
                  />
                ),
              )}
            </div>
          </div>
          <aside className={styles.calendarDetails} aria-labelledby="demo-selected-calendar-date">
            <div className={styles.calendarDaySummary}>
              <svg
                aria-hidden="true"
                className={styles.calendarIllustration}
                fill="none"
                viewBox="0 0 48 48"
              >
                <rect
                  x="6"
                  y="9"
                  width="36"
                  height="33"
                  rx="6"
                  fill="var(--color-control-selected-background)"
                  stroke="var(--color-border)"
                  strokeWidth="1.5"
                />
                <path d="M6 15a6 6 0 0 1 6-6h24a6 6 0 0 1 6 6v5H6z" fill="var(--color-primary)" />
                <path
                  d="M16 6v8M32 6v8"
                  stroke="var(--color-primary-strong)"
                  strokeLinecap="round"
                  strokeWidth="2"
                />
                <circle cx="16" cy="27" r="2" fill="var(--color-secondary)" />
                <circle cx="24" cy="27" r="2" fill="var(--color-accent)" />
                <circle cx="32" cy="27" r="2" fill="var(--color-tertiary)" />
                <path
                  d="M15 35h18"
                  stroke="var(--color-primary)"
                  strokeLinecap="round"
                  strokeWidth="2"
                />
              </svg>
              <div>
                <h3 id="demo-selected-calendar-date">
                  {formatLocaleDateOnly(selectedCalendarDate, locale)}
                </h3>
                <p>{t('demo.ordersCount', { count: selectedOrders.length })}</p>
              </div>
            </div>
            {selectedOrders.length > 0 ? (
              <div className={styles.calendarOrderList}>
                {selectedOrders.map((order) => (
                  <article className={styles.calendarOrderCard} key={order.id}>
                    <div className={styles.calendarOrderHeading}>
                      <strong>{order.number}</strong>
                      <strong>{formatMoney(order.totalPaise)}</strong>
                    </div>
                    <span>{order.customer}</span>
                    <Status
                      label={t(`orderStatus.${order.status}`)}
                      tone={
                        order.status === 'ready' || order.status === 'collected'
                          ? 'success'
                          : 'warning'
                      }
                    />
                  </article>
                ))}
              </div>
            ) : (
              <p className={styles.calendarEmptyState}>{t('demo.noOrdersOnDate')}</p>
            )}
          </aside>
        </div>
      </section>
    );
  };

  const feedbackCards = (items: DemoFeedback[], showReviewAction: boolean) => (
    <div className={styles.feedbackList}>
      {items.length > 0 ? (
        items.map((item) => (
          <article className={styles.feedbackCard} key={item.id}>
            <div className={styles.feedbackCardHeader}>
              <div className={styles.feedbackIdentity}>
                <span className={styles.feedbackAvatar} aria-hidden="true">
                  {getInitials(item.customer)}
                </span>
                <div>
                  <h3>{item.customer}</h3>
                  <span className={styles.feedbackProduct}>
                    {item.productId
                      ? productById(item.productId).names[locale]
                      : t('demo.storeFeedback')}
                  </span>
                </div>
              </div>
              <div className={styles.feedbackCardMeta}>
                <div className={styles.feedbackScore}>
                  <RatingStars
                    rating={item.rating}
                    label={t('demo.ratingChoice', { rating: item.rating })}
                  />
                  <strong>{item.rating}/5</strong>
                </div>
                {showReviewAction ? (
                  <Status
                    label={
                      item.reviewed ? t('demo.feedbackStatusReviewed') : t('demo.feedbackStatusNew')
                    }
                    tone={item.reviewed ? 'success' : 'neutral'}
                  />
                ) : null}
              </div>
            </div>
            <blockquote className={styles.feedbackQuote}>
              <span aria-hidden="true">“</span>
              <p>{item.comment[locale] ?? item.comment[item.locale] ?? ''}</p>
            </blockquote>
            {showReviewAction ? (
              <div className={styles.feedbackCardFooter}>
                <button
                  className={styles.smallButton}
                  onClick={() => {
                    setFeedback((current) =>
                      current.map((entry) =>
                        entry.id === item.id ? { ...entry, reviewed: !entry.reviewed } : entry,
                      ),
                    );
                    setNotice(t('demo.previewNotice'));
                  }}
                  type="button"
                >
                  {item.reviewed ? t('demo.markUnreviewed') : t('demo.markReviewed')}
                </button>
              </div>
            ) : null}
          </article>
        ))
      ) : (
        <p className="ds-muted">{t('demo.noFeedback')}</p>
      )}
    </div>
  );

  const renderStorefront = () => (
    <div className={styles.screenStack}>
      <section className={styles.customerHero}>
        <div className={styles.customerHeroImage}>
          <div className={styles.heroPhotoMain}>
            <Image
              src="/images/storefront/muri-serving.webp"
              alt=""
              fill
              sizes="(max-width: 48rem) 66vw, 24rem"
            />
          </div>
          <div className={styles.heroPhotoDetail}>
            <Image
              src="/images/storefront/puffed-rice-detail.webp"
              alt=""
              fill
              sizes="(max-width: 48rem) 32vw, 12rem"
            />
          </div>
          <div className={styles.heroPhotoSnack}>
            <Image
              src="/images/storefront/jhal-muri-serving.webp"
              alt=""
              fill
              sizes="(max-width: 48rem) 32vw, 12rem"
            />
          </div>
          <span className={styles.photoLabel}>{t('app.imageUseNote')}</span>
        </div>
        <div className={styles.customerHeroCopy}>
          <p className="ds-eyebrow">{shopName}</p>
          <h2>{t('dashboard.overviewBannerTitle')}</h2>
          <p>{t('dashboard.overviewBannerDescription')}</p>
          <button className={styles.primaryButton} onClick={() => setView('cart')} type="button">
            {t('orderRequest.title')} · {Object.values(cart).reduce((sum, count) => sum + count, 0)}
          </button>
        </div>
      </section>
      <section className={styles.section}>
        <div className={styles.sectionHeading}>
          <div>
            <p className="ds-eyebrow">{t('catalog.allCategories')}</p>
            <h2>{t('catalog.title')}</h2>
          </div>
        </div>
        <div className={styles.productGrid}>
          {demoProducts.map((product) => (
            <ProductCard
              key={product.id}
              name={product.names[locale]}
              description={product.category}
              priceLabel={`${product.unit} · ${formatMoney(product.pricePaise)}`}
              image={{ src: product.imageSrc, alt: t('app.imageUseNote') }}
              imagePlaceholderAlt={t('app.imageUseNote')}
              imagePlaceholderCaption={t('app.imageUseNote')}
              status={
                <div className={styles.productAction}>
                  <span>{t('app.imageUseNote')}</span>
                  <button
                    className={styles.smallButton}
                    onClick={() => addToCart(product.id)}
                    type="button"
                  >
                    {t('orderRequest.addToOrder')}
                  </button>
                </div>
              }
            />
          ))}
        </div>
      </section>
      <section className={styles.section}>
        <div className={styles.sectionHeading}>
          <div>
            <p className="ds-eyebrow">{t('demo.averageRating')}</p>
            <h2>{t('demo.customerFeedback')}</h2>
          </div>
          <div className={styles.ratingSummary}>
            <strong>
              {averageRating.toLocaleString(locale, { maximumFractionDigits: 1 })} / 5
            </strong>
            <RatingStars
              rating={Math.round(averageRating)}
              label={t('demo.ratingChoice', { rating: averageRating.toFixed(1) })}
            />
            <span>{t('demo.reviewCount', { count: feedback.length })}</span>
          </div>
        </div>
        {feedbackCards(feedback, false)}
        <form
          className={styles.feedbackForm}
          onSubmit={(event) => {
            event.preventDefault();
            if (selectedRating === null || feedbackComment.trim().length === 0) return;
            const comment: DemoFeedback['comment'] = { [locale]: feedbackComment.trim() };
            const newFeedback: DemoFeedback = {
              id: `demo-feedback-local-${demoFeedbackSequence}`,
              customer: feedbackName.trim() || t('demo.feedbackGuest'),
              productId: feedbackProductId || null,
              rating: selectedRating,
              comment,
              locale,
              reviewed: false,
            };
            setFeedback((current) => [newFeedback, ...current]);
            setDemoFeedbackSequence((current) => current + 1);
            setSelectedRating(null);
            setFeedbackName('');
            setFeedbackComment('');
            setFeedbackProductId('');
            setNotice(t('demo.feedbackSubmitted'));
          }}
        >
          <h3>{t('demo.writeFeedback')}</h3>
          <div className={styles.feedbackFieldGrid}>
            <label className={styles.feedbackField} htmlFor="demo-feedback-about">
              <span>{t('demo.feedbackAbout')}</span>
              <select
                className={styles.searchInput}
                id="demo-feedback-about"
                onChange={(event) => setFeedbackProductId(event.currentTarget.value)}
                value={feedbackProductId}
              >
                <option value="">{t('demo.storeFeedback')}</option>
                {demoProducts.map((product) => (
                  <option key={product.id} value={product.id}>
                    {product.names[locale]}
                  </option>
                ))}
              </select>
            </label>
            <label className={styles.feedbackField} htmlFor="demo-feedback-name">
              <span>{t('demo.feedbackName')}</span>
              <input
                className={styles.searchInput}
                id="demo-feedback-name"
                onChange={(event) => setFeedbackName(event.currentTarget.value)}
                value={feedbackName}
              />
            </label>
          </div>
          <fieldset className={styles.ratingField}>
            <legend>{t('demo.ratingPrompt')}</legend>
            <div className={styles.ratingOptions}>
              {([1, 2, 3, 4, 5] as const).map((value) => (
                <label className={styles.ratingOption} key={value}>
                  <input
                    aria-label={t('demo.ratingChoice', { rating: value })}
                    checked={selectedRating === value}
                    name="demo-rating"
                    onChange={() => setSelectedRating(value)}
                    required
                    type="radio"
                    value={value}
                  />
                  <span aria-hidden="true">
                    {selectedRating !== null && value <= selectedRating ? '★' : '☆'}
                  </span>
                </label>
              ))}
            </div>
          </fieldset>
          <label className={styles.feedbackField} htmlFor="demo-feedback-comment">
            <span>{t('demo.feedbackComment')}</span>
            <textarea
              className={styles.feedbackTextarea}
              id="demo-feedback-comment"
              onChange={(event) => setFeedbackComment(event.currentTarget.value)}
              placeholder={t('demo.feedbackCommentPlaceholder')}
              required
              rows={3}
              value={feedbackComment}
            />
          </label>
          <button className={styles.primaryButton} type="submit">
            {t('demo.submitFeedback')}
          </button>
        </form>
      </section>
    </div>
  );

  const renderCart = () => (
    <section className={styles.section}>
      <div className={styles.sectionHeading}>
        <div>
          <p className="ds-eyebrow">{t('app.customerOrdering')}</p>
          <h2>{t('orderRequest.title')}</h2>
        </div>
        <button
          className={styles.secondaryButton}
          onClick={() => setView('storefront')}
          type="button"
        >
          {t('catalog.title')}
        </button>
      </div>
      {Object.values(cart).every((count) => count === 0) ? (
        <div className={styles.emptyState}>
          <h3>{t('orderRequest.empty')}</h3>
          <p>{t('orderRequest.emptyHelp')}</p>
        </div>
      ) : (
        <>
          <ul className={styles.cartList}>
            {demoProducts
              .filter((product) => (cart[product.id] ?? 0) > 0)
              .map((product) => (
                <li className={styles.cartItem} key={product.id}>
                  <div>
                    <strong>{product.names[locale]}</strong>
                    <span>
                      {formatMoney(product.pricePaise)} · {product.unit}
                    </span>
                  </div>
                  <div className={styles.quantityControl}>
                    <button
                      aria-label={t('accessibility.decreaseQuantity')}
                      className={styles.iconButton}
                      onClick={() =>
                        setCart((current) => ({
                          ...current,
                          [product.id]: Math.max(0, (current[product.id] ?? 0) - 1),
                        }))
                      }
                      type="button"
                    >
                      −
                    </button>
                    <span>{cart[product.id]}</span>
                    <button
                      aria-label={t('accessibility.increaseQuantity')}
                      className={styles.iconButton}
                      onClick={() => addToCart(product.id)}
                      type="button"
                    >
                      +
                    </button>
                  </div>
                </li>
              ))}
          </ul>
          <div className={styles.cartTotal}>
            <strong>{t('orderRequest.estimatedTotal')}</strong>
            <strong>{formatMoney(cartTotalPaise)}</strong>
          </div>
          <button className={styles.primaryButton} onClick={placeDemoOrder} type="button">
            {t('orderRequest.submit')}
          </button>
        </>
      )}
    </section>
  );

  const renderOverview = () => {
    const pending = ordersInRange.filter((order) => order.status === 'requested').length;
    const active = ordersInRange.filter((order) =>
      ['accepted', 'preparing'].includes(order.status),
    ).length;
    const ready = ordersInRange.filter((order) => order.status === 'ready').length;
    const lowStock = stock.filter((item) => {
      const product = productById(item.productId);
      return item.grams <= product.lowStockGrams;
    }).length;
    return (
      <div className={styles.screenStack}>
        <section className={styles.overviewBanner}>
          <div className={styles.overviewBannerCopy}>
            <p className="ds-eyebrow">{shopName}</p>
            <h2>{t('app.storefrontHeadline')}</h2>
            <p>{t('app.storefrontDescription')}</p>
          </div>
          <div className={styles.overviewBannerImage}>
            <Image
              alt={productById('masala').names[locale]}
              fill
              priority
              sizes="(max-width: 48rem) 100vw, 36vw"
              src="/images/storefront/jhal-muri-serving.webp"
            />
            <Image
              alt={productById('mudi').names[locale]}
              className={styles.overviewBannerDetail}
              fill
              sizes="(max-width: 48rem) 35vw, 12vw"
              src="/images/storefront/puffed-rice-detail.webp"
            />
          </div>
        </section>
        {renderStatsRangeControls()}
        <MetricStrip label={t('demo.metricsSummary')}>
          <Metric label={t('demo.paidSales')} value={formatMoney(salesTotalPaise)} />
          <Metric label={t('dashboard.requestedOrders')} value={String(pending)} />
          <Metric label={t('dashboard.activeOrders')} value={String(active)} />
          <Metric label={t('dashboard.readyOrders')} value={String(ready)} />
          <Metric label={t('dashboard.lowStockProducts')} value={String(lowStock)} />
          <Metric
            label={t('dashboard.unpaidOrders')}
            value={String(ordersInRange.filter((order) => order.payment !== 'paid').length)}
          />
        </MetricStrip>
        <div className={styles.twoColumn}>
          <section className={styles.section}>
            <div className={styles.sectionHeading}>
              <h2>{t('dashboard.recentOrders')}</h2>
              <button className={styles.textButton} onClick={() => setView('orders')} type="button">
                {t('actions.viewDetails')}
              </button>
            </div>
            {orderRows(orders.slice(0, 3), false)}
          </section>
          <section className={styles.section}>
            <h2>{t('dashboard.inventorySummary')}</h2>
            <ul className={styles.summaryList}>
              {demoProducts.map((product) => (
                <li key={product.id}>
                  <span>{product.names[locale]}</span>
                  <strong>{(getStock(product.id) / 1000).toLocaleString(locale)} kg</strong>
                </li>
              ))}
            </ul>
          </section>
        </div>
        {renderOrderCalendar(orders)}
      </div>
    );
  };

  const renderOrders = () => (
    <section className={styles.section} aria-label={pageDetails.orders.title}>
      {orderRows(orders, true)}
    </section>
  );

  const renderInventory = () => (
    <section className={styles.section} aria-label={pageDetails.inventory.title}>
      <div className={styles.tableWrap}>
        <table className={styles.table}>
          <thead>
            <tr>
              <th scope="col">{t('fields.productName')}</th>
              <th scope="col">{t('inventory.onHand')}</th>
              <th scope="col">{t('inventory.lowStock')}</th>
              <th scope="col">{t('orderManagement.moreActions')}</th>
            </tr>
          </thead>
          <tbody>
            {demoProducts.map((product) => {
              const grams = getStock(product.id);
              return (
                <tr key={product.id}>
                  <td data-label={t('fields.productName')}>
                    <strong>{product.names[locale]}</strong>
                  </td>
                  <td data-label={t('inventory.onHand')}>
                    {(grams / 1000).toLocaleString(locale)} kg
                  </td>
                  <td data-label={t('inventory.lowStock')}>
                    <Status
                      label={
                        grams <= product.lowStockGrams
                          ? t('catalog.status.lowStock')
                          : t('catalog.status.available')
                      }
                      tone={grams <= product.lowStockGrams ? 'warning' : 'success'}
                    />
                  </td>
                  <td data-label={t('orderManagement.moreActions')}>
                    <button
                      className={styles.smallButton}
                      onClick={() => {
                        setStock((current) =>
                          current.map((item) =>
                            item.productId === product.id
                              ? { ...item, grams: item.grams + 5000 }
                              : item,
                          ),
                        );
                        setNotice(t('demo.previewNotice'));
                      }}
                      type="button"
                    >
                      + 5 kg
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );

  const renderCustomers = () => (
    <section className={styles.section} aria-label={pageDetails.customers.title}>
      <label className={styles.searchLabel} htmlFor="demo-customer-search">
        {t('customerProfile.customerSearch')}
      </label>
      <input
        className={styles.searchInput}
        id="demo-customer-search"
        onChange={(event) => setCustomerSearch(event.currentTarget.value)}
        type="search"
        value={customerSearch}
      />
      <div className={styles.customerGrid}>
        {customers.map((customer) => (
          <article className={styles.customerCard} key={customer.name}>
            <span className={styles.avatar} aria-hidden="true">
              {getInitials(customer.name)}
            </span>
            <div>
              <h3>{customer.name}</h3>
              <p>{t('demo.ordersCount', { count: customer.count })}</p>
              <strong>{formatLocaleCurrency(customer.totalPaise, locale)}</strong>
            </div>
          </article>
        ))}
        {customers.length === 0 ? <p className="ds-muted">{t('catalog.noProducts')}</p> : null}
      </div>
    </section>
  );

  const renderFeedback = () => {
    const breakdown = ratingScale.map((rating) => {
      const count = feedback.filter((item) => item.rating === rating).length;
      return {
        rating,
        count,
        percentage: feedback.length === 0 ? 0 : Math.round((count / feedback.length) * 100),
      };
    });

    return (
      <div className={styles.screenStack}>
        <section className={styles.reviewAnalytics} aria-label={t('demo.customerFeedback')}>
          <div className={styles.reviewScore}>
            <p className="ds-eyebrow">{t('demo.averageRating')}</p>
            <div className={styles.reviewScoreValue}>
              <strong>{averageRating.toLocaleString(locale, { maximumFractionDigits: 1 })}</strong>
              <span>/ 5</span>
            </div>
            <RatingStars
              rating={Math.round(averageRating)}
              label={t('demo.ratingChoice', { rating: averageRating.toFixed(1) })}
            />
            <p>{t('demo.reviewCount', { count: feedback.length })}</p>
          </div>
          <div className={styles.reviewBreakdown}>
            <h2>{t('demo.ratingBreakdown')}</h2>
            {breakdown.map(({ rating, count, percentage }) => (
              <div className={styles.reviewBreakdownRow} key={rating}>
                <span>{t('demo.ratingChoice', { rating })}</span>
                <div
                  aria-label={t('demo.ratingChoice', { rating })}
                  aria-valuemax={100}
                  aria-valuemin={0}
                  aria-valuenow={percentage}
                  className={styles.reviewBreakdownTrack}
                  role="progressbar"
                >
                  <span style={{ width: `${percentage}%` }} />
                </div>
                <strong>{count.toLocaleString(locale)}</strong>
              </div>
            ))}
          </div>
        </section>
        <section className={styles.section}>
          <div className={styles.sectionHeading}>
            <div>
              <p className="ds-eyebrow">{t('demo.feedback')}</p>
              <h2>{t('demo.recentFeedback')}</h2>
            </div>
            <span className={styles.reviewCountBadge}>
              {t('demo.reviewCount', { count: feedback.length })}
            </span>
          </div>
          {feedbackCards(feedback, true)}
        </section>
      </div>
    );
  };

  const renderStatsRangeControls = () => {
    const options = [
      { value: 'today', label: t('demo.rangeToday') },
      { value: 'yesterday', label: t('demo.rangeYesterday') },
      { value: '3d', label: t('demo.range3Days') },
      { value: '7d', label: t('demo.range7Days') },
      { value: '14d', label: t('demo.range14Days') },
      { value: '30d', label: t('demo.range30Days') },
      { value: '90d', label: t('demo.range90Days') },
      { value: '1y', label: t('demo.range1Year') },
      { value: '2y', label: t('demo.range2Years') },
      { value: 'custom', label: t('demo.rangeCustom') },
    ] satisfies readonly SelectOption<DemoStatsRange>[];

    return (
      <div className={styles.rangeControls} data-custom-range={statsRange === 'custom'}>
        <OptionSelect
          id="stats-range"
          label={t('demo.statsRange')}
          onChange={updateStatsRange}
          options={options}
          value={statsRange}
        />
        {statsRange === 'custom' ? (
          <div className={styles.rangeDateFields}>
            <label className={styles.rangeField}>
              <span>{t('demo.dateFrom')}</span>
              <input
                max={todayDateIso}
                onChange={(event) => updateCustomStart(event.currentTarget.value)}
                type="date"
                value={customStart}
              />
            </label>
            <label className={styles.rangeField}>
              <span>{t('demo.dateTo')}</span>
              <input
                max={todayDateIso}
                onChange={(event) => updateCustomEnd(event.currentTarget.value)}
                type="date"
                value={customEnd}
              />
            </label>
          </div>
        ) : null}
        {validDateRange ? (
          <span className={styles.periodLabel}>
            {formatLocaleDateOnly(dateRange.startDate, locale)} –{' '}
            {formatLocaleDateOnly(dateRange.endDate, locale)}
          </span>
        ) : null}
        {!validDateRange || rangePreferenceError ? (
          <p className={styles.rangeError} role="alert">
            {!validDateRange ? t('demo.rangeError') : t('demo.preferenceSaveFailed')}
          </p>
        ) : null}
      </div>
    );
  };

  const renderPayments = () => {
    const paymentMethods: { id: DemoPaymentMethod; label: string; icon: BrandIconName }[] = [
      { id: 'phonepe_upi', label: 'PhonePe UPI', icon: 'phonePe' },
      { id: 'google_pay', label: 'Google Pay', icon: 'googlePay' },
      { id: 'paytm', label: 'Paytm', icon: 'paytm' },
      { id: 'visa', label: 'Visa', icon: 'visa' },
      { id: 'mastercard', label: 'Mastercard', icon: 'mastercard' },
    ];

    return (
      <section className={styles.section} aria-label={pageDetails.payments.title}>
        <div className={styles.paymentSnapshotHeading}>
          <h3>{t('demo.paymentSnapshot')}</h3>
          <span className={styles.localLiveBadge}>
            <span aria-hidden="true" />
            {t('demo.previewLabel')}
          </span>
        </div>
        <p className="ds-muted">{t('demo.paymentSnapshotHint')}</p>
        <MetricStrip label={t('demo.metricsSummary')}>
          <Metric label={t('demo.paidSales')} value={formatMoney(salesTotalPaise)} />
          <Metric
            label={t('demo.paidOrderCount')}
            value={ordersInRange
              .filter((order) => order.payment === 'paid')
              .length.toLocaleString(locale)}
          />
          <Metric
            label={t('demo.openPaymentCount')}
            value={ordersInRange
              .filter((order) => order.payment !== 'paid')
              .length.toLocaleString(locale)}
          />
          <Metric
            label={t('demo.totalOrders')}
            value={ordersInRange.length.toLocaleString(locale)}
          />
        </MetricStrip>
        <div className={styles.paymentMethodsPanel}>
          <div className={styles.paymentMethodsHeading}>
            <h3 id="payment-methods-heading">{t('demo.paymentMethods')}</h3>
            <p>{t('demo.paymentMethodHint')}</p>
          </div>
          <div
            aria-labelledby="payment-methods-heading"
            className={styles.paymentMethodGrid}
            role="group"
          >
            {paymentMethods.map((method) => (
              <button
                aria-pressed={selectedPaymentMethod === method.id}
                className={
                  selectedPaymentMethod === method.id
                    ? `${styles.paymentMethod} ${styles.paymentMethodSelected}`
                    : styles.paymentMethod
                }
                key={method.id}
                onClick={() => setSelectedPaymentMethod(method.id)}
                type="button"
              >
                <span className={styles.paymentMethodIcon}>
                  <BrandIcon name={method.icon} size={26} />
                </span>
                <span className={styles.paymentMethodLabel}>{method.label}</span>
                <span aria-hidden="true" className={styles.paymentMethodCheck} />
              </button>
            ))}
          </div>
        </div>
        <div className={styles.paymentList}>
          {ordersInRange.map((order) => {
            const recordedMethod = paymentMethods.find(
              (method) => method.id === order.paymentMethod,
            );
            return (
              <article className={styles.paymentRow} key={order.id}>
                <div>
                  <strong>{order.number}</strong>
                  <span>{order.customer}</span>
                </div>
                <strong className={styles.paymentAmount}>{formatMoney(order.totalPaise)}</strong>
                <div className={styles.paymentStatusGroup}>
                  <Status
                    label={
                      order.payment === 'paid'
                        ? t('payments.state.paid')
                        : order.payment === 'partial'
                          ? t('payments.state.partially_paid')
                          : t('payments.state.unpaid')
                    }
                    tone={order.payment === 'paid' ? 'success' : 'warning'}
                  />
                  {recordedMethod ? (
                    <span className={styles.paymentMethodDetail}>{recordedMethod.label}</span>
                  ) : null}
                </div>
                {order.payment !== 'paid' ? (
                  <button
                    className={styles.smallButton}
                    disabled={!selectedPaymentMethod}
                    onClick={() => {
                      if (!selectedPaymentMethod) return;
                      updateOrder(order.id, (current) => ({
                        ...current,
                        payment: 'paid',
                        paymentMethod: selectedPaymentMethod,
                      }));
                    }}
                    type="button"
                  >
                    {t('fulfilment.recordPayment')}
                  </button>
                ) : null}
              </article>
            );
          })}
          {ordersInRange.length === 0 ? (
            <p className="ds-muted">{t('demo.noOrdersInRange')}</p>
          ) : null}
        </div>
      </section>
    );
  };

  const renderReports = () => {
    const periodLabel = validDateRange
      ? `${formatLocaleDateOnly(dateRange.startDate, locale)} – ${formatLocaleDateOnly(dateRange.endDate, locale)}`
      : t('demo.rangeError');

    return (
      <div className={styles.screenStack}>
        {renderStatsRangeControls()}
        <div className={styles.twoColumn}>
          <section className={styles.section}>
            <div className={styles.sectionHeading}>
              <div>
                <p className="ds-eyebrow">{t('finances.title')}</p>
                <h2>{t('finances.reportsTitle')}</h2>
              </div>
              <span className={styles.periodLabel}>{periodLabel}</span>
            </div>
            <MetricStrip label={t('demo.metricsSummary')}>
              <Metric label={t('demo.paidSales')} value={formatMoney(salesTotalPaise)} />
              <Metric
                label={t('demo.totalOrders')}
                value={ordersInRange.length.toLocaleString(locale)}
              />
            </MetricStrip>
            <div
              className={styles.chart}
              role="img"
              aria-label={`${t('finances.reportsTitle')}: ${formatMoney(salesTotalPaise)}`}
            >
              {chartData.map((day) => (
                <div className={styles.chartColumn} key={day.date}>
                  <strong>{formatMoney(day.totalPaise)}</strong>
                  <span
                    className={styles.chartBar}
                    style={{ height: `${Math.max(14, (day.totalPaise / chartPeak) * 100)}%` }}
                  />
                  <span>{day.label}</span>
                </div>
              ))}
            </div>
            {chartData.length === 0 ? (
              <p className="ds-muted">
                {ordersInRange.length > 0 ? t('demo.noSalesInRange') : t('demo.noOrdersInRange')}
              </p>
            ) : null}
          </section>
          <section className={styles.section}>
            <h2>{t('finances.title')}</h2>
            <ul className={styles.summaryList}>
              <li>
                <span>{t('dashboard.requestedOrders')}</span>
                <strong>{orders.filter((order) => order.status === 'requested').length}</strong>
              </li>
              <li>
                <span>{t('dashboard.readyOrders')}</span>
                <strong>{orders.filter((order) => order.status === 'ready').length}</strong>
              </li>
              <li>
                <span>{t('customerProfile.due')}</span>
                <strong>
                  {formatMoney(
                    orders
                      .filter((order) => order.payment !== 'paid')
                      .reduce((sum, order) => sum + order.totalPaise, 0),
                  )}
                </strong>
              </li>
            </ul>
          </section>
        </div>
      </div>
    );
  };

  const renderStaff = () => (
    <section className={styles.section} aria-label={pageDetails.staff.title}>
      <div className={styles.staffList}>
        {staff.map((member) => (
          <article className={styles.staffRow} key={member.id}>
            <span className={styles.avatar} aria-hidden="true">
              {member.name
                .split(' ')
                .slice(0, 2)
                .map((part) => part[0])
                .join('')}
            </span>
            <div>
              <strong>{member.name}</strong>
              <span>{member.role}</span>
            </div>
            <Status
              label={member.active ? t('demo.staffActive') : t('demo.staffInactive')}
              tone={member.active ? 'success' : 'neutral'}
            />
            <button
              className={styles.smallButton}
              onClick={() => {
                setStaff((current) =>
                  current.map((item) =>
                    item.id === member.id ? { ...item, active: !item.active } : item,
                  ),
                );
                setNotice(t('demo.previewNotice'));
              }}
              type="button"
            >
              {member.active ? t('demo.deactivateStaff') : t('demo.activateStaff')}
            </button>
          </article>
        ))}
      </div>
    </section>
  );

  const renderSettings = () => (
    <div className={styles.settingsPage}>
      <section className={`${styles.section} ${styles.settingsPreferencesPanel}`}>
        <div className={styles.sectionHeading}>
          <div>
            <p className="ds-eyebrow">{t('navigation.settings')}</p>
            <h2>{t('demo.settingsPreferences')}</h2>
          </div>
        </div>
        <div className={styles.settingsPreferences}>
          <LanguageSelector />
          <ThemeSelector />
        </div>
      </section>

      <div className={styles.settingsDetailsGrid}>
        <form
          className={`${styles.section} ${styles.settingsForm}`}
          onSubmit={(event) => {
            event.preventDefault();
            const savedName = shopName.trim();
            try {
              window.localStorage.setItem(demoShopNameStorageKey, savedName);
              setShopName(savedName);
              setNotice(t('demo.storeNameSaved'));
            } catch {
              setNotice(t('demo.preferenceSaveFailed'));
            }
          }}
        >
          <div className={styles.sectionHeading}>
            <div>
              <p className="ds-eyebrow">{t('demo.storeProfile')}</p>
              <h2>{t('demo.storeProfile')}</h2>
            </div>
            <DemoNavIcon view="storefront" />
          </div>
          <p className={styles.settingsDescription}>{t('demo.storeProfileDescription')}</p>
          <label className={styles.searchLabel} htmlFor="demo-shop-name">
            {t('demo.storeName')}
          </label>
          <input
            className={styles.searchInput}
            id="demo-shop-name"
            maxLength={80}
            onChange={(event) => setShopName(event.currentTarget.value)}
            required
            value={shopName}
          />
          <button className={styles.primaryButton} type="submit">
            {t('actions.save')}
          </button>
        </form>
      </div>
    </div>
  );

  const renderMyOrders = () => (
    <div className={styles.screenStack}>
      {renderStatsRangeControls()}
      <MetricStrip label={t('demo.metricsSummary')}>
        <Metric
          label={t('demo.totalOrders')}
          value={customerOrdersInRange.length.toLocaleString(locale)}
        />
        <Metric label={t('demo.totalSpent')} value={formatMoney(customerTotalSpent)} />
      </MetricStrip>
      {renderOrderCalendar(customerOrders)}
      <section className={styles.section}>
        <div className={styles.sectionHeading}>
          <div>
            <p className="ds-eyebrow">{t('app.customerOrdering')}</p>
            <h2>{t('customerProfile.orderHistory')}</h2>
          </div>
        </div>
        {customerOrdersInRange.length > 0 ? (
          orderRows(customerOrdersInRange, false)
        ) : (
          <div className={styles.emptyState}>
            <p>{t('demo.noOrdersInRange')}</p>
          </div>
        )}
      </section>
    </div>
  );

  const content = {
    storefront: renderStorefront,
    cart: renderCart,
    'my-orders': renderMyOrders,
    overview: renderOverview,
    orders: renderOrders,
    inventory: renderInventory,
    customers: renderCustomers,
    feedback: renderFeedback,
    payments: renderPayments,
    reports: renderReports,
    staff: renderStaff,
    settings: renderSettings,
  }[view]();

  const footerSocials: { label: string; icon: BrandIconName }[] = [
    { label: 'Instagram', icon: 'instagram' },
    { label: 'Facebook', icon: 'facebook' },
    { label: 'YouTube', icon: 'youtube' },
    { label: 'X', icon: 'x' },
    { label: 'Google', icon: 'google' },
  ];

  return (
    <main
      className={
        isSidebarCollapsed
          ? `${styles.workspace} ${styles.workspaceSidebarCollapsed}`
          : styles.workspace
      }
    >
      <div aria-hidden="true" className={styles.topScrollProgressTrack}>
        <span className={styles.topScrollProgressFill} ref={topScrollProgressRef} />
      </div>
      <div className={styles.utilityBar}>
        <div className={styles.utilityHeading}>
          <span className={styles.utilityHeadingIcon} aria-hidden="true">
            <DemoNavIcon view={view} />
          </span>
          <div className={styles.utilityHeadingCopy}>
            <span className={styles.headerContext}>{activeArea}</span>
            <h1 className={styles.utilityHeadingTitle}>{activePage.title}</h1>
            <p className={styles.utilityHeadingDescription}>{activePage.description}</p>
          </div>
        </div>
        <div className={styles.utilityControls}>
          <BusinessClock locale={locale} timeZone={clockTimeZone} />
          <OptionSelect
            id="business-time-zone"
            label={t('demo.businessTimeZone')}
            onChange={setClockTimeZone}
            options={businessTimeZoneOptions}
            value={clockTimeZone}
            variant="inline"
          />
          <ThemeSelector compact />
          <NotificationBell
            isAuthenticated={authStatus === 'authenticated'}
            onSignInRequired={() => router.push('/auth')}
          />
          {authStatus === 'authenticated' ? (
            <div className={styles.headerAccountGroup}>
              <span className={styles.headerUserName} title={accountName}>
                <UserCircleIcon aria-hidden="true" className={styles.headerActionIcon} />
                <span>{accountName}</span>
              </span>
              <button
                aria-label={`${t('auth.signOut')} ${accountName}`}
                className={`${styles.headerAccountAction} ${styles.headerSignOutAction}`}
                disabled={isSigningOut}
                onClick={() => void signOutFromDemo()}
                type="button"
              >
                {t('auth.signOut')}
              </button>
            </div>
          ) : (
            <Link
              className={`${styles.headerAccountAction} ${styles.headerSignInAction}`}
              href="/auth"
            >
              <UserCircleIcon aria-hidden="true" className={styles.headerActionIcon} />
              {t('auth.signIn')}
            </Link>
          )}
          {accountError ? (
            <span className={styles.headerAccountError} role="alert">
              {accountError}
            </span>
          ) : null}
        </div>
      </div>
      <div className={styles.appShell}>
        <aside
          className={
            isSidebarCollapsed ? `${styles.sidebar} ${styles.sidebarCollapsed}` : styles.sidebar
          }
        >
          <div className={styles.brand}>
            <span className={styles.brandMark} aria-hidden="true">
              SL
            </span>
            <div>
              <strong>Sri Lakshmi</strong>
              <span>Mudi Mill</span>
            </div>
          </div>
          <button
            aria-controls="workspace-navigation"
            aria-expanded={!isSidebarCollapsed}
            aria-label={t('accessibility.navigation')}
            className={styles.sidebarToggle}
            onClick={() => setIsSidebarCollapsed((collapsed) => !collapsed)}
            title={t('accessibility.navigation')}
            type="button"
          >
            {isSidebarCollapsed ? (
              <ChevronDoubleRightIcon aria-hidden="true" className={styles.sidebarToggleIcon} />
            ) : (
              <ChevronDoubleLeftIcon aria-hidden="true" className={styles.sidebarToggleIcon} />
            )}
          </button>
          <div className={styles.navigationViewport}>
            <nav
              className={styles.navigation}
              id="workspace-navigation"
              aria-label={t('accessibility.navigation')}
              ref={navigationRef}
            >
              {navGroups.map((group) => (
                <div className={styles.navGroup} key={group.label}>
                  <p className={styles.navGroupLabel}>{group.label}</p>
                  {group.items.map((item) => (
                    <button
                      aria-current={view === item.view ? 'page' : undefined}
                      aria-label={item.view === 'cart' ? `${item.label}, ${cartCount}` : item.label}
                      className={view === item.view ? styles.navActive : styles.navItem}
                      key={item.view}
                      onClick={() => {
                        setView(item.view);
                        setNotice('');
                        if (window.innerWidth <= 768) setIsSidebarCollapsed(true);
                      }}
                      type="button"
                    >
                      <DemoNavIcon view={item.view} />
                      <span className={styles.navLabel}>{item.label}</span>
                      {item.view === 'cart' ? (
                        <span className={styles.navCount}>{cartCount}</span>
                      ) : null}
                    </button>
                  ))}
                </div>
              ))}
            </nav>
            {navigationScroll.scrollHeight > navigationScroll.clientHeight ? (
              <button
                aria-controls="workspace-navigation"
                aria-label={t('accessibility.navigation')}
                aria-orientation="vertical"
                aria-valuemax={navigationScroll.scrollHeight - navigationScroll.clientHeight}
                aria-valuemin={0}
                aria-valuenow={Math.round(navigationScroll.scrollTop)}
                className={styles.navigationScrollbar}
                onKeyDown={(event) => {
                  const navigation = navigationRef.current;
                  if (!navigation) return;
                  if (event.key === 'ArrowDown') navigation.scrollTop += 32;
                  else if (event.key === 'ArrowUp') navigation.scrollTop -= 32;
                  else if (event.key === 'PageDown')
                    navigation.scrollTop += navigation.clientHeight;
                  else if (event.key === 'PageUp') navigation.scrollTop -= navigation.clientHeight;
                  else if (event.key === 'Home') navigation.scrollTop = 0;
                  else if (event.key === 'End') navigation.scrollTop = navigation.scrollHeight;
                  else return;
                  event.preventDefault();
                }}
                onPointerDown={(event) => {
                  const navigation = navigationRef.current;
                  if (!navigation) return;
                  const track = event.currentTarget.getBoundingClientRect();
                  const thumbHeight = getScrollThumbSize(
                    track.height,
                    navigation.clientHeight,
                    navigation.scrollHeight,
                  );
                  const thumbTop =
                    navigation.scrollHeight <= navigation.clientHeight
                      ? 0
                      : (navigationScroll.scrollTop /
                          (navigation.scrollHeight - navigation.clientHeight)) *
                        (track.height - thumbHeight);
                  const pointerOffset = event.clientY - track.top;
                  const isOnThumb =
                    pointerOffset >= thumbTop && pointerOffset <= thumbTop + thumbHeight;
                  navigationScrollbarDragOffset.current = isOnThumb
                    ? pointerOffset - thumbTop
                    : thumbHeight / 2;
                  event.currentTarget.setPointerCapture(event.pointerId);
                  moveNavigationWithScrollbar(
                    navigation,
                    event.currentTarget,
                    event.clientY,
                    navigationScrollbarDragOffset.current,
                  );
                }}
                onPointerMove={(event) => {
                  const navigation = navigationRef.current;
                  const dragOffset = navigationScrollbarDragOffset.current;
                  if (!navigation || dragOffset === null) return;
                  moveNavigationWithScrollbar(
                    navigation,
                    event.currentTarget,
                    event.clientY,
                    dragOffset,
                  );
                }}
                onPointerUp={() => {
                  navigationScrollbarDragOffset.current = null;
                }}
                onPointerCancel={() => {
                  navigationScrollbarDragOffset.current = null;
                }}
                role="scrollbar"
                type="button"
              >
                <span
                  className={styles.navigationScrollbarThumb}
                  style={{
                    height: `${
                      navigationScroll.scrollHeight <= 0
                        ? 100
                        : Math.min(
                            100,
                            (navigationScroll.clientHeight / navigationScroll.scrollHeight) * 100,
                          )
                    }%`,
                    top: `${
                      navigationScroll.scrollHeight <= navigationScroll.clientHeight
                        ? 0
                        : (navigationScroll.scrollTop /
                            (navigationScroll.scrollHeight - navigationScroll.clientHeight)) *
                          (100 -
                            (navigationScroll.clientHeight / navigationScroll.scrollHeight) * 100)
                    }%`,
                  }}
                />
              </button>
            ) : null}
          </div>
          <button
            aria-current={view === settingsNavItem.view ? 'page' : undefined}
            aria-label={settingsNavItem.label}
            className={`${view === settingsNavItem.view ? styles.navActive : styles.navItem} ${styles.sidebarSettings}`}
            onClick={() => {
              setView(settingsNavItem.view);
              setNotice('');
              if (window.innerWidth <= 768) setIsSidebarCollapsed(true);
            }}
            type="button"
          >
            <DemoNavIcon view={settingsNavItem.view} />
            <span className={styles.navLabel}>{settingsNavItem.label}</span>
          </button>
        </aside>

        <div className={styles.contentShell}>
          <section className={styles.main}>
            <p className={styles.previewNotice}>{t('demo.previewNotice')}</p>
            {notice ? (
              <p className={styles.notice} role="status" aria-live="polite">
                {notice}
              </p>
            ) : null}
            {content}
          </section>
        </div>
      </div>
      <div className={styles.whatsappAction}>
        <p
          aria-live="polite"
          className={styles.whatsappNotice}
          hidden={!whatsappInfoOpen}
          id="demo-whatsapp-info"
          role="status"
        >
          {t('demo.whatsappNotConfigured')}
        </p>
        <button
          aria-controls="demo-whatsapp-info"
          aria-expanded={whatsappInfoOpen}
          aria-label={t('demo.whatsappContact')}
          className={styles.whatsappButton}
          onClick={() => setWhatsappInfoOpen((current) => !current)}
          title={t('demo.whatsappContact')}
          type="button"
        >
          <BrandIcon monochrome name="whatsapp" size={40} />
        </button>
      </div>
      <footer className={styles.footer}>
        <div className={styles.footerGrid}>
          <section className={styles.footerBrand}>
            <span className={styles.footerMark} aria-hidden="true">
              SL
            </span>
            <div>
              <h2>{shopName}</h2>
              <p>{t('app.storefrontDescription')}</p>
            </div>
            <AppDownloadPanel />
          </section>
          <nav className={styles.footerColumn} aria-label={t('demo.footerShop')}>
            <h2>
              <DemoNavIcon view="storefront" />
              {t('demo.footerShop')}
            </h2>
            <button onClick={() => setView('storefront')} type="button">
              {pageDetails.storefront.title}
            </button>
            <button onClick={() => setView('my-orders')} type="button">
              {pageDetails['my-orders'].title}
            </button>
            <button onClick={() => setView('feedback')} type="button">
              {pageDetails.feedback.title}
            </button>
          </nav>
          <nav className={styles.footerColumn} aria-label={t('demo.footerManage')}>
            <h2>
              <DemoNavIcon view="overview" />
              {t('demo.footerManage')}
            </h2>
            <button onClick={() => setView('overview')} type="button">
              {pageDetails.overview.title}
            </button>
            <button onClick={() => setView('orders')} type="button">
              {pageDetails.orders.title}
            </button>
            <button onClick={() => setView('inventory')} type="button">
              {pageDetails.inventory.title}
            </button>
            <button onClick={() => setView('reports')} type="button">
              {pageDetails.reports.title}
            </button>
          </nav>
          <section className={styles.footerColumn}>
            <h2>
              <DemoNavIcon view="customers" />
              {t('demo.footerFollowUs')}
            </h2>
            <div className={styles.footerSocials} role="list" aria-label={t('demo.footerFollowUs')}>
              {footerSocials.map((social) => (
                <span aria-label={social.label} key={social.icon} role="listitem">
                  <BrandIcon name={social.icon} size={20} />
                </span>
              ))}
            </div>
          </section>
        </div>
        <div className={styles.footerBottom}>
          <span>
            © {new Date().getFullYear()} {shopName}
          </span>
          <span>{t('demo.previewNotice')}</span>
        </div>
      </footer>
    </main>
  );
}

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <article className={styles.metric}>
      <span>{label}</span>
      <strong>{value}</strong>
    </article>
  );
}
