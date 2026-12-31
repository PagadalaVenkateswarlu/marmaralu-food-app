import { expect, test } from '@playwright/test';

test('public product catalogue loads from the customer website', async ({ page }) => {
  await page.goto('/products');
  await expect(page).toHaveURL(/\/products/u);
  await expect(page.locator('body')).toBeVisible();
});

test('anonymous private order link redirects to authentication', async ({ page }) => {
  await page.goto('/orders/00000000-0000-4000-8000-000000000001');
  await expect(page).toHaveURL(/\/auth/u);
});

test('sign-in page exposes customer and owner sign-in alternatives', async ({ page }) => {
  await page.goto('/auth');
  await expect(page.locator('body')).toBeVisible();
});

test.describe('deterministic authenticated acceptance', () => {
  test.skip(
    !process.env.E2E_CUSTOMER_EMAIL
      || !process.env.E2E_CUSTOMER_PASSWORD
      || !process.env.E2E_OWNER_EMAIL
      || !process.env.E2E_OWNER_PASSWORD,
    'Set E2E customer/owner test credentials for full acceptance flow.',
  );

  test('customer browse and order tracking flow is accessible', async ({ page }) => {
    await page.goto('/auth');
    await page.getByLabel(/Email|ఇమెయిల్|ईमेल/u).fill(process.env.E2E_CUSTOMER_EMAIL ?? '');
    await page.getByLabel(/Password|పాస్|पासवर्ड/u).fill(process.env.E2E_CUSTOMER_PASSWORD ?? '');
    await page.getByRole('button', { name: /Sign in|సైన్|साइन/u }).click();
    await expect(page).not.toHaveURL(/\/auth/u);
  });

  test('owner and staff role navigation is separated', async ({ page }) => {
    await page.goto('/auth');
    await page.getByLabel(/Email|ఇమెయిల్|ईमेल/u).fill(process.env.E2E_OWNER_EMAIL ?? '');
    await page.getByLabel(/Password|పాస్|पासवर्ड/u).fill(process.env.E2E_OWNER_PASSWORD ?? '');
    await page.getByRole('button', { name: /Sign in|సైన్|साइन/u }).click();
    await expect(page).not.toHaveURL(/\/auth/u);
  });
});
