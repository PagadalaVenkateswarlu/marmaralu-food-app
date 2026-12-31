import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { LanguageSelector } from '../language-selector';
import { QuantityStepper } from './quantity-stepper';
import { StatusBadge } from './status-badge';
import { TextInput } from './text-input';
import { LanguageProvider } from '../../i18n/language-provider';

afterEach(cleanup);

describe('shared web components', () => {
  it('associates input labels and errors for assistive technology', () => {
    render(
      <TextInput
        id="customer-phone"
        label="Phone number"
        value=""
        onChange={() => undefined}
        error="Enter a valid phone number."
      />,
    );

    const input = screen.getByRole('textbox', { name: 'Phone number' });
    expect(input.getAttribute('aria-invalid')).toBe('true');
    expect(input.getAttribute('aria-describedby')).toContain('customer-phone-error');
    expect(screen.getByText('Enter a valid phone number.')).toBeTruthy();
  });

  it('increments quantity by the supplied step and stops at its maximum', () => {
    const onValueChange = vi.fn();
    const renderStepper = (value: number) => (
      <QuantityStepper
        label="Pack quantity"
        locale="en"
        accessibilityLabels={{
          increase: 'Increase pack quantity',
          decrease: 'Decrease pack quantity',
        }}
        value={value}
        min={1}
        max={2}
        step={0.5}
        onValueChange={onValueChange}
      />
    );
    const { rerender } = render(renderStepper(1));

    fireEvent.click(screen.getByRole('button', { name: 'Increase pack quantity' }));
    expect(onValueChange).toHaveBeenCalledWith(1.5);

    rerender(renderStepper(2));
    expect(
      screen.getByRole('button', { name: 'Increase pack quantity' }).hasAttribute('disabled'),
    ).toBe(true);
    expect(screen.getByRole('status').textContent).toBe('2');
  });

  it('keeps status meaning in text, not color alone', () => {
    render(<StatusBadge label="Ready for pickup" tone="success" />);
    expect(screen.getByText('Ready for pickup')).toBeTruthy();
  });

  it('saves a selected locale locally and through the profile adapter', async () => {
    window.localStorage.clear();
    const profilePreferences = {
      getPreferredLocale: vi.fn().mockResolvedValue(null),
      setPreferredLocale: vi.fn().mockResolvedValue(undefined),
    };

    render(
      <LanguageProvider profileId="customer-profile" profilePreferences={profilePreferences}>
        <LanguageSelector />
      </LanguageProvider>,
    );

    const selector = await screen.findByRole('combobox', { name: 'భాష ఎంచుకునే జాబితా' });
    await waitFor(() => expect(selector.hasAttribute('disabled')).toBe(false));
    fireEvent.change(selector, { target: { value: 'hi' } });

    expect(await screen.findByText('आपकी भाषा इस डिवाइस पर सेव है।')).toBeTruthy();
    await waitFor(() => {
      expect(profilePreferences.setPreferredLocale).toHaveBeenCalledWith('customer-profile', 'hi');
    });
    expect(window.localStorage.getItem('maramaralu.preferred-locale')).toBe('hi');
  });
});
