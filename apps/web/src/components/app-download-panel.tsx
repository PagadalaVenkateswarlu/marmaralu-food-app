'use client';

import { DevicePhoneMobileIcon } from '@heroicons/react/24/outline';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { BrandIcon } from './brand-icon';
import styles from './app-download-panel.module.css';

export function AppDownloadPanel() {
  const { t } = useTranslation();
  const [unavailableMessage, setUnavailableMessage] = useState('');

  return (
    <section
      aria-labelledby="app-download-heading"
      aria-label={t('demo.downloadApp')}
      className={styles.panel}
    >
      <div className={styles.heading}>
        <DevicePhoneMobileIcon aria-hidden="true" className={styles.icon} />
        <div>
          <h2 id="app-download-heading">{t('demo.downloadApp')}</h2>
          <p>{t('demo.mobileAppComingSoon')}</p>
        </div>
      </div>
      <div className={styles.buttons}>
        <button
          aria-label="App Store"
          className={styles.badge}
          onClick={() => setUnavailableMessage(t('demo.mobileAppUnavailable'))}
          type="button"
        >
          <BrandIcon monochrome name="appStore" size={19} />
          <span>
            <span>{t('demo.downloadOn')}</span>
            <strong>App Store</strong>
          </span>
        </button>
        <button
          aria-label="Google Play"
          className={styles.badge}
          onClick={() => setUnavailableMessage(t('demo.mobileAppUnavailable'))}
          type="button"
        >
          <BrandIcon monochrome name="googlePlay" size={19} />
          <span>
            <span>{t('demo.getItOn')}</span>
            <strong>Google Play</strong>
          </span>
        </button>
      </div>
      {unavailableMessage ? (
        <p className={styles.message} role="status">
          {unavailableMessage}
        </p>
      ) : null}
    </section>
  );
}
