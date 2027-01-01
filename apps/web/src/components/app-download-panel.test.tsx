import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { siAppstore, siGoogleplay } from 'simple-icons';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { AuthProvider } from '../auth/auth-provider';
import { NotificationProvider } from '../auth/notification-provider';
import { LanguageProvider } from '../i18n/language-provider';
import { ThemeProvider } from '../theme/theme-provider';
import { DemoWorkspace } from '../features/demo/demo-workspace';

const { mockRouterPush } = vi.hoisted(() => ({ mockRouterPush: vi.fn() }));

vi.mock('next/navigation', () => ({
  usePathname: () => '/demo',
  useRouter: () => ({ push: mockRouterPush }),
}));

function renderWorkspace() {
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

afterEach(() => {
  cleanup();
  window.localStorage.clear();
  document.documentElement.removeAttribute('data-theme');
});

describe('app download panel', () => {
  it('appears at the lower-left of the workspace footer beside the shop description', async () => {
    renderWorkspace();

    const appStoreButton = await screen.findByRole('button', { name: 'App Store' });
    const panel = appStoreButton.closest('section');
    const footerBrand = document.querySelector('[class*="footerBrand"]');

    expect(panel).toBeTruthy();
    expect(footerBrand?.contains(panel)).toBe(true);
    expect(screen.getAllByRole('complementary').every((region) => !region.contains(panel))).toBe(
      true,
    );
    expect(screen.getByRole('button', { name: 'Google Play' })).toBeTruthy();
    expect(appStoreButton.querySelector('svg path')?.getAttribute('d')).toBe(siAppstore.path);
    expect(
      screen
        .getByRole('button', { name: 'Google Play' })
        .querySelector('svg path')
        ?.getAttribute('d'),
    ).toBe(siGoogleplay.path);
  });

  it('explains that the app is not published when a store badge is selected', async () => {
    renderWorkspace();

    fireEvent.click(await screen.findByRole('button', { name: 'App Store' }));

    expect(
      await screen.findByText('మొబైల్ యాప్ ఇంకా ప్రచురించలేదు. విడుదల తర్వాత డౌన్‌లోడ్ లింకులు ఇక్కడ కనిపిస్తాయి.'),
    ).toBeTruthy();
  });
});
