import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { AuthProvider } from '../../auth/auth-provider';
import { NotificationProvider } from '../../auth/notification-provider';
import { LanguageProvider } from '../../i18n/language-provider';
import { ThemeProvider } from '../../theme/theme-provider';
import { DemoWorkspace } from './demo-workspace';
import { parseDemoOrders } from './demo-data';

const { mockRouterPush } = vi.hoisted(() => ({ mockRouterPush: vi.fn() }));

vi.mock('next/navigation', () => ({
  usePathname: () => '/demo',
  useRouter: () => ({ push: mockRouterPush }),
}));

function renderDemoWorkspace() {
  return render(
    <ThemeProvider>
      <AuthProvider>
        <LanguageProvider>
          <NotificationProvider>
            <DemoWorkspace />
          </NotificationProvider>
        </LanguageProvider>
      </AuthProvider>
    </ThemeProvider>,
  );
}

function selectValue(element: HTMLElement) {
  if (!(element instanceof HTMLSelectElement)) {
    throw new Error('Expected a select element.');
  }
  return element.value;
}

function clickSidebarNavigation(name: string | RegExp) {
  const sidebarNavigation = screen.getAllByRole('navigation')[0];
  if (!sidebarNavigation) throw new Error('Sidebar navigation was not rendered.');
  fireEvent.click(within(sidebarNavigation).getByRole('button', { name }));
}

async function chooseStatsRange(label: string) {
  const rangeSelector = await screen.findByRole('combobox', { name: 'గణాంకాల కాలం' });
  fireEvent.click(rangeSelector);
  fireEvent.click(screen.getByRole('option', { name: label }));
  return rangeSelector;
}

afterEach(() => {
  cleanup();
  window.localStorage.clear();
  document.documentElement.removeAttribute('data-theme');
});

describe('demo feedback workspace', () => {
  it('uses a single clear order calendar heading', async () => {
    renderDemoWorkspace();

    expect(await screen.findByRole('heading', { name: 'ఆర్డర్ల క్యాలెండర్' })).toBeTruthy();
    expect(screen.getAllByText('ఆర్డర్ల క్యాలెండర్')).toHaveLength(1);
  });

  it('exposes the horizontally scrollable summary metrics to keyboard users', async () => {
    renderDemoWorkspace();

    const metrics = await screen.findByRole('group', { name: 'సారాంశ గణాంకాలు' });
    expect(metrics.getAttribute('tabindex')).toBe('0');

    Object.defineProperties(metrics, {
      clientWidth: { configurable: true, value: 240 },
      scrollLeft: { configurable: true, value: 0, writable: true },
      scrollWidth: { configurable: true, value: 720 },
    });
    fireEvent.scroll(metrics);

    const scrollbar = await screen.findByRole('scrollbar', { name: 'సారాంశ గణాంకాలు' });
    fireEvent.keyDown(scrollbar, { key: 'End' });
    expect((metrics as HTMLDivElement).scrollLeft).toBe(720);
  });

  it('keeps compact workspace controls ordered and removes preview chrome', async () => {
    renderDemoWorkspace();

    const themeSelector = await screen.findByRole('combobox', { name: 'థీమ్ ఎంచుకోండి' });
    const timeZoneSelector = await screen.findByRole('combobox', { name: 'సమయ మండలం' });
    const businessClock = document.querySelector('[class*="businessClock"]');
    const toolbar = themeSelector.closest('[class*="utilityControls"]');
    const compactTheme = themeSelector.closest('.theme-preference--compact');
    const notification = toolbar?.querySelector('[class*="headerControl"]');
    const signInLink = await screen.findByRole('link', { name: /సైన్ ఇన్/ });
    const initialClockText = businessClock?.textContent?.trim();

    expect(businessClock?.getAttribute('dateTime')).toMatch(/Z$/);
    expect(businessClock?.getAttribute('aria-label')).toContain('Asia/Kolkata');
    expect(businessClock?.textContent).toMatch(/\p{Number}{1,2}:\p{Number}{2}:\p{Number}{2}/u);
    expect(timeZoneSelector.textContent).toContain('IST');
    expect(timeZoneSelector.closest('[class*="inlineRangeField"]')?.nextElementSibling).toBe(
      themeSelector.closest('.theme-preference--compact'),
    );
    expect(signInLink.getAttribute('href')).toBe('/auth');
    expect(compactTheme?.nextElementSibling).toBe(notification);
    expect(notification?.nextElementSibling).toBe(signInLink);
    expect(document.querySelector('[class*="previewBadge"]')).toBeNull();

    fireEvent.click(timeZoneSelector);
    fireEvent.click(screen.getByRole('option', { name: 'Coordinated Universal Time · UTC' }));
    expect(timeZoneSelector.textContent).toContain('UTC');
    expect(businessClock?.getAttribute('aria-label')).toContain('UTC (UTC)');
    expect(businessClock?.textContent?.trim()).not.toBe(initialClockText);

    expect(screen.queryByRole('button', { name: /హెడర్‌ను/ })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: /నోటిఫికేషన్లు/ }));
    expect(mockRouterPush).toHaveBeenCalledWith('/auth');
  });

  it('submits a local rating and lets staff mark it reviewed', async () => {
    window.localStorage.clear();
    renderDemoWorkspace();

    clickSidebarNavigation('వస్తువులు చూడండి');
    fireEvent.click(await screen.findByRole('radio', { name: '5 స్టార్ రేటింగ్' }));
    fireEvent.change(screen.getByLabelText('ఏ విషయం గురించి?'), {
      target: { value: 'masala' },
    });
    fireEvent.change(screen.getByLabelText('పేరు (ఐచ్ఛికం)'), {
      target: { value: 'Demo reviewer' },
    });
    fireEvent.change(screen.getByLabelText('మీ అభిప్రాయం'), {
      target: { value: 'తాజా వస్తువులు, సులభమైన పికప్.' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'అభిప్రాయం పంపండి' }));

    expect(await screen.findByText('మీ నమూనా అభిప్రాయం ప్రివ్యూలో చేర్చబడింది.')).toBeTruthy();
    expect(screen.getByText('Demo reviewer')).toBeTruthy();
    expect(screen.getAllByText('మసాలా మురి').length).toBeGreaterThan(0);

    clickSidebarNavigation('కస్టమర్ సమీక్షలు');
    expect(screen.getByRole('heading', { name: 'రేటింగ్ వివరాలు' })).toBeTruthy();
    expect(
      screen.getByRole('progressbar', { name: '5 స్టార్ రేటింగ్' }).getAttribute('aria-valuenow'),
    ).toBe('75');
    const submittedReview = () => {
      const card = screen.getByRole('heading', { name: 'Demo reviewer' }).closest('article');
      if (!card) throw new Error('Submitted feedback card was not rendered.');
      return within(card);
    };

    expect(submittedReview().getByRole('blockquote')).toBeTruthy();
    fireEvent.click(submittedReview().getByRole('button', { name: 'సమీక్షించినట్లు గుర్తించండి' }));
    await waitFor(() => {
      expect(submittedReview().getByRole('button', { name: 'కొత్తదిగా గుర్తించండి' })).toBeTruthy();
    });
  });

  it('persists theme and report range preferences', async () => {
    const firstRender = renderDemoWorkspace();
    const themeSelector = await screen.findByRole('combobox', { name: 'థీమ్ ఎంచుకోండి' });
    await waitFor(() => expect(themeSelector.hasAttribute('disabled')).toBe(false));
    fireEvent.change(themeSelector, { target: { value: 'spice' } });
    expect(document.documentElement.dataset.theme).toBe('spice');
    expect(window.localStorage.getItem('maramaralu.preferred-theme')).toBe('spice');

    fireEvent.change(themeSelector, { target: { value: 'dark' } });
    expect(document.documentElement.dataset.theme).toBe('dark');
    expect(window.localStorage.getItem('maramaralu.preferred-theme')).toBe('dark');

    clickSidebarNavigation(/అమ్మకాలు, ఖర్చులు/);
    await chooseStatsRange('గత 2 సంవత్సరాలు');
    expect(window.localStorage.getItem('maramaralu.demo.stats-range')).toBe('2y');

    firstRender.unmount();

    renderDemoWorkspace();
    const restoredTheme = await screen.findByRole('combobox', { name: 'థీమ్ ఎంచుకోండి' });
    await waitFor(() => expect(restoredTheme.hasAttribute('disabled')).toBe(false));
    expect(selectValue(restoredTheme)).toBe('dark');
    clickSidebarNavigation(/అమ్మకాలు, ఖర్చులు/);
    const restoredRange = await screen.findByRole('combobox', { name: 'గణాంకాల కాలం' });
    await waitFor(() => expect(restoredRange.getAttribute('aria-valuetext')).toBe('గత 2 సంవత్సరాలు'));
  });

  it('supports keyboard selection and Escape in the report range filter', async () => {
    renderDemoWorkspace();
    const rangeSelector = await screen.findByRole('combobox', { name: 'గణాంకాల కాలం' });

    fireEvent.keyDown(rangeSelector, { key: 'ArrowDown' });
    expect(screen.getByRole('listbox')).toBeTruthy();
    fireEvent.keyDown(rangeSelector, { key: 'Escape' });
    expect(screen.queryByRole('listbox')).toBeNull();

    fireEvent.keyDown(rangeSelector, { key: 'End' });
    fireEvent.keyDown(rangeSelector, { key: 'Enter' });
    expect(rangeSelector.getAttribute('aria-valuetext')).toBe('తేదీలను ఎంచుకోండి');
    expect(screen.getByLabelText('ప్రారంభ తేదీ')).toBeTruthy();
  });

  it('removes the messages page and keeps payment methods and snapshot in the payment view', async () => {
    renderDemoWorkspace();
    const sidebarNavigation = screen.getAllByRole('navigation')[0];
    if (!sidebarNavigation) throw new Error('Sidebar navigation was not rendered.');
    expect(within(sidebarNavigation).queryByRole('button', { name: /సందేశాలు|కనెక్షన్లు/ })).toBeNull();
    expect(screen.getByRole('listitem', { name: 'Instagram' })).toBeTruthy();

    clickSidebarNavigation('చెల్లింపులు');
    expect(await screen.findByText('చెల్లింపు స్థితి')).toBeTruthy();
    expect(screen.getByText(/నమూనా గణాంకాలు వెంటనే నవీకరించబడతాయి/)).toBeTruthy();
    expect(await screen.findByText('PhonePe UPI')).toBeTruthy();
    expect(screen.getByText('Mastercard')).toBeTruthy();
    const phonePeMethod = screen.getByRole('button', { name: 'PhonePe UPI' });
    const recordPaymentButton = screen.getAllByRole('button', { name: 'చెల్లింపు నమోదు' })[0];
    expect(phonePeMethod.getAttribute('aria-pressed')).toBe('false');
    expect(recordPaymentButton?.hasAttribute('disabled')).toBe(true);
    fireEvent.click(phonePeMethod);
    expect(phonePeMethod.getAttribute('aria-pressed')).toBe('true');
    expect(recordPaymentButton?.hasAttribute('disabled')).toBe(false);
  });

  it('adds page icons, pins settings below scrollable navigation, and spans the footer below content', () => {
    renderDemoWorkspace();
    const sidebarNavigation = screen.getAllByRole('navigation')[0];
    if (!sidebarNavigation) throw new Error('Sidebar navigation was not rendered.');

    for (const button of within(sidebarNavigation).getAllByRole('button')) {
      expect(button.querySelector('svg[aria-hidden="true"]')).toBeTruthy();
    }

    const settingsButton = screen.getByRole('button', { name: 'సెట్టింగ్‌లు' });
    expect(sidebarNavigation.contains(settingsButton)).toBe(false);
    expect(settingsButton.querySelector('svg[aria-hidden="true"]')).toBeTruthy();

    const footer = screen.getByRole('contentinfo');
    expect(footer.parentElement).toBe(screen.getByRole('main'));
    expect(
      within(footer)
        .getByRole('heading', { name: 'దుకాణం' })
        .querySelector('svg[aria-hidden="true"]'),
    ).toBeTruthy();
  });

  it('keeps mobile navigation compact and closes it after selecting a page', async () => {
    const originalWidth = window.innerWidth;
    Object.defineProperty(window, 'innerWidth', { configurable: true, value: 390 });
    try {
      renderDemoWorkspace();
      const navigationToggle = screen
        .getAllByRole('button', { name: 'ప్రధాన నావిగేషన్' })
        .find((button) => button.hasAttribute('aria-expanded'));
      if (!navigationToggle) throw new Error('The mobile navigation toggle was not rendered.');

      await waitFor(() => expect(navigationToggle.getAttribute('aria-expanded')).toBe('false'));
      fireEvent.click(navigationToggle);
      await waitFor(() => expect(navigationToggle.getAttribute('aria-expanded')).toBe('true'));

      const navigation = screen.getByRole('navigation', { name: 'ప్రధాన నావిగేషన్' });
      fireEvent.click(within(navigation).getByRole('button', { name: 'చెల్లింపులు' }));
      await waitFor(() => expect(navigationToggle.getAttribute('aria-expanded')).toBe('false'));
    } finally {
      Object.defineProperty(window, 'innerWidth', {
        configurable: true,
        value: originalWidth,
      });
    }
  });

  it('groups customer and store tasks and explains every page in its header', () => {
    renderDemoWorkspace();
    const sidebarNavigation = screen.getAllByRole('navigation')[0];
    if (!sidebarNavigation) throw new Error('Sidebar navigation was not rendered.');
    expect(within(sidebarNavigation).getByText('కస్టమర్ విభాగం')).toBeTruthy();
    expect(within(sidebarNavigation).getByText('దుకాణ నిర్వహణ')).toBeTruthy();

    const pages = [
      { navigation: 'వస్తువులు చూడండి', title: 'వస్తువులు చూడండి' },
      { navigation: /నా బుట్ట/, title: 'నా బుట్ట' },
      { navigation: 'నా ఆర్డర్లు', title: 'నా ఆర్డర్లు' },
      { navigation: 'దుకాణ స్థితి', title: 'దుకాణ స్థితి' },
      { navigation: 'ఆర్డర్లు', title: 'ఆర్డర్లు' },
      { navigation: 'వస్తువులు, స్టాక్', title: 'వస్తువులు, స్టాక్' },
      { navigation: 'కస్టమర్లు', title: 'కస్టమర్లు' },
      { navigation: 'కస్టమర్ సమీక్షలు', title: 'కస్టమర్ సమీక్షలు' },
      { navigation: 'చెల్లింపులు', title: 'చెల్లింపులు' },
      { navigation: 'అమ్మకాలు, ఖర్చులు', title: 'అమ్మకాలు, ఖర్చులు' },
      { navigation: 'సిబ్బంది', title: 'సిబ్బంది' },
    ];

    for (const page of pages) {
      clickSidebarNavigation(page.navigation);
      const heading = screen.getByRole('heading', { level: 1, name: page.title });
      expect(heading.nextElementSibling?.textContent?.trim()).not.toBe('');
    }

    fireEvent.click(screen.getByRole('button', { name: 'సెట్టింగ్‌లు' }));
    const settingsHeading = screen.getByRole('heading', { level: 1, name: 'సెట్టింగ్‌లు' });
    expect(settingsHeading.nextElementSibling?.textContent?.trim()).not.toBe('');
  });

  it('presents the settings workspace clearly and saves the preview store name', async () => {
    const firstRender = renderDemoWorkspace();
    fireEvent.click(screen.getByRole('button', { name: 'సెట్టింగ్‌లు' }));

    expect(await screen.findByRole('heading', { name: 'మీ అనుభవాన్ని మార్చుకోండి' })).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'దుకాణ ప్రొఫైల్' })).toBeTruthy();
    expect(screen.getByText('ఈ నమూనా దుకాణం అంతటా కనిపించే పేరును మార్చండి.')).toBeTruthy();

    const storeNameInput = screen.getByLabelText('దుకాణం పేరు');
    fireEvent.change(storeNameInput, { target: { value: 'Demo Store' } });
    fireEvent.click(screen.getByRole('button', { name: 'భద్రపరచండి' }));
    await waitFor(() => {
      expect(window.localStorage.getItem('maramaralu.demo.shop-name')).toBe('Demo Store');
    });

    firstRender.unmount();
    renderDemoWorkspace();
    fireEvent.click(screen.getByRole('button', { name: 'సెట్టింగ్‌లు' }));
    await waitFor(() => {
      expect(screen.getByLabelText('దుకాణం పేరు')).toHaveProperty('value', 'Demo Store');
    });
  });

  it('shows a WhatsApp shortcut and explains that contact is not configured in the preview', () => {
    renderDemoWorkspace();
    const whatsappButton = screen.getByRole('button', { name: 'వాట్సాప్ ద్వారా సంప్రదించండి' });
    expect(whatsappButton.querySelector('svg path')).toBeTruthy();

    fireEvent.click(whatsappButton);
    expect(screen.getByRole('status').textContent).toBe('ఈ ప్రివ్యూలో వాట్సాప్ సంప్రదింపు ఇంకా ఏర్పాటు చేయలేదు.');
  });

  it('filters customer order totals to a custom date range', async () => {
    renderDemoWorkspace();
    clickSidebarNavigation('నా ఆర్డర్లు');
    await chooseStatsRange('తేదీలను ఎంచుకోండి');
    fireEvent.change(await screen.findByLabelText('ప్రారంభ తేదీ'), {
      target: { value: '2025-02-14' },
    });
    fireEvent.change(await screen.findByLabelText('ముగింపు తేదీ'), {
      target: { value: '2025-02-14' },
    });

    expect(await screen.findByText('MM-2043')).toBeTruthy();
    expect(screen.queryByText('MM-2044')).toBeNull();
    const spentMetric = screen.getByText('మొత్తం ఖర్చు').closest('article');
    if (!spentMetric) throw new Error('Customer total-spend metric was not rendered.');
    expect(within(spentMetric).getByText('₹45.00')).toBeTruthy();
  });

  it('updates and saves dashboard sales as demo payment records change', async () => {
    const firstRender = renderDemoWorkspace();
    const salesMetric = () => {
      const metric = screen.getByText('చెల్లించిన అమ్మకాలు').closest('article');
      if (!metric) throw new Error('Dashboard sales metric was not rendered.');
      return within(metric);
    };

    await chooseStatsRange('ఈ రోజు');
    expect(window.localStorage.getItem('maramaralu.demo.stats-range')).toBe('today');
    await waitFor(() => expect(salesMetric().getByText('₹90.00')).toBeTruthy());
    clickSidebarNavigation('చెల్లింపులు');
    fireEvent.click(await screen.findByRole('button', { name: 'PhonePe UPI' }));
    const paymentButtons = await screen.findAllByRole('button', { name: 'చెల్లింపు నమోదు' });
    fireEvent.click(paymentButtons[0]!);
    const paymentRegion = screen.getByRole('region', { name: 'చెల్లింపులు' });
    const savedOrderRow = within(paymentRegion).getByText('MM-2048').closest('article');
    if (!savedOrderRow) throw new Error('Updated payment row was not rendered.');
    await waitFor(() => expect(within(savedOrderRow).getByText('PhonePe UPI')).toBeTruthy());
    clickSidebarNavigation('దుకాణ స్థితి');

    await waitFor(() => expect(salesMetric().getByText('₹170.00')).toBeTruthy());
    await waitFor(() => {
      const stored = window.localStorage.getItem('maramaralu.demo.orders.v1');
      const savedOrders = stored ? parseDemoOrders(stored) : null;
      const savedOrder = savedOrders?.find((order) => order.number === 'MM-2048');
      expect(savedOrder?.payment).toBe('paid');
      expect(savedOrder?.paymentMethod).toBe('phonepe_upi');
    });

    firstRender.unmount();
    renderDemoWorkspace();
    await waitFor(() => expect(salesMetric().getByText('₹170.00')).toBeTruthy());
  });

  it('shows date-specific order counts in the owner and customer calendars', async () => {
    renderDemoWorkspace();
    const calendar = await screen.findByRole('region', { name: 'ఆర్డర్ల క్యాలెండర్' });
    expect(within(calendar).getByText('3 ఆర్డర్లు')).toBeTruthy();

    const ownerCalendar = within(calendar).getByRole('group', { name: 'జనవరి 2027' });
    const ownerEmptyDay = within(ownerCalendar)
      .getAllByRole('button')
      .find(
        (button) =>
          button.getAttribute('aria-pressed') === 'false' &&
          button.getAttribute('aria-label')?.includes(': 0 ఆర్డర్లు'),
      );
    if (!ownerEmptyDay) throw new Error('An unselected empty day should be available.');
    fireEvent.click(ownerEmptyDay);
    expect(ownerEmptyDay.getAttribute('aria-pressed')).toBe('true');
    expect(within(calendar).getByRole('complementary').textContent).toContain('0 ఆర్డర్లు');

    clickSidebarNavigation('నా ఆర్డర్లు');
    const customerCalendar = await screen.findByRole('region', { name: 'ఆర్డర్ల క్యాలెండర్' });
    const customerCalendarDays = within(customerCalendar).getByRole('group', {
      name: 'జనవరి 2027',
    });
    const customerEmptyDay = within(customerCalendarDays)
      .getAllByRole('button')
      .find(
        (button) =>
          button.getAttribute('aria-pressed') === 'false' &&
          button.getAttribute('aria-label')?.includes(': 0 ఆర్డర్లు'),
      );
    if (!customerEmptyDay) throw new Error('An unselected empty day should be available.');
    fireEvent.click(customerEmptyDay);
    expect(customerEmptyDay.getAttribute('aria-pressed')).toBe('true');
    expect(within(customerCalendar).getByRole('complementary').textContent).toContain('0 ఆర్డర్లు');
  });
});
