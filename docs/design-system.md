# Design system foundation

The web and native apps use separate, platform-appropriate components. Their token values are kept aligned:

- Web tokens: `apps/web/src/app/globals.css`
- Native tokens: `apps/mobile/src/theme/tokens.ts`
- Web components: `apps/web/src/components/ui`
- Native components: `apps/mobile/src/components/ui`
- Review pages: `/design-system` in each app

The design uses deep green for primary actions, warm yellow as an accent, off-white backgrounds, dark readable text, visible focus states, and 48 px/3 rem minimum touch targets. Controls have visible labels, accessible names, and non-color status cues. Native text respects system font scaling, and web layouts reflow for narrow screens and browser zoom.

The preview routes use explicitly separated sample values from `apps/web/src/app/design-system/demo-data.ts` and `apps/mobile/src/demo/design-system-data.ts`. They are not product, inventory, order, or price data and must not be used by production views.

## Product image placeholders

The web product card uses `apps/web/public/images/puffed-rice-placeholder.svg` when no product image is supplied. Replace it with the shop's reviewed product photo, and pass an accurate alternative text through the `image` prop. The mobile product card draws a temporary illustration when no `image` prop is supplied; replace it by passing a URI and descriptive accessibility label. Do not treat either placeholder as a real product photograph.
