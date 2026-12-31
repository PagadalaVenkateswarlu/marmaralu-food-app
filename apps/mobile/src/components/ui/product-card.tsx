import { Image, StyleSheet, Text, View } from 'react-native';

import { colors, radii, shadows, spacing, typography } from '../../theme/tokens';

export interface ProductCardProps {
  name: string;
  description?: string;
  priceLabel: string;
  image?: {
    uri: string;
    accessibilityLabel: string;
  };
  imagePlaceholderAccessibilityLabel: string;
  imagePlaceholderCaption: string;
  statusLabel?: string;
}

function ProductImagePlaceholder({
  accessibilityLabel,
  caption,
}: {
  accessibilityLabel: string;
  caption: string;
}) {
  return (
    <View
      accessible
      accessibilityRole="image"
      accessibilityLabel={accessibilityLabel}
      style={styles.placeholder}
    >
      <View style={styles.riceBowl}>
        <View style={styles.riceRow}>
          <View style={styles.riceGrain} />
          <View style={styles.riceGrain} />
          <View style={styles.riceGrain} />
          <View style={styles.riceGrain} />
          <View style={styles.riceGrain} />
        </View>
        <View style={styles.riceRow}>
          <View style={styles.riceGrain} />
          <View style={styles.riceGrain} />
          <View style={styles.riceGrain} />
          <View style={styles.riceGrain} />
        </View>
        <View style={styles.bowl}>
          <View style={styles.bowlRim} />
        </View>
      </View>
      <Text style={styles.placeholderCaption}>{caption}</Text>
    </View>
  );
}

export function ProductCard({
  name,
  description,
  priceLabel,
  image,
  imagePlaceholderAccessibilityLabel,
  imagePlaceholderCaption,
  statusLabel,
}: ProductCardProps) {
  return (
    <View style={styles.card}>
      {image ? (
        <Image
          source={{ uri: image.uri }}
          accessibilityLabel={image.accessibilityLabel}
          resizeMode="cover"
          style={styles.image}
        />
      ) : (
        <ProductImagePlaceholder
          accessibilityLabel={imagePlaceholderAccessibilityLabel}
          caption={imagePlaceholderCaption}
        />
      )}
      <View style={styles.content}>
        <Text style={styles.name}>{name}</Text>
        {description ? <Text style={styles.description}>{description}</Text> : null}
        <Text style={styles.price}>{priceLabel}</Text>
        {statusLabel ? <Text style={styles.status}>{statusLabel}</Text> : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    maxWidth: 420,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.medium,
    backgroundColor: colors.surface,
    ...shadows.card,
  },
  image: {
    width: '100%',
    aspectRatio: 4 / 3,
    backgroundColor: '#f0eadb',
  },
  placeholder: {
    aspectRatio: 4 / 3,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    backgroundColor: '#f3ead4',
  },
  riceBowl: {
    width: '70%',
    height: '70%',
    alignItems: 'center',
    justifyContent: 'flex-end',
    paddingBottom: spacing.md,
    borderRadius: radii.pill,
    backgroundColor: '#e2c991',
  },
  riceRow: {
    zIndex: 1,
    flexDirection: 'row',
    gap: spacing.xs,
    marginBottom: spacing.xs,
  },
  riceGrain: {
    width: 26,
    height: 15,
    borderWidth: 1,
    borderColor: '#d7c89f',
    borderRadius: radii.pill,
    backgroundColor: '#fffdf7',
  },
  bowl: {
    position: 'absolute',
    bottom: 12,
    width: '78%',
    height: '37%',
    alignItems: 'center',
    borderBottomRightRadius: radii.large,
    borderBottomLeftRadius: radii.large,
    backgroundColor: colors.primary,
  },
  bowlRim: {
    width: '100%',
    height: 12,
    borderRadius: radii.pill,
    backgroundColor: colors.primaryStrong,
  },
  placeholderCaption: {
    position: 'absolute',
    right: spacing.sm,
    bottom: spacing.sm,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    borderRadius: radii.pill,
    backgroundColor: colors.surface,
    color: colors.text,
    fontSize: 12,
  },
  content: {
    gap: spacing.sm,
    padding: spacing.md,
  },
  name: {
    color: colors.text,
    fontSize: typography.subheading,
    fontWeight: '700',
  },
  description: {
    color: colors.muted,
    fontSize: typography.body,
  },
  price: {
    color: colors.text,
    fontSize: typography.subheading,
    fontWeight: '700',
  },
  status: {
    color: colors.primaryStrong,
    fontSize: typography.small,
    fontWeight: '700',
  },
});
