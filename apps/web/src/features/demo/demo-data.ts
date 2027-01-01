import type { LocaleCode } from '@maramaralu/i18n';
import { z } from 'zod';

export type DemoProductId = 'mudi' | 'masala' | 'mix';

export interface DemoProduct {
  id: DemoProductId;
  names: Record<LocaleCode, string>;
  category: string;
  unit: string;
  pricePaise: number;
  imageSrc: string;
  stockGrams: number;
  lowStockGrams: number;
}

export type DemoOrderStatus = 'requested' | 'accepted' | 'preparing' | 'ready' | 'collected';
export const DemoPaymentMethodSchema = z.enum([
  'phonepe_upi',
  'google_pay',
  'paytm',
  'visa',
  'mastercard',
]);
export type DemoPaymentMethod = z.infer<typeof DemoPaymentMethodSchema>;

export const DemoOrderSchema = z
  .object({
    id: z.string().min(1).max(80),
    number: z.string().min(1).max(40),
    customer: z.string().min(1).max(120),
    productId: z.enum(['mudi', 'masala', 'mix']),
    quantity: z.number().int().positive(),
    pickupDate: z.string().min(1).max(40),
    pickupDateIso: z.iso.date(),
    pickupWindow: z.string().min(1).max(40),
    totalPaise: z.number().int().nonnegative(),
    status: z.enum(['requested', 'accepted', 'preparing', 'ready', 'collected']),
    payment: z.enum(['paid', 'partial', 'due']),
    paymentMethod: DemoPaymentMethodSchema.optional(),
  })
  .strict();

export type DemoOrder = z.infer<typeof DemoOrderSchema>;

function shiftDateIso(dateIso: string, days: number): string {
  const date = new Date(Date.parse(`${dateIso}T00:00:00.000Z`) + days * 24 * 60 * 60 * 1000);
  return date.toISOString().slice(0, 10);
}

export function getBusinessDateIso(daysAgo = 0): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    day: '2-digit',
    month: '2-digit',
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
  }).formatToParts(new Date());
  const dateParts = new Map(parts.map((part) => [part.type, part.value]));
  const today = [dateParts.get('year'), dateParts.get('month'), dateParts.get('day')].join('-');
  return shiftDateIso(today, -daysAgo);
}

function formatDemoDate(dateIso: string): string {
  return new Intl.DateTimeFormat('en-GB', {
    day: '2-digit',
    month: 'short',
    timeZone: 'UTC',
    year: 'numeric',
  }).format(new Date(`${dateIso}T12:00:00.000Z`));
}

export function parseDemoOrders(value: string): DemoOrder[] | null {
  let input: unknown;
  try {
    input = JSON.parse(value);
  } catch {
    return null;
  }
  const result = z.array(DemoOrderSchema).max(500).safeParse(input);
  return result.success ? result.data : null;
}

export interface DemoStaff {
  id: string;
  name: string;
  role: string;
  active: boolean;
}

export type DemoRating = 1 | 2 | 3 | 4 | 5;

export interface DemoFeedback {
  id: string;
  customer: string;
  productId: string | null;
  rating: DemoRating;
  comment: Partial<Record<LocaleCode, string>>;
  locale: LocaleCode;
  reviewed: boolean;
}

export const demoProducts: DemoProduct[] = [
  {
    id: 'mudi',
    names: {
      te: 'బొరుగులు',
      en: 'Puffed rice',
      hi: 'मुरमुरा',
      or: 'ମୁଢ଼ି',
      bn: 'মুড়ি',
    },
    category: 'Mudi',
    unit: '1 kg',
    pricePaise: 4000,
    imageSrc: '/images/storefront/puffed-rice-detail.webp',
    stockGrams: 45000,
    lowStockGrams: 10000,
  },
  {
    id: 'masala',
    names: {
      te: 'మసాలా మురి',
      en: 'Masala muri',
      hi: 'मसाला मुरमुरा',
      or: 'ମସଲା ମୁଢ଼ି',
      bn: 'মশলা মুড়ি',
    },
    category: 'Mixtures',
    unit: '1 kg',
    pricePaise: 7000,
    imageSrc: '/images/storefront/jhal-muri-serving.webp',
    stockGrams: 8000,
    lowStockGrams: 10000,
  },
  {
    id: 'mix',
    names: {
      te: 'కారం మిశ్రమం',
      en: 'Spiced snack mix',
      hi: 'मसालेदार नमकीन मिक्स',
      or: 'ମସଲା ମିଶ୍ରଣ',
      bn: 'মশলাদার নোনতা মিশ্রণ',
    },
    category: 'Mixtures',
    unit: '500 g',
    pricePaise: 4500,
    imageSrc: '/images/storefront/muri-serving.webp',
    stockGrams: 17500,
    lowStockGrams: 5000,
  },
];

export function createDemoOrders(today = getBusinessDateIso()): DemoOrder[] {
  const yesterday = shiftDateIso(today, -1);
  return [
    {
      id: 'demo-order-2048',
      number: 'MM-2048',
      customer: 'Ananya Rao',
      productId: 'mudi',
      quantity: 2,
      pickupDate: formatDemoDate(today),
      pickupDateIso: today,
      pickupWindow: '10:00–11:00',
      totalPaise: 8000,
      status: 'requested',
      payment: 'due',
    },
    {
      id: 'demo-order-2047',
      number: 'MM-2047',
      customer: 'Ravi Kumar',
      productId: 'masala',
      quantity: 1,
      pickupDate: formatDemoDate(today),
      pickupDateIso: today,
      pickupWindow: '11:00–12:00',
      totalPaise: 7000,
      status: 'preparing',
      payment: 'partial',
    },
    {
      id: 'demo-order-2046',
      number: 'MM-2046',
      customer: 'Sowmya Reddy',
      productId: 'mix',
      quantity: 2,
      pickupDate: formatDemoDate(today),
      pickupDateIso: today,
      pickupWindow: '12:00–13:00',
      totalPaise: 9000,
      status: 'ready',
      payment: 'paid',
    },
    {
      id: 'demo-order-2045',
      number: 'MM-2045',
      customer: 'Kiran Patel',
      productId: 'mudi',
      quantity: 1,
      pickupDate: formatDemoDate(yesterday),
      pickupDateIso: yesterday,
      pickupWindow: '16:00–17:00',
      totalPaise: 4000,
      status: 'collected',
      payment: 'paid',
    },
    {
      id: 'demo-order-2044',
      number: 'MM-2044',
      customer: 'Sowmya Reddy',
      productId: 'mudi',
      quantity: 3,
      pickupDate: '15 Oct 2025',
      pickupDateIso: '2025-10-15',
      pickupWindow: '15:00–16:00',
      totalPaise: 12000,
      status: 'collected',
      payment: 'paid',
    },
    {
      id: 'demo-order-2043',
      number: 'MM-2043',
      customer: 'Demo customer',
      productId: 'mix',
      quantity: 1,
      pickupDate: '14 Feb 2025',
      pickupDateIso: '2025-02-14',
      pickupWindow: '12:00–13:00',
      totalPaise: 4500,
      status: 'collected',
      payment: 'paid',
    },
  ];
}

export const demoStaff: DemoStaff[] = [
  { id: 'demo-staff-1', name: 'Sita Lakshmi', role: 'Order desk', active: true },
  { id: 'demo-staff-2', name: 'Arjun Rao', role: 'Inventory', active: true },
  { id: 'demo-staff-3', name: 'Meena Devi', role: 'Pickup counter', active: false },
];

export const demoFeedback: DemoFeedback[] = [
  {
    id: 'demo-feedback-1',
    customer: 'Ananya Rao',
    productId: 'mudi',
    rating: 5,
    comment: {
      te: 'బొరుగులు తాజాగా, కరకరలాడుతూ ఉన్నాయి. ఆర్డర్ పికప్ కూడా సులభంగా జరిగింది.',
      en: 'The puffed rice was fresh and crisp. Order pickup was easy too.',
      hi: 'मुरमुरा ताज़ा और कुरकुरा था। ऑर्डर लेना भी आसान रहा।',
    },
    locale: 'te',
    reviewed: false,
  },
  {
    id: 'demo-feedback-2',
    customer: 'Ravi Kumar',
    productId: 'masala',
    rating: 4,
    comment: {
      te: 'మసాలా రుచి బాగుంది. కుటుంబానికి పంచుకోవడానికి మంచి పరిమాణం.',
      en: 'Good masala flavour and a nice size to share with family.',
      hi: 'मसाले का स्वाद अच्छा था और परिवार के साथ बाँटने के लिए सही मात्रा थी।',
    },
    locale: 'en',
    reviewed: true,
  },
  {
    id: 'demo-feedback-3',
    customer: 'Sowmya Reddy',
    productId: 'mix',
    rating: 5,
    comment: {
      te: 'సాయంత్రం అల్పాహారానికి చాలా బాగుంది. మళ్లీ ఆర్డర్ చేస్తాను.',
      en: 'Great for an evening snack. I would order it again.',
      hi: 'शाम के नाश्ते के लिए बढ़िया। मैं इसे फिर से ऑर्डर करूँगी।',
    },
    locale: 'hi',
    reviewed: false,
  },
];
