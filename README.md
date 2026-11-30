# Chengetai (working name)

A phone app and website where people in Zimbabwe can compare and buy motor insurance and
renew their ZINARA and ZBC radio licences, from any insurer.

- **Plan:** [PLAN.md](PLAN.md)
- **Clickable prototype:** [prototype/index.html](prototype/index.html)
- **Try the real app:** [docs/TRY-IT.md](docs/TRY-IT.md)

## What's where

| Folder | What it is |
|---|---|
| `mobile/` | The app. One codebase (Expo / React Native) for Android, iPhone and the website. |
| `mobile/brand.json` | The app's name and contact numbers. Change the name here only. |
| `mobile/src/app/` | One file per screen. |
| `supabase/setup.sql` | The database: tables, privacy rules and the forgot-password steps. Paste into Supabase's SQL Editor. |
| `supabase/local-test/` | Scripts that test the database and app on a developer's machine. |
| `.github/workflows/` | Automatic checks on every change, and publishing the website to GitHub Pages. |

## For developers

```
cd mobile
npm install
npx expo start        # then scan the QR code with Expo Go, or press w for the website
npm run typecheck
npm test
```

The app reads the database address from `mobile/.env` (`EXPO_PUBLIC_SUPABASE_URL` and
`EXPO_PUBLIC_SUPABASE_KEY`, the publishable key).
