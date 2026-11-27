# Bharosa Latest — Install + GitHub push

GitHub `https://github.com/bharosa-dev/bharosa` last commits were around **Sep 2026**.
This package is the code to put on disk **and** push so GitHub is current.

## Where to unzip

Unzip into your existing project folder (overwrite same paths):

```
C:\Users\hp\bharosa\
```

Example:

1. Download `bharosa-latest.zip`
2. Extract
3. Copy **contents** of `bharosa-latest\` into `C:\Users\hp\bharosa\`
   - Replace `App.tsx`, `lib\`, `screens\`, `components\`, `eas.json`
   - Keep your `.env`, `app.json`, `assets\`, `package.json` unless you intentionally change them
4. Create folder `sql\` and keep the SQL files

## Supabase SQL (required for meds + faster search)

In Supabase → SQL Editor, run in order:

1. `sql/001_indexes_and_search.sql`
2. `sql/002_medicines.sql`

Your existing `create_my_document` RPC and documents RLS must already exist.

## Install deps

```powershell
cd C:\Users\hp\bharosa
npx expo install @react-native-async-storage/async-storage expo-image-picker expo-document-picker
npx expo start -c
```

## What’s included (agents excluded)

1. Speed: AsyncStorage cache, debounced patterns, one-tap photo add
2. Home: Search / Add / Home action bar
3. Search: client filter + synonyms (e.g. washing → washer / laundry)
4. Medicine: add, pause, taken, delete, today counts (notifications need EAS build)
5. Family + share (same as before)
6. eas.json for APK preview builds

## GitHub commands (fix the 2-month gap)

```powershell
cd C:\Users\hp\bharosa

git remote -v
# should show: origin  https://github.com/bharosa-dev/bharosa.git

git status
git add App.tsx eas.json lib screens components sql
git add -u

# never commit secrets
git status
# if .env appears:  git reset HEAD .env

git commit -m "Latest: speed cache, search synonyms, Home Search/Add, medicines module"

git pull origin main --rebase
# if conflicts: fix files, then git add . && git rebase --continue

git push origin main
```

If push is rejected and you are **sure** local is the source of truth:

```powershell
git push origin main --force
```

Only force-push if you understand it overwrites remote history.

## Verify on GitHub

Open: https://github.com/bharosa-dev/bharosa/commits/main  
You should see today’s commit within a minute of a successful push.

## If Expo Go still does not load

```powershell
cd C:\Users\hp\bharosa
Remove-Item -Recurse -Force .expo -ErrorAction SilentlyContinue
npx expo start -c
```

Copy the **first red error line** if it fails again.
