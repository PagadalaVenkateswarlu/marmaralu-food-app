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
      <View style={styles.placeholderIcon}>
        <View style={styles.placeholderLens} />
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
    backgroundColor: '#f4f3ee',
  },
  placeholderIcon: {
    width: 44,
    height: 34,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: '#a9b0a9',
    borderRadius: 6,
  },
  placeholderLens: {
    width: 13,
    height: 13,
    borderWidth: 1.5,
    borderColor: '#a9b0a9',
    borderRadius: radii.pill,
  },
  placeholderCaption: {
    color: colors.muted,
    fontSize: typography.small,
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
