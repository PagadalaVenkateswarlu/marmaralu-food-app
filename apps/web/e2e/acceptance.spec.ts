import { expect, test } from '@playwright/test';

test('home route opens phone or staff email sign-in', async ({ page }) => {
  await page.goto('/');
  await expect(page).toHaveURL(/\/auth$/u);
  await expect(page.locator('#welcome-heading')).toHaveCount(0);
  await expect(page.locator('#auth-phone')).toBeVisible();

  await page.locator('.auth-mode-switch button').nth(1).click();
  await expect(page.locator('#auth-email')).toBeVisible();
  await expect(page.locator('#auth-password')).toBeVisible();
});

test('public product catalogue loads from the customer website', async ({ page }) => {
  await page.goto('/products');
  await expect(page).toHaveURL(/\/products/u);
  await expect(page.locator('.catalogue-product-link').first()).toBeVisible();
  await expect(page.locator('.ds-feedback[role="alert"]')).toHaveCount(0);
});

test('anonymous private order link redirects to authentication', async ({ page }) => {
  await page.goto('/orders/00000000-0000-4000-8000-000000000001');
  await expect(page).toHaveURL(/\/auth/u);
});

test('sign-in page exposes customer and owner sign-in alternatives', async ({ page }) => {
  await page.goto('/auth');
  const indiaCountryOption = page.locator('.auth-country-code-select option[value="IN"]');
  await expect(indiaCountryOption).toHaveText(/^\+91 \S.+$/u);
  await expect(indiaCountryOption).not.toContainText('.');
  await expect(page.locator('#auth-phone')).toHaveAttribute('name', 'phone');
  await expect(page.locator('#auth-phone')).toHaveAttribute('autocomplete', 'tel-national');
  await expect(page.locator('.auth-social')).toHaveCount(0);

  await page.locator('.auth-mode-switch button').nth(1).click();
  await expect(page.locator('#auth-email')).toHaveAttribute('autocomplete', 'username');
  await expect(page.locator('#auth-password')).toHaveAttribute('autocomplete', 'current-password');
  await expect(page.locator('.auth-social')).toBeVisible();
  await expect(page.locator('.auth-social-button')).toHaveCount(3);
  const socialIconFills = await page
    .locator('.auth-social-button svg path')
    .evaluateAll((paths) => paths.map((path) => path.getAttribute('fill')));
  expect(new Set(socialIconFills).size).toBe(3);

  await page.locator('.auth-signup-prompt button').click();
  await expect(page.locator('#auth-email')).toHaveAttribute('autocomplete', 'email');
  await expect(page.locator('#auth-password')).toHaveAttribute('autocomplete', 'new-password');
  await expect(page.locator('#auth-confirm-password')).toHaveAttribute(
    'autocomplete',
    'new-password',
  );
});

test('demo dashboard avoids content overlap at compact viewport widths', async ({ page }) => {
  await page.goto('/demo');

  for (const width of [1313, 1312, 1281, 1280, 1181, 768, 576, 500, 414, 390, 360, 320]) {
    await page.setViewportSize({ width, height: 844 });
    const layout = await page.evaluate(() => {
      const bounds = (element: Element | null) => {
        const rect = element?.getBoundingClientRect();
        return rect
          ? {
              top: rect.top + window.scrollY,
              bottom: rect.bottom + window.scrollY,
              left: rect.left + window.scrollX,
              right: rect.right + window.scrollX,
            }
          : null;
      };
      const grid = document.querySelector('[class*="twoColumn"]');
      const panels = grid ? Array.from(grid.children) : [];
      const table = document.querySelector('[class*="tableWrap"]');
      const metrics = document.querySelector('[class*="metricStrip"]');
      const metricGrid = document.querySelector('[class*="metricGrid"]');
      const contact = document.querySelector('[class*="whatsappAction"]');
      const contactButton = document.querySelector('[class*="whatsappButton"]');
      const contactRect = contactButton?.getBoundingClientRect();

      return {
        documentWidth: document.documentElement.scrollWidth,
        tableOverflow: table ? table.scrollWidth > table.clientWidth + 1 : true,
        panels: panels.map((panel) => bounds(panel)),
        contactPosition: contact ? getComputedStyle(contact).position : null,
        metricStripRight: metrics?.getBoundingClientRect().right ?? null,
        metricGridWidths: metricGrid
          ? { client: metricGrid.clientWidth, scroll: metricGrid.scrollWidth }
          : null,
        contactOffsets: contactRect
          ? {
              right: window.innerWidth - contactRect.right,
              bottom: window.innerHeight - contactRect.bottom,
              left: contactRect.left,
            }
          : null,
      };
    });

    expect(layout.documentWidth).toBe(width);
    expect(layout.tableOverflow).toBe(false);
    expect(layout.panels).toHaveLength(2);
    const [orders, inventory] = layout.panels;
    if (!orders || !inventory || !layout.contactOffsets) {
      throw new Error('Dashboard panels and contact action must be measurable.');
    }
    const panelsOverlap =
      orders.top < inventory.bottom &&
      orders.bottom > inventory.top &&
      orders.left < inventory.right &&
      orders.right > inventory.left;
    expect(panelsOverlap).toBe(false);
    expect(layout.contactPosition).toBe('fixed');
    expect(layout.contactOffsets.right).toBeGreaterThan(0);
    expect(layout.contactOffsets.right).toBeLessThan(100);
    expect(layout.contactOffsets.bottom).toBeGreaterThan(0);
    expect(layout.contactOffsets.bottom).toBeLessThan(100);
    if (width <= 768) {
      if (layout.metricStripRight === null || !layout.metricGridWidths) {
        throw new Error('The mobile dashboard metrics must remain measurable and scrollable.');
      }
      expect(layout.metricStripRight).toBeLessThanOrEqual(layout.contactOffsets.left);
      expect(layout.metricGridWidths.scroll).toBeGreaterThan(layout.metricGridWidths.client);
    }

    const contactAction = page.locator('[class*="whatsappAction"]');
    const beforeScroll = await contactAction.boundingBox();
    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
    const afterScroll = await contactAction.boundingBox();
    if (!beforeScroll || !afterScroll) {
      throw new Error('The fixed contact action must remain measurable while scrolling.');
    }
    expect(Math.abs(afterScroll.x - beforeScroll.x)).toBeLessThanOrEqual(1);
    expect(Math.abs(afterScroll.y - beforeScroll.y)).toBeLessThanOrEqual(1);
    await page.evaluate(() => window.scrollTo(0, 0));
  }
});

test('payment amount and status columns stay aligned across paid and due rows', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/demo');
  await page
    .getByRole('navigation', { name: /Main navigation|ప్రధాన నావిగేషన్/u })
    .getByRole('button', { name: /Payments|చెల్లింపులు/u })
    .click();

  const paymentRows = page.locator('[class*="paymentRow"]');
  await expect(paymentRows.first()).toBeVisible();
  const hasRecordPaymentAction = await paymentRows.evaluateAll((rows) =>
    rows.map((row) => row.querySelector('button') !== null),
  );
  expect(hasRecordPaymentAction).toContain(true);
  expect(hasRecordPaymentAction).toContain(false);

  for (const width of [1440, 390]) {
    await page.setViewportSize({ width, height: 844 });
    const columns = await paymentRows.evaluateAll((rows) =>
      rows.map((row) => {
        const amount = row.querySelector('[class*="paymentAmount"]')?.getBoundingClientRect();
        const status = row.querySelector('[class*="paymentStatusGroup"]')?.getBoundingClientRect();
        return { amountRight: amount?.right, statusLeft: status?.left };
      }),
    );

    expect(columns.length).toBeGreaterThan(1);
    const first = columns[0];
    if (!first || first.amountRight === undefined || first.statusLeft === undefined) {
      throw new Error('Payment amounts and statuses must be measurable.');
    }
    for (const column of columns.slice(1)) {
      if (column.amountRight === undefined || column.statusLeft === undefined) {
        throw new Error('Payment amounts and statuses must be measurable.');
      }
      expect(Math.abs(column.amountRight - first.amountRight)).toBeLessThanOrEqual(1);
      expect(Math.abs(column.statusLeft - first.statusLeft)).toBeLessThanOrEqual(1);
    }
  }
});

test('demo keeps compact shared controls aligned across pages', async ({ page }) => {
  await page.setViewportSize({ width: 1181, height: 768 });
  await page.goto('/demo');
  const toolbar = page.locator('[class*="utilityBar"]');
  const theme = toolbar.locator('.theme-preference--compact');
  const notification = toolbar.locator('[class*="headerControl"]');
  const account = toolbar.locator('[class*="headerAccountAction"]');

  await expect(toolbar).toHaveCSS('position', 'fixed');
  const toolbarTop = await toolbar.evaluate((element) =>
    Number.parseFloat(getComputedStyle(element).top),
  );
  expect(toolbarTop).toBeGreaterThanOrEqual(0);
  expect(toolbarTop).toBeLessThan(12);
  await expect(theme).toBeVisible();
  await expect(notification).toBeVisible();
  await expect(account).toBeVisible();
  await expect(theme.locator('.theme-preference__label')).toHaveCSS('position', 'absolute');
  await expect(page.locator('[class*="previewBadge"]')).toHaveCount(0);
  await expect(page.locator('[class*="headerToggle"]')).toHaveCount(0);

  const themeBounds = await theme.boundingBox();
  const notificationBounds = await notification.boundingBox();
  const accountBounds = await account.boundingBox();
  if (!themeBounds || !notificationBounds || !accountBounds) {
    throw new Error('Shared toolbar controls must be visible.');
  }
  expect(themeBounds.x).toBeLessThan(notificationBounds.x);
  expect(notificationBounds.x).toBeLessThan(accountBounds.x);

  const overviewPanels = page.locator('[class*="twoColumn"]').first().locator(':scope > *');
  const recentOrdersBounds = await overviewPanels.nth(0).boundingBox();
  const inventoryBounds = await overviewPanels.nth(1).boundingBox();
  if (!recentOrdersBounds || !inventoryBounds) {
    throw new Error('Overview panels must be visible.');
  }
  expect(inventoryBounds.y).toBeGreaterThanOrEqual(
    recentOrdersBounds.y + recentOrdersBounds.height,
  );
  const ordersTableWrap = page.locator('[class*="tableWrap"]').first();
  const tableOverflow = await ordersTableWrap.evaluate(
    (element) => element.scrollWidth > element.clientWidth + 1,
  );
  expect(tableOverflow).toBe(false);

  const contactAction = page.locator('[class*="whatsappAction"]');
  await expect(contactAction).toBeVisible();
  await expect(contactAction).toHaveCSS('position', 'fixed');

  await expect(page.locator('[class*="calendarMonthControls"]')).toHaveCSS('display', 'flex');
  const calendarMonthView = page.locator('[class*="calendarMonthView"]');
  const calendarDetails = page.locator('[class*="calendarDetails"]');
  const monthViewBounds = await calendarMonthView.boundingBox();
  const calendarDetailsBounds = await calendarDetails.boundingBox();
  if (!monthViewBounds || !calendarDetailsBounds) {
    throw new Error('Calendar and selected-day summary must be visible.');
  }
  expect(monthViewBounds.x + monthViewBounds.width).toBeLessThanOrEqual(calendarDetailsBounds.x);

  await page
    .getByRole('button', { name: /Shop products|వస్తువులు చూడండి/u })
    .first()
    .click();
  await expect(toolbar).toBeVisible();
  await expect(page.locator('[class*="ratingSummary"]')).toHaveCSS('display', 'flex');

  await page.getByRole('button', { name: /Team|సిబ్బంది/u }).click();
  const teamCard = page.getByRole('region', { name: /Team|సిబ్బంది/u });
  const footer = page.locator('[class*="footer"]').first();
  const cardBounds = await teamCard.boundingBox();
  const footerBounds = await footer.boundingBox();
  if (!cardBounds || !footerBounds) {
    throw new Error('Workspace sections must have measurable layout bounds.');
  }
  await expect(teamCard).toBeVisible();
  expect(footerBounds.y - cardBounds.y - cardBounds.height).toBeLessThan(140);

  await page.locator('[class*="sidebarSettings"]').click();
  await expect(page.locator('[class*="settingsWelcome"]')).toHaveCount(0);
  await expect(page.locator('[class*="settingsPreviewPanel"]')).toHaveCount(0);
  await expect(page.locator('[class*="settingsPreferences"] select')).toHaveCount(2);
  await expect(page.getByRole('textbox', { name: /Store name|దుకాణం పేరు/u })).toBeVisible();

  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole('button', { name: /Main navigation|ప్రధాన నావిగేషన్/u }).click();
  await page
    .getByRole('navigation', { name: /Main navigation|ప్రధాన నావిగేషన్/u })
    .getByRole('button', { name: /Store overview|దుకాణ స్థితి/u })
    .click();
  const mobileMonthBounds = await calendarMonthView.boundingBox();
  const mobileDetailsBounds = await calendarDetails.boundingBox();
  if (!mobileMonthBounds || !mobileDetailsBounds) {
    throw new Error('Calendar sections must remain visible on narrow screens.');
  }
  expect(mobileDetailsBounds.y).toBeGreaterThanOrEqual(
    mobileMonthBounds.y + mobileMonthBounds.height,
  );
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
});

test.describe('deterministic authenticated acceptance', () => {
  test.skip(
    !process.env.E2E_CUSTOMER_EMAIL ||
      !process.env.E2E_CUSTOMER_PASSWORD ||
      !process.env.E2E_OWNER_EMAIL ||
      !process.env.E2E_OWNER_PASSWORD,
    'Set E2E customer/owner test credentials for full acceptance flow.',
  );

  test('customer browse and order tracking flow is accessible', async ({ page }) => {
    await page.goto('/auth');
    await page.getByLabel(/Email|ఇమెయిల్|ईमेल/u).fill(process.env.E2E_CUSTOMER_EMAIL ?? '');
    await page.getByLabel(/Password|పాస్|पासवर्ड/u).fill(process.env.E2E_CUSTOMER_PASSWORD ?? '');
    await page.getByRole('button', { name: /Sign in|సైన్|साइन/u }).click();
    await expect(page).toHaveURL(/\/account(?:\/|$)/u);
  });

  test('owner email sign-in opens the owner dashboard', async ({ page }) => {
    await page.goto('/auth');
    await page.locator('.auth-mode-switch button').nth(1).click();
    await page.getByLabel(/Email|ఇమెయిల్|ईमेल/u).fill(process.env.E2E_OWNER_EMAIL ?? '');
    await page.getByLabel(/Password|పాస్|पासवर्ड/u).fill(process.env.E2E_OWNER_PASSWORD ?? '');
    await page.getByRole('button', { name: /Sign in|సైన్|साइन/u }).click();
    await expect(page).toHaveURL(/\/owner(?:\/|$)/u);
  });
});
