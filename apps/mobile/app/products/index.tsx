import { Link } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  FlatList,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import type { ListRenderItem } from 'react-native';

import {
  getLocalizedCategoryName,
  getLocalizedProductContent,
  getLocalizedSellingUnitName,
} from '@maramaralu/domain';
import type { ProductCategory } from '@maramaralu/domain';
import { getCatalogCategories, getCatalogPage } from '@maramaralu/supabase';
import type { CatalogPage as CatalogPageData, CatalogProduct } from '@maramaralu/supabase';
import { formatLocaleCurrency } from '@maramaralu/i18n';

import { CatalogueAvailability } from '../../src/components/catalogue-availability';
import {
  Button,
  EmptyState,
  ErrorState,
  LoadingState,
  ProductCard,
  TextInputField,
} from '../../src/components/ui';
import { getMobileSupabaseClient } from '../../src/lib/supabase/client';
import { useLanguage } from '../../src/i18n/language-provider';
import { useShopSelection } from '../../src/shop/shop-selection-provider';
import { colors, spacing, typography } from '../../src/theme/tokens';

export default function ProductsScreen() {
  const { t } = useTranslation();
  const { locale } = useLanguage();
  const {
    shops,
    selectedShopId,
    isLoading: storesLoading,
    error: storesError,
    selectShop,
  } = useShopSelection();
  const [shopId, setShopId] = useState<string | null>(null);
  const [categories, setCategories] = useState<ProductCategory[]>([]);
  const [catalog, setCatalog] = useState<CatalogPageData | null>(null);
  const [categoryId, setCategoryId] = useState('');
  const [search, setSearch] = useState('');
  const [appliedSearch, setAppliedSearch] = useState('');
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [retry, setRetry] = useState(0);
  const requestRef = useRef(0);

  useEffect(() => {
    try {
      setShopId(selectedShopId);
      setError(
        storesError ??
          (!selectedShopId && !storesLoading ? t('catalog.shopNotConfigured') : null),
      );
      setLoading(storesLoading || Boolean(selectedShopId));
    } catch (initError) {
      setError(initError instanceof Error ? initError.message : t('validation.generic'));
      setLoading(false);
    }
  }, [selectedShopId, storesError, storesLoading, t]);

  useEffect(() => {
    if (!shopId) return;
    let active = true;
    void getCatalogCategories(getMobileSupabaseClient(), shopId)
      .then((result) => {
        if (active) setCategories(result);
      })
      .catch((loadError: unknown) => {
        if (active)
          setError(loadError instanceof Error ? loadError.message : t('validation.generic'));
      });
    return () => {
      active = false;
    };
  }, [shopId, retry, t]);

  const loadProducts = useCallback(async () => {
    if (!shopId) return;
    const requestNumber = ++requestRef.current;
    setLoading(true);
    setError(null);
    try {
      const result = await getCatalogPage(getMobileSupabaseClient(), {
        shopId,
        locale,
        ...(appliedSearch ? { search: appliedSearch } : {}),
        ...(categoryId ? { categoryId } : {}),
        page,
        pageSize: 18,
      });
      if (requestNumber === requestRef.current) setCatalog(result);
    } catch (loadError) {
      if (requestNumber === requestRef.current) {
        setCatalog(null);
        setError(loadError instanceof Error ? loadError.message : t('validation.generic'));
      }
    } finally {
      if (requestNumber === requestRef.current) setLoading(false);
    }
  }, [appliedSearch, categoryId, locale, page, shopId, t]);

  useEffect(() => {
    void loadProducts();
    return () => {
      requestRef.current += 1;
    };
  }, [loadProducts, retry]);

  const renderProduct: ListRenderItem<CatalogProduct> = ({ item }) => {
    const label = getLocalizedProductContent(item.product, locale);
    const lowestUnit = item.product.sellingUnits.reduce((lowest, unit) =>
      unit.pricePaise < lowest.pricePaise ? unit : lowest,
    );
    return (
      <Link href={`/products/${item.product.id}`} asChild>
        <Pressable
          accessibilityRole="link"
          accessibilityLabel={`${t('catalog.viewProduct')}: ${label.name}`}
          style={({ pressed }) => [styles.productLink, pressed && styles.pressed]}
        >
          <ProductCard
            name={label.name}
            description={label.description}
            image={
              item.product.imageUrl
                ? { uri: item.product.imageUrl, accessibilityLabel: label.name }
                : undefined
            }
            imagePlaceholderAccessibilityLabel={t('catalog.imageUnavailable')}
            imagePlaceholderCaption={t('catalog.imageUnavailable')}
            priceLabel={`${getLocalizedSellingUnitName(lowestUnit, locale)} · ${formatLocaleCurrency(lowestUnit.pricePaise, locale)}`}
          />
          <View style={styles.productMeta}>
            {item.category ? (
              <Text style={styles.categoryName}>
                {getLocalizedCategoryName(item.category, locale)}
              </Text>
            ) : null}
            <CatalogueAvailability
              availability={item.availability}
              labels={{
                available: t('catalog.status.available'),
                lowStock: t('catalog.status.lowStock'),
                outOfStock: t('catalog.status.outOfStock'),
                untracked: t('catalog.status.untracked'),
                unknown: t('catalog.status.unknown'),
              }}
            />
          </View>
        </Pressable>
      </Link>
    );
  };

  const header = (
    <View style={styles.header}>
      <Text style={styles.eyebrow}>{t('app.welcome')}</Text>
      <Text accessibilityRole="header" style={styles.heading}>
        {t('catalog.title')}
      </Text>
      {shops.length > 1 ? (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.categories}
          accessibilityLabel={t('tenant.chooseShop')}
        >
          {shops.map((shop) => (
            <Pressable
              key={shop.id}
              accessibilityRole="button"
              accessibilityState={{ selected: selectedShopId === shop.id }}
              onPress={() => {
                selectShop(shop.id);
                setPage(1);
              }}
              style={[
                styles.categoryButton,
                selectedShopId === shop.id && styles.categorySelected,
              ]}
            >
              <Text style={styles.categoryButtonText}>
                {shop.city ? `${shop.name} · ${shop.city}` : shop.name}
              </Text>
            </Pressable>
          ))}
        </ScrollView>
      ) : null}
      <TextInputField
        label={t('catalog.search')}
        value={search}
        onChangeText={setSearch}
        returnKeyType="search"
        onSubmitEditing={() => {
          setAppliedSearch(search.trim());
          setPage(1);
        }}
        accessibilityHint={t('catalog.searchHelp')}
      />
      <Button
        label={t('catalog.search')}
        onPress={() => {
          setAppliedSearch(search.trim());
          setPage(1);
        }}
      />
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.categories}
      >
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ selected: !categoryId }}
          onPress={() => {
            setCategoryId('');
            setPage(1);
          }}
          style={[styles.categoryButton, !categoryId && styles.categorySelected]}
        >
          <Text style={styles.categoryButtonText}>{t('catalog.allCategories')}</Text>
        </Pressable>
        {categories.map((category) => (
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ selected: category.id === categoryId }}
            key={category.id}
            onPress={() => {
              setCategoryId(category.id);
              setPage(1);
            }}
            style={[styles.categoryButton, category.id === categoryId && styles.categorySelected]}
          >
            <Text style={styles.categoryButtonText}>
              {getLocalizedCategoryName(category, locale)}
            </Text>
          </Pressable>
        ))}
      </ScrollView>
    </View>
  );

  return (
    <FlatList
      data={catalog?.products ?? []}
      keyExtractor={(item) => item.product.id}
      renderItem={renderProduct}
      ListHeaderComponent={header}
      ListEmptyComponent={
        loading ? (
          <LoadingState label={t('catalog.loading')} />
        ) : error ? (
          <ErrorState
            title={t('catalog.errorTitle')}
            message={error}
            retryLabel={t('catalog.retry')}
            onRetry={() => setRetry((value) => value + 1)}
          />
        ) : (
          <EmptyState title={t('catalog.noProducts')} description={t('catalog.noProductsHelp')} />
        )
      }
      ListFooterComponent={
        catalog && catalog.products.length > 0 ? (
          <View style={styles.pagination}>
            <Button
              label={t('catalog.previousPage')}
              variant="secondary"
              disabled={page <= 1 || loading}
              onPress={() => setPage((value) => Math.max(1, value - 1))}
            />
            <Text style={styles.pageNumber}>
              {t('catalog.page')} {page}
            </Text>
            <Button
              label={t('catalog.nextPage')}
              variant="secondary"
              disabled={!catalog.hasMore || loading}
              onPress={() => setPage((value) => value + 1)}
            />
          </View>
        ) : undefined
      }
      contentContainerStyle={styles.page}
      refreshControl={
        <RefreshControl
          refreshing={loading}
          onRefresh={() => setRetry((value) => value + 1)}
          tintColor={colors.primary}
        />
      }
      accessibilityLabel={t('catalog.title')}
    />
  );
}

const styles = StyleSheet.create({
  page: {
    flexGrow: 1,
    gap: spacing.md,
    padding: spacing.md,
    backgroundColor: colors.background,
  },
  header: {
    gap: spacing.md,
    paddingBottom: spacing.sm,
  },
  eyebrow: {
    color: colors.primaryStrong,
    fontSize: typography.small,
    fontWeight: '700',
  },
  heading: {
    color: colors.text,
    fontSize: typography.heading,
    fontWeight: '700',
  },
  categories: {
    gap: spacing.sm,
    paddingVertical: spacing.xs,
  },
  categoryButton: {
    minHeight: 48,
    justifyContent: 'center',
    paddingHorizontal: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 999,
    backgroundColor: colors.surface,
  },
  categorySelected: {
    borderColor: colors.primary,
    backgroundColor: colors.successSurface,
  },
  categoryButtonText: {
    color: colors.text,
    fontSize: typography.body,
    fontWeight: '700',
  },
  productLink: {
    gap: spacing.sm,
    marginBottom: spacing.md,
    alignSelf: 'center',
    width: '100%',
    maxWidth: 480,
  },
  productMeta: {
    gap: spacing.sm,
  },
  categoryName: {
    color: colors.muted,
    fontSize: typography.small,
  },
  pagination: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.lg,
  },
  pageNumber: {
    color: colors.text,
    fontSize: typography.body,
    fontWeight: '700',
  },
  pressed: {
    opacity: 0.8,
  },
});
