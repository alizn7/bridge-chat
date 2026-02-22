# Fonts

The UI uses the open-source **Vazirmatn** font, self-hosted here so the app has
no external CDN dependency (important on restricted / offline networks).

The font binaries are intentionally **not** committed to keep the repo small.
The app falls back to the system sans-serif stack if they are missing, so it
still renders correctly without them.

To bundle the real font, drop these files into this folder:

```
Vazir.woff2
Vazir.woff
Vazir-Bold.woff2
Vazir-Bold.woff
```

Download: https://github.com/rastikerdar/vazirmatn (SIL OFL 1.1 licensed)
