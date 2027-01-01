# Design system foundation

The web and native apps use separate, platform-appropriate components and token sets. Review their values together when changing shared brand colors:

- Web tokens: `apps/web/src/app/globals.css`
- Native tokens: `apps/mobile/src/theme/tokens.ts`
- Web components: `apps/web/src/components/ui`
- Native components: `apps/mobile/src/components/ui`
- Review pages: `/design-system` in each app

The web design pairs a calm, light workspace with premium violet, soft rose, amber, and blue accents; a warmer rose-and-violet alternative; and an ink-dark ocean theme with teal, aqua, amber, and coral highlights. Shared color, typography, surface, control, status, radius, and elevation tokens keep buttons, fields, navigation, tables, and cards coordinated across themes. Small headings and labels use a compact scale while primary page headings remain responsive and legible. Dashboard metrics use restrained theme-aware accent colors to distinguish categories without relying on color alone. The demo workspace uses a single neutral canvas, a low-contrast rounded outer frame, restrained borders, and soft elevation to give each page a clear hierarchy without sacrificing compactness. Page-specific titles and descriptions share the persistent utility bar with theme and account controls, updating with page selection rather than occupying a separate header card. An unboxed business clock displays date and time to the second; its adjacent accessible timezone selector defaults to `Asia/Kolkata` and updates the clock for the chosen timezone. Shared buttons and fields use tighter padding while retaining accessible minimum target heights; dashboard navigation and cards follow the same compact spacing. The sidebar can collapse to give content more room, its navigation scrolls vertically when needed, and wide tables expose horizontal scrolling only when their content needs it. On desktop, the sidebar stays full-height and the footer aligns beneath the content column; both stack at narrow widths. Dashboard cards use compact, consistent padding, theme-aware tints, subtle borders, and restrained elevation; preference fields are grouped without extra nested card chrome. The order calendar pairs a bounded month grid with the selected day’s order summary and a small, original calendar illustration, stacking the sections on narrow screens. The compact theme control retains an accessible name without a redundant visible label. Customer reviews add an accessible, data-driven rating breakdown and structured review cards. App-store badges sit in the lower-left footer beside the shop description and use the real Apple and Google Play brand marks; they remain preview-only until public listings are available, explaining that downloads are not yet published instead of linking to placeholder destinations. Theme and language choices are saved on the device. Controls have visible or screen-reader-only labels, visible focus states, and non-color status cues. Native text respects system font scaling, and web layouts reflow for narrow screens and browser zoom.

The preview routes use explicitly separated sample values from `apps/web/src/app/design-system/demo-data.ts` and `apps/mobile/src/demo/design-system-data.ts`. The business demo dashboard derives its totals from its locally stored sample orders and updates those totals when demo orders or payments change; it is not connected to production order data.

## Product imagery

Product cards use a neutral, accessible photo-unavailable state until a shop
provides a reviewed product photo. Production product records should reference
shop-owned, approved images and provide accurate alternative text; do not use
generic serving photos as a product or packaging claim. The homepage editorial
photos are illustrative only and their Creative Commons attribution is in
`apps/web/public/images/storefront/ATTRIBUTION.txt`.
