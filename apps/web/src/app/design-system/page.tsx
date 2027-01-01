'use client';

import Link from 'next/link';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import {
  Button,
  ConfirmationDialog,
  EmptyState,
  ErrorState,
  IconLabel,
  LoadingState,
  PickupSelector,
  ProductCard,
  QuantityStepper,
  StatusBadge,
  TextInput,
} from '../../components/ui';
import { useLanguage } from '../../i18n/language-provider';
import { designSystemProductPreview } from './demo-data';

export default function DesignSystemPage() {
  const { t } = useTranslation();
  const { locale } = useLanguage();
  const [quantity, setQuantity] = useState(1);
  const [productName, setProductName] = useState('');
  const [pickup, setPickup] = useState({ pickupDate: '', startTime: '', endTime: '' });
  const [dialogOpen, setDialogOpen] = useState(false);
  const [notice, setNotice] = useState('');

  return (
    <main className="ds-page">
      <header className="ds-page-header">
        <p className="ds-eyebrow">{t('app.customerOrdering')}</p>
        <h1>{t('demo.title')}</h1>
        <p className="ds-intro">{t('demo.intro')}</p>
        <p className="ds-preview-notice">{t('demo.previewNotice')}</p>
        <p>
          <Link className="ds-home-link" href="/auth">
            {t('actions.backToStart')}
          </Link>
        </p>
      </header>

      <section className="ds-section" aria-labelledby="tokens-heading">
        <h2 id="tokens-heading">{t('demo.sectionTokens')}</h2>
        <div className="ds-swatch-list">
          <div className="ds-swatch ds-swatch-primary">
            <strong>{t('demo.tokenPrimary')}</strong>
            <span>#6652C8</span>
          </div>
          <div className="ds-swatch ds-swatch-accent">
            <strong>{t('demo.tokenAccent')}</strong>
            <span>#E4A53A</span>
          </div>
          <div className="ds-swatch ds-swatch-surface">
            <strong>{t('demo.tokenSurface')}</strong>
            <span>#FFFFFF</span>
          </div>
          <div className="ds-swatch ds-swatch-background">
            <strong>{t('demo.tokenBackground')}</strong>
            <span>#F6F5FB</span>
          </div>
          <div className="ds-swatch ds-swatch-danger">
            <strong>{t('demo.tokenError')}</strong>
            <span>#9C2C25</span>
          </div>
        </div>
        <p className="ds-muted">{t('demo.tokenBodyHelp')}</p>
      </section>

      <section className="ds-section" aria-labelledby="buttons-heading">
        <h2 id="buttons-heading">{t('demo.sectionButtons')}</h2>
        <div className="ds-row">
          <Button onClick={() => setNotice(t('demo.primaryButtonNotice'))}>
            {t('actions.continue')}
          </Button>
          <Button variant="secondary" onClick={() => setNotice(t('demo.secondaryButtonNotice'))}>
            {t('actions.viewDetails')}
          </Button>
          <Button variant="danger" onClick={() => setDialogOpen(true)}>
            {t('demo.removeSample')}
          </Button>
          <Button disabled aria-describedby="disabled-button-help">
            {t('actions.unavailable')}
          </Button>
        </div>
        <p className="ds-help" id="disabled-button-help">
          {t('demo.unavailableHelp')}
        </p>
        <div className="ds-row">
          <IconLabel icon="✓" label={t('demo.ready')} />
          <IconLabel icon="!" label={t('demo.attention')} />
        </div>
        {notice ? (
          <p className="ds-feedback" role="status" aria-live="polite">
            {notice}
          </p>
        ) : null}
      </section>

      <section className="ds-section" aria-labelledby="inputs-heading">
        <h2 id="inputs-heading">{t('demo.sectionInputs')}</h2>
        <div className="ds-grid">
          <TextInput
            id="preview-product-name"
            label={t('fields.productName')}
            value={productName}
            onChange={(event) => setProductName(event.currentTarget.value)}
            helperText={t('help.productName')}
            placeholder={t('demo.productPlaceholder')}
          />
          <TextInput
            id="preview-phone-error"
            label={t('fields.phoneNumber')}
            value=""
            readOnly
            error={t('validation.phoneNumber')}
          />
          <QuantityStepper
            label={t('demo.sampleQuantity')}
            locale={locale}
            accessibilityLabels={{
              increase: t('accessibility.increaseQuantity'),
              decrease: t('accessibility.decreaseQuantity'),
            }}
            value={quantity}
            onValueChange={setQuantity}
            min={1}
            max={10}
            unitLabel={t('demo.packUnit')}
          />
        </div>
      </section>

      <section className="ds-section" aria-labelledby="product-heading">
        <h2 id="product-heading">{t('demo.sectionProductStatus')}</h2>
        <div className="ds-grid">
          <ProductCard
            {...designSystemProductPreview}
            name={t('demo.sampleProductName')}
            description={t('demo.sampleProductDescription')}
            priceLabel={t('demo.priceExample')}
            imagePlaceholderAlt={t('demo.photoPlaceholderAlt')}
            imagePlaceholderCaption={t('demo.photoPlaceholder')}
            status={<StatusBadge label={t('demo.previewAvailability')} tone="success" />}
          />
          <div className="ds-stack">
            <StatusBadge label={t('orderStatus.ready')} tone="success" />
            <StatusBadge label={t('demo.pendingStatus')} tone="warning" />
            <StatusBadge label={t('demo.failedStatus')} tone="danger" />
            <StatusBadge label={t('demo.unknownStatus')} tone="neutral" />
          </div>
        </div>
      </section>

      <section className="ds-section" aria-labelledby="pickup-heading">
        <h2 id="pickup-heading">{t('demo.sectionPickup')}</h2>
        <PickupSelector
          idPrefix="preview-pickup"
          value={pickup}
          onChange={setPickup}
          labels={{
            window: t('fields.pickupWindow'),
            date: t('fields.pickupDate'),
            startTime: t('fields.pickupStartTime'),
            endTime: t('fields.pickupEndTime'),
          }}
        />
      </section>

      <section className="ds-section" aria-labelledby="feedback-heading">
        <h2 id="feedback-heading">{t('demo.sectionStates')}</h2>
        <div className="ds-grid">
          <LoadingState label={t('demo.loadingLabel')} />
          <EmptyState
            title={t('demo.emptyTitle')}
            description={t('demo.emptyDescription')}
            action={
              <Button variant="secondary" onClick={() => setNotice(t('demo.emptyActionNotice'))}>
                {t('demo.emptyAction')}
              </Button>
            }
          />
          <ErrorState
            title={t('demo.errorTitle')}
            message={t('demo.errorMessage')}
            retryLabel={t('actions.retry')}
            onRetry={() => setNotice(t('demo.retryNotice'))}
          />
        </div>
      </section>

      <ConfirmationDialog
        open={dialogOpen}
        title={t('demo.dialogTitle')}
        description={t('demo.dialogDescription')}
        confirmLabel={t('demo.dialogConfirm')}
        onConfirm={() => {
          setDialogOpen(false);
          setNotice(t('demo.dialogNotice'));
        }}
        onCancel={() => setDialogOpen(false)}
      />
    </main>
  );
}
