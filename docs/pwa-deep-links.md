# PWA and deep links

## Installability

Next.js serves `app/manifest.ts` at `/manifest.webmanifest` with app name, theme
color, start URL and 192/512 SVG icons. The public service worker caches only
the offline shell and `/_next/static/`, `/icons/` assets. It never caches
auth, orders, account, staff/owner, chat, payments or API responses.

Private routes are excluded from service-worker navigation caching and set
`x-robots-tag: noindex,nofollow,noarchive`.

## Android App Links

Place `/.well-known/assetlinks.json` on the production HTTPS domain:

```json
[
  {
    "relation": ["delegate_permission/common.handle_all_urls"],
    "target": {
      "namespace": "android_app",
      "package_name": "YOUR_ANDROID_APPLICATION_ID",
      "sha256_cert_fingerprints": ["YOUR_PLAY_SIGNING_SHA256"]
    }
  }
]
```

Associate paths `/orders/`, `/connect/` and `/products/` in the Android intent
filters. Private deep links must reauthenticate before showing order/conversation
data.

## Apple Universal Links

Place `/.well-known/apple-app-site-association` on the production HTTPS domain:

```json
{
  "applinks": {
    "details": [
      {
        "appIDs": ["YOUR_TEAM_ID.com.yourcompany.maramaralu"],
        "components": [
          { "/": "/orders/*", "?": {}, "comment": "Private order details" },
          { "/": "/connect/*", "?": {}, "comment": "Private conversations" },
          { "/": "/products/*", "?": {}, "comment": "Public product pages" }
        ]
      }
    ]
  }
}
```

Add the associated domain entitlement
`applinks:YOUR_PRODUCTION_DOMAIN` to the Expo iOS build. Supabase Auth and Expo
deep-link schemes must also allow the private redirect routes.
