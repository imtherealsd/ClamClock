# CalmClock logo assets

The source artwork is [assets/calmclock-logo-1024.png](../assets/calmclock-logo-1024.png). The build script derives the platform assets from it with the same centered artwork and padding:

- `icons/icon-512.png` — upload this file as the Google Play store listing icon.
- `icons/icon-192.png` — PWA install icon.
- `apple-touch-icon.png` — iOS home-screen icon.
- Android `mipmap-*` files — launcher sizes generated during `npm run generate-icons`.

The Play Console icon is a 512×512 32-bit PNG and is kept below the 1 MB upload limit. The artwork stays inside an approximately 80% safe area so Play and launcher masks do not crop the clock mark. The logo contains no text, badges, prices, or store-ranking claims.

Google Play uses a separate feature graphic for the store listing (`1024×500`), generated at [`docs/feature-graphic.png`](feature-graphic.png).
