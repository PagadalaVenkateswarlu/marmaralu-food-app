'use client';

import { useState } from 'react';
import type { FormEvent } from 'react';
import { useTranslation } from 'react-i18next';

import { parseRupeesToPaise } from '@maramaralu/domain';
import type { ProductCategory } from '@maramaralu/domain';
import { saveCatalogProduct } from '@maramaralu/supabase';
import type { InventoryProduct } from '@maramaralu/supabase';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@maramaralu/supabase';

import { Button, TextInput } from '../../components/ui';

interface SellingUnitDraft {
  id?: string;
  code: string;
  name: string;
  baseQuantityPerUnit: string;
  priceRupees: string;
  isActive: boolean;
}

interface CatalogProductEditorProps {
  client: SupabaseClient<Database>;
  shopId: string;
  categories: ProductCategory[];
  product?: InventoryProduct;
  onSaved: () => void;
  onCancel: () => void;
}

function formatRupeesInput(amountPaise: number): string {
  const rupees = Math.floor(amountPaise / 100);
  const paise = String(amountPaise % 100).padStart(2, '0');
  return `${rupees}.${paise}`;
}

function initialUnits(product: InventoryProduct | undefined) {
  if (product) {
    return product.product.sellingUnits.map((unit) => ({
      id: unit.id,
      code: unit.code,
      name: unit.name,
      baseQuantityPerUnit: String(unit.baseQuantityPerUnit),
      priceRupees: formatRupeesInput(unit.pricePaise),
      isActive: unit.isActive ?? true,
    }));
  }
  return [
    {
      code: 'g',
      name: '1 g',
      baseQuantityPerUnit: '1',
      priceRupees: '0.00',
      isActive: true,
    },
  ];
}

export function CatalogProductEditor({
  client,
  shopId,
  categories,
  product,
  onSaved,
  onCancel,
}: CatalogProductEditorProps) {
  const { t } = useTranslation();
  const idPrefix = product?.product.id ?? 'new';
  const [name, setName] = useState(product?.product.name ?? '');
  const [description, setDescription] = useState(product?.product.description ?? '');
  const [categoryId, setCategoryId] = useState(product?.product.categoryId ?? '');
  const [baseUnit, setBaseUnit] = useState<'gram' | 'piece'>(product?.product.baseUnit ?? 'gram');
  const [minimum, setMinimum] = useState(String(product?.product.minOrderQuantityBase ?? 1));
  const [maximum, setMaximum] = useState(
    product?.product.maxOrderQuantityBase === null ||
      product?.product.maxOrderQuantityBase === undefined
      ? ''
      : String(product.product.maxOrderQuantityBase),
  );
  const [threshold, setThreshold] = useState(String(product?.product.lowStockThresholdBase ?? 1));
  const [isAvailable, setIsAvailable] = useState(product?.product.isAvailable ?? true);
  const [stockTracked, setStockTracked] = useState(product?.product.stockTracked ?? true);
  const [units, setUnits] = useState<SellingUnitDraft[]>(() => initialUnits(product));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) return;
    setSaving(true);
    setError(null);
    try {
      await saveCatalogProduct(client, {
        shopId,
        ...(product ? { productId: product.product.id } : {}),
        categoryId: categoryId || null,
        name,
        ...(description.trim() ? { description } : {}),
        ...(product ? { localizedContent: product.product.localizedContent } : {}),
        ...(product?.product.imageUrl ? { imageUrl: product.product.imageUrl } : {}),
        baseUnit,
        minOrderQuantityBase: Number(minimum),
        ...(maximum.trim() ? { maxOrderQuantityBase: Number(maximum) } : {}),
        lowStockThresholdBase: Number(threshold),
        isAvailable,
        stockTracked,
        sellingUnits: units.map((unit) => ({
          ...(unit.id ? { id: unit.id } : {}),
          code: unit.code,
          name: unit.name,
          ...(product?.product.sellingUnits.find((saved) => saved.id === unit.id)?.localizedNames
            ? {
                localizedNames: product.product.sellingUnits.find((saved) => saved.id === unit.id)
                  ?.localizedNames,
              }
            : {}),
          baseUnit,
          baseQuantityPerUnit: Number(unit.baseQuantityPerUnit),
          pricePaise: parseRupeesToPaise(unit.priceRupees),
          isActive: unit.isActive,
        })),
      });
      onSaved();
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : t('inventory.productSaveError'));
    } finally {
      setSaving(false);
    }
  }

  function updateUnit(index: number, patch: Partial<SellingUnitDraft>) {
    setUnits((current) =>
      current.map((unit, unitIndex) => (unitIndex === index ? { ...unit, ...patch } : unit)),
    );
  }

  return (
    <form className="ds-section ds-stack inventory-editor" onSubmit={(event) => void submit(event)}>
      <div className="inventory-section-heading">
        <h2>{product ? t('inventory.editProduct') : t('inventory.newProduct')}</h2>
        <Button type="button" variant="secondary" onClick={onCancel}>
          {t('actions.cancel')}
        </Button>
      </div>
      {error ? (
        <p className="ds-error" role="alert">
          {error}
        </p>
      ) : null}
      <div className="inventory-form-grid">
        <TextInput
          id={`${idPrefix}-product-name`}
          label={t('inventory.productName')}
          value={name}
          onChange={(event) => setName(event.currentTarget.value)}
          required
          maxLength={120}
        />
        <div className="ds-field">
          <label className="ds-label" htmlFor={`${idPrefix}-product-category`}>
            {t('inventory.category')}
          </label>
          <select
            id={`${idPrefix}-product-category`}
            className="ds-input"
            value={categoryId}
            onChange={(event) => setCategoryId(event.currentTarget.value)}
          >
            <option value="">{t('inventory.allCategories')}</option>
            {categories
              .filter((category) => category.isActive)
              .map((category) => (
                <option key={category.id} value={category.id}>
                  {category.name}
                </option>
              ))}
          </select>
        </div>
        <TextInput
          id={`${idPrefix}-product-description`}
          label={t('inventory.descriptionField')}
          value={description}
          onChange={(event) => setDescription(event.currentTarget.value)}
          maxLength={2000}
        />
        <div className="ds-field">
          <label className="ds-label" htmlFor={`${idPrefix}-base-unit`}>
            {t('inventory.baseUnit')}
          </label>
          <select
            id={`${idPrefix}-base-unit`}
            className="ds-input"
            value={baseUnit}
            disabled={Boolean(product)}
            onChange={(event) => {
              const nextBaseUnit = event.currentTarget.value === 'piece' ? 'piece' : 'gram';
              setBaseUnit(nextBaseUnit);
              if (!product && units.length === 1) {
                setUnits((current) =>
                  current.map((unit) => ({
                    ...unit,
                    code: nextBaseUnit === 'gram' ? 'g' : 'piece',
                    name: nextBaseUnit === 'gram' ? '1 g' : 'Piece',
                    baseQuantityPerUnit: '1',
                  })),
                );
              }
            }}
          >
            <option value="gram">{t('catalog.baseUnit.gram')}</option>
            <option value="piece">{t('catalog.baseUnit.piece')}</option>
          </select>
        </div>
        <TextInput
          id={`${idPrefix}-minimum`}
          label={t('inventory.minimumOrder')}
          type="number"
          min="0.000001"
          step="any"
          value={minimum}
          onChange={(event) => setMinimum(event.currentTarget.value)}
          required
        />
        <TextInput
          id={`${idPrefix}-maximum`}
          label={t('inventory.maximumOrder')}
          type="number"
          min="0.000001"
          step="any"
          value={maximum}
          onChange={(event) => setMaximum(event.currentTarget.value)}
        />
        <TextInput
          id={`${idPrefix}-threshold`}
          label={t('inventory.lowStockThreshold')}
          type="number"
          min="0.000001"
          step="any"
          value={threshold}
          onChange={(event) => setThreshold(event.currentTarget.value)}
          required
        />
      </div>
      <div className="inventory-check-row">
        <label>
          <input
            type="checkbox"
            checked={stockTracked}
            onChange={(event) => setStockTracked(event.currentTarget.checked)}
          />
          {t('inventory.stockTracked')}
        </label>
        <label>
          <input
            type="checkbox"
            checked={isAvailable}
            onChange={(event) => setIsAvailable(event.currentTarget.checked)}
          />
          {t('inventory.active')}
        </label>
      </div>
      <fieldset className="inventory-units">
        <legend>{t('inventory.sellingUnits')}</legend>
        {units.map((unit, index) => {
          const unitPrefix = `${idPrefix}-unit-${index}`;
          return (
            <div className="inventory-unit-row" key={unit.id ?? `${unitPrefix}-new`}>
              <TextInput
                id={`${unitPrefix}-code`}
                label={t('inventory.unitCode')}
                value={unit.code}
                onChange={(event) => updateUnit(index, { code: event.currentTarget.value })}
                required
                maxLength={20}
                disabled={Boolean(unit.id)}
              />
              <TextInput
                id={`${unitPrefix}-name`}
                label={t('inventory.unitName')}
                value={unit.name}
                onChange={(event) => updateUnit(index, { name: event.currentTarget.value })}
                required
                maxLength={60}
              />
              <TextInput
                id={`${unitPrefix}-factor`}
                label={t('inventory.baseQuantityPerUnit')}
                type="number"
                min="0.000001"
                step="any"
                value={unit.baseQuantityPerUnit}
                onChange={(event) =>
                  updateUnit(index, { baseQuantityPerUnit: event.currentTarget.value })
                }
                required
              />
              <TextInput
                id={`${unitPrefix}-price`}
                label={t('inventory.priceRupees')}
                type="text"
                inputMode="decimal"
                value={unit.priceRupees}
                onChange={(event) => updateUnit(index, { priceRupees: event.currentTarget.value })}
                required
              />
              <label className="inventory-unit-active">
                <input
                  type="checkbox"
                  checked={unit.isActive}
                  onChange={(event) => updateUnit(index, { isActive: event.currentTarget.checked })}
                />
                {t('inventory.active')}
              </label>
            </div>
          );
        })}
        <Button
          type="button"
          variant="secondary"
          onClick={() =>
            setUnits((current) => [
              ...current,
              {
                code: `unit_${current.length + 1}`,
                name: `Unit ${current.length + 1}`,
                baseQuantityPerUnit: '1',
                priceRupees: '0.00',
                isActive: true,
              },
            ])
          }
        >
          {t('inventory.addUnit')}
        </Button>
      </fieldset>
      <div className="ds-row">
        <Button type="submit" disabled={saving}>
          {saving ? t('inventory.savingProduct') : t('inventory.saveProduct')}
        </Button>
      </div>
    </form>
  );
}
