# Bharosa v5 — vault-only (review fixes applied)

## What changed vs previous builds
- Medicine **removed from UI** (out of scope)
- Family / sharing / tokens **removed from this build**
- Offline file download **disabled** (no PIN yet)
- Owner-only RLS + secure `create_my_document` + storage policies in migrations
- Hard delete (row + storage object)
- Date picker (DD/MM/YYYY display)
- 3 tabs only: Home, Vault, Account
- Human error messages
- Strings in `i18n/en.ts`
- Helper score labeled as non-certified
- Local notification attempt for expiry (real device build)

## Unzip
Copy into `C:\Users\hp\bharosa\` overwriting App.tsx, lib, screens, components, i18n, supabase.

## Supabase (preferred: fresh project for pilot)
SQL Editor run in order:
1. `supabase/migrations/20261129_001_vault_core.sql`
2. `supabase/migrations/20261129_002_storage.sql`
3. Optionally run selects in `003_verify_checks.sql`

Auth: enable email confirmation in Supabase if you want it; set password min length in dashboard.

## Deps
```powershell
cd C:\Users\hp\bharosa
npx expo install @react-native-async-storage/async-storage expo-image-picker expo-document-picker @react-native-community/datetimepicker expo-notifications
npx expo start -c
```

## GitHub (source of truth — do this first)
```powershell
cd C:\Users\hp\bharosa
git add App.tsx lib screens components i18n supabase SCOPE.md INSTALL.md
git commit -m "v5 vault-only: secure RLS, no meds/sharing, date picker, hard delete"
git pull origin main --rebase
git push origin main
```

## EAS dev build (recommended over Expo Go)
```powershell
eas build -p android --profile development
```

## Manual security tests
1. User A adds document + file
2. User B must not see A's rows or open A's storage path
3. Delete removes DB row and storage object
