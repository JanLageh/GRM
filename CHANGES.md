# Change Log — Files Added / Modified

Everything changed while connecting the **GRM-Frontend** (Expo / React Native) to the **GRM-Backend** (ASP.NET Core 9 + PostgreSQL) and adding the **mobile version**.
Paths are relative to the repository root (`GRM-1/`).

> `SystemContext.tsx` has since been refactored further (e.g. real user/cart state, image URLs). Sections below describe what was changed at the time and which behaviour it provides.

---

## 1. Mobile version (latest change)

The app already runs on Android/iOS through Expo. This change makes it *usable* on a phone: auto-detected backend URL, persistent login on device, mobile navigation and touch-friendly controls.

### Added
| File | Purpose |
| :--- | :--- |
| `GRM-Frontend/services/storage.ts` | Cross-platform storage. **Web** → `localStorage` (sync). **Mobile** → `@react-native-async-storage/async-storage`, mirrored in an in-memory cache so existing synchronous reads keep working. Exposes `hydrateStorage(keys)`, `storageGet(key)`, `storageSet(key, value)`. |

### Modified
| File | What changed |
| :--- | :--- |
| `GRM-Frontend/package.json` / `package-lock.json` | Upgraded to **Expo SDK 58** (`expo ^58.1.0`, `expo-router ~58.0.33`, `react 19.3.0`, `react-native 0.88.1`, `typescript ~6.0.3`, `@types/react ~19.3.0`) for compatibility with the current **Expo Go** mobile app, and added `@react-native-async-storage/async-storage` (`2.2.0`). |
| `GRM-Frontend/services/grmApi.ts` | `API_BASE_URL` is now resolved per platform by `resolveApiBaseUrl()`: (1) `EXPO_PUBLIC_API_URL` override → (2) web: `http://localhost:5133` → (3) phone/Expo Go: the **same LAN IP as the Metro dev server** (from `expo-constants` `hostUri`) on port `5133` → (4) Android emulator fallback `http://10.0.2.2:5133`. Before, a phone tried to call its *own* `localhost`. |
| `GRM-Frontend/context/SystemContext.tsx` | `readGuestCart / writeGuestCart / readStoredToken / writeStoredToken` now use `services/storage.ts` instead of raw `localStorage` (which does not exist on native). On startup the session-restore effect first awaits `hydrateStorage([AUTH_TOKEN_KEY, GUEST_CART_KEY])`, then (mobile only) re-loads the guest cart, then restores the JWT session via `GET /api/auth/me`. Result: login and guest cart survive app restarts on the phone. |
| `GRM-Frontend/components/ui.tsx` | Added `useMobile()` hook (`width < 640`). `Screen` uses smaller padding, extra bottom padding and `keyboardShouldPersistTaps="handled"` on mobile; `H1` shrinks to 22px; `Btn` has a 44px min touch target; `Field` inputs are 44px high with 16px font (prevents iOS zoom) and `minWidth` 120; `Kpi` card tightened; `Modal` content is scrollable and capped at 90% height so forms fit above the keyboard. |
| `GRM-Frontend/components/TopBar.tsx` | Rewritten with two layouts. **Mobile:** compact header (logo, API status dot, cart, ☰ button) and a slide-down menu listing the role's navigation, the API pill and Log in / Log out. **Desktop/tablet:** same as before, but the nav strip is now a horizontal `ScrollView` so it never wraps awkwardly. Role switcher stays removed. |
| `GRM-Frontend/app/_layout.tsx` | `SafeAreaView` now also respects the **bottom** inset on native (home-indicator / gesture bar). Floating "?" About button is smaller (44px) and closer to the corner on mobile. |
| `GRM-Frontend/app.json` | Added `ios.bundleIdentifier` and `android.package` (`ph.garrys.ims`), `android.softwareKeyboardLayoutMode: "resize"`, `orientation: "default"` (portrait + landscape), and removed deprecated `newArchEnabled` (New Architecture is built-in on SDK 58). |
| `GRM-Backend/GRM_Backend/Properties/launchSettings.json` | New launch profile **`mobile`** binding `http://0.0.0.0:5133` so a phone on the same Wi-Fi can reach the API. |

### How to run on a phone
1. Phone and PC on the **same Wi-Fi**. Allow port `5133` through Windows Firewall.
2. Backend (listens on all interfaces):
   ```powershell
   cd GRM-Backend\GRM_Backend
   dotnet run --launch-profile mobile
   ```
3. Frontend:
   ```powershell
   cd GRM-Frontend
   npx expo start
   ```
   Scan the QR code with **Expo Go** (Android/iOS) — or press `a` for an Android emulator.
4. If auto-detection picks the wrong IP, create `GRM-Frontend/.env` with `EXPO_PUBLIC_API_URL=http://<your-pc-ip>:5133`.

> Release (non-Expo-Go) Android builds block plain `http://`; use HTTPS or a dev build with cleartext enabled for production.

---

## 2. Expo SDK 58 Alignment & Dependency Resolution

| File | Change |
| :--- | :--- |
| `GRM-Frontend/package.json` | Aligned all dependencies and devDependencies to **Expo SDK 58** (`expo ^58.1.0`, `expo-router ~58.0.33`, `react 19.3.0`, `react-native 0.88.1`, `@types/react ~19.3.0`, `typescript ~6.0.3`) so the project runs cleanly in the latest **Expo Go** mobile client as well as web. |
| `GRM-Frontend/app.json` | Removed deprecated `"newArchEnabled"` property (New Architecture is always enabled in SDK 58). |
| `GRM-Frontend/package-lock.json` | Cleared old SDK 52 lockfile/`node_modules` and regenerated a clean, deduplicated SDK 58 lockfile (`npx expo-doctor`: **20/20 checks passed**). |

Tip: always use `npx expo install <pkg>` so versions match the SDK.

---

## 3. Role switcher removed / real login only

| File | Change |
| :--- | :--- |
| `GRM-Frontend/components/TopBar.tsx` | Removed the Guest/Customer/Staff/Admin pill switcher. Role comes only from the logged-in account. |
| `GRM-Frontend/context/SystemContext.tsx` | Removed `switchRole`, hard-coded `BACKEND_ROLE_CREDENTIALS`, the seeded local users and the silent "log in as role" helpers. |
| `GRM-Frontend/app/login.tsx` | Removed the "Seeded Accounts (tap to fill)" card. `login()` is async, calls `POST /api/auth/login`, shows real backend errors, shows a "Signing in…" state and routes by the **role returned by the API** (Admin → `/admin`, Staff → `/staff`, Customer → `/cart`). |
| `GRM-Frontend/app/register.tsx` | Async `register()` → `POST /api/auth/register` then login; surfaces validation/409 errors. |

---

## 4. Backend ↔ Frontend connection (PostgreSQL)

| File | Change |
| :--- | :--- |
| `GRM-Frontend/services/grmApi.ts` | JWT persisted; typed clients added for `orders` (checkout, walk-in, status, cancel), `invoices`, `suppliers`, `requisitions`, `purchaseOrders`, `settings`, `users`, `contact`, bundle cart endpoints (`/api/cart/bundles`) and `reports`. |
| `GRM-Frontend/context/SystemContext.tsx` | Session restored from stored JWT (`/api/auth/me`). Catalog, bundles, settings, suppliers and users (admin) synced from the backend. `checkout` ensures the backend cart matches before `POST /api/orders`; `cancelOrder` calls `POST /api/orders/{id}/cancel` (backend restocks); `advanceOrder` calls `PATCH /api/orders/{id}/status`; `setMaxDiscount`, `saveSupplier`, `saveUser`, `toggleUser`, `submitInquiry` call their endpoints. |
| `GRM-Backend/GRM_Backend/appsettings.json` | PostgreSQL connection string (`Host=localhost;Port=5432;Database=GRM;Username=postgres;Password=…`). Keep your real password local. |
| `GRM-Backend/GRM_Backend/obj/Debug/net9.0/staticwebassets.development.json` | Stale build artifact with another developer's Linux path caused `DirectoryNotFoundException` on startup. `bin/` + `obj/` deleted; run `git rm --cached` on that file so it is no longer tracked. |

Seed accounts created by the backend on first start (`Program.cs`): `admin@grm.local / Admin123!`, `staff@grm.local / Staff123!`, `customer@grm.local / Customer123!`.

---

## 5. UI changes

| File | Change |
| :--- | :--- |
| `GRM-Frontend/app/_layout.tsx` | Added `FloatingAboutButton` — a round **"?"** button (bottom-right) linking to `/about`; hidden on `/about` and when printing. |
| `GRM-Frontend/components/TopBar.tsx` | Removed "About & Contact" from the Guest nav (now the floating button). Removed **POS** from the Admin nav. |
| `GRM-Frontend/app/staff/pos.tsx` | Wrapped in `<Guard roles={['Staff']}>` — Admin cannot sell. |
| `GRM-Frontend/app/cart.tsx` | Admin sees "Admin accounts do not record walk-in or cart sales" with a Dashboard button instead of "Open POS". |
| `GRM-Frontend/components/ui.tsx` | `Badge` falls back to the `neutral` tone for unknown tones (fixed the "undefined is not iterable" crash). |

---

## 6. Reports — Weekly / Monthly / Yearly

| File | Change |
| :--- | :--- |
| `GRM-Frontend/app/admin/reports.tsx` | Rewritten. Period chips **Weekly (7 days) / Monthly (30 days) / Yearly (12 months) / All Time**; date-range badge; **Print Report** (web). Data comes from `GET /api/reports/sales?from&to` when the backend is online, with a local fallback. Shows KPIs (net sales, collected, unpaid, voided, inventory value, quotation conversion), a **period breakdown** (daily / weekly / monthly buckets with totals), sales by channel, revenue by status, best sellers, slow/dead stock and inventory valuation. |
| `GRM-Frontend/services/grmApi.ts` | `reports.sales(from?, to?)` and `ApiSalesReportDto`. |

---

## 7. Notes / things to know
- `Persistent login` on web uses `localStorage`; on mobile it uses AsyncStorage (section 1).
- Run `npx tsc -p GRM-Frontend/tsconfig.json --noEmit` — currently passes with 0 errors.
- Not yet verified on a physical device in this session (no emulator available to the tooling); please test login, catalog, cart/checkout and the ☰ menu on your phone.
