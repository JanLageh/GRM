# Codebase Audit & Detailed Line-by-Line Change Log

Full audit of **GRM-Backend** (ASP.NET Core 9.0 + PostgreSQL) and **GRM-Frontend** (Expo SDK 58 / React Native / TypeScript).  
Every function in `SystemContext.tsx`, `grmApi.ts`, all frontend screens/components, and backend controllers/configuration was checked for bugs, security/validation gaps, and mobile compatibility.

---

## Summary of Verification
- **Backend Build (`dotnet build GRM-Backend/GRM_Backend/GRM_Backend.csproj --no-restore`):** Passed (`0 Warnings, 0 Errors`).
- **Frontend TypeScript (`tsc -p GRM-Frontend/tsconfig.json --noEmit`):** Passed (`0 Errors`).
- **Async/Await & API Route Audit:** Verified all 40+ screen `.ok` call sites properly `await` async `SystemContext` functions, and all `grmApi.ts` endpoints (including `POST /api/auth/change-password` and `DELETE /api/purchase-orders/{id}`) match live routes in `GRM-Backend/GRM_Backend/Controllers/`.

---

## Detailed Line-by-Line Changes

### 1. `GRM-Backend/GRM_Backend/Program.cs` (Lines 95–108)
**Issue:**
1. `new Uri(origin)` threw an unhandled `UriFormatException` if a request sent a malformed or `"null"` `Origin` header.
2. `.IsLoopback` rejected private LAN origins (e.g. `http://192.168.1.64:8081`), blocking mobile/LAN browser testing when using `--launch-profile mobile`.

**Before (Lines 95–102):**
```csharp
// CORS: allow the Expo web frontend (Metro dev server) to call this API from the browser
builder.Services.AddCors(options =>
{
    options.AddPolicy("Frontend", policy => policy
        .SetIsOriginAllowed(origin => new Uri(origin).IsLoopback) // http://localhost:* / 127.0.0.1:*
        .AllowAnyHeader()
        .AllowAnyMethod());
});
```

**After (Lines 95–108):**
```csharp
// CORS: allow Expo web & mobile LAN dev clients to call this API
builder.Services.AddCors(options =>
{
    options.AddPolicy("Frontend", policy => policy
        .SetIsOriginAllowed(origin =>
        {
            if (!Uri.TryCreate(origin, UriKind.Absolute, out var uri)) return false;
            if (uri.IsLoopback) return true;
            var host = uri.Host;
            return host.StartsWith("192.168.") || host.StartsWith("10.") || host.StartsWith("100.") || host.StartsWith("172.");
        })
        .AllowAnyHeader()
        .AllowAnyMethod());
});
```

---

### 2. `GRM-Frontend/app/admin/inventory.tsx` (Lines 35–42)
**Issue:**
Clicking **Apply Adjustment** with an empty stock count field evaluated `Number("") === 0`, which could silently overwrite a variant's PostgreSQL stock count to `0` by accident.

**Before (Line 35):**
```tsx
const go = async () => { const r = await adjustStock({ variantId: vid, newCount: Number(count), reason }); if (r.ok) { flash('Stock adjusted & audited'); setReason(''); setCount(''); } else flash(r.error, 'err'); };
```

**After (Lines 35–42):**
```tsx
const go = async () => {
  if (count.trim() === '' || Number.isNaN(Number(count))) {
    flash('Enter a valid stock count', 'err');
    return;
  }
  const r = await adjustStock({ variantId: vid, newCount: Number(count), reason });
  if (r.ok) { flash('Stock adjusted & audited'); setReason(''); setCount(''); } else flash(r.error, 'err');
};
```

---

### 3. `GRM-Frontend/app/admin/catalog.tsx` (Lines 28–36 and Lines 87–96)
**Issue:**
Creating a new **Variant** or **Bundle** with an empty price field evaluated `Number("") === 0`, passing validation and creating a `₱0` product/bundle unintentionally.

**Before (Lines 28–31 — `ProductBlock.add`):**
```tsx
const add = async () => {
  const r = await saveVariant({ productId: p.id, name: nv.name, sku: nv.sku, price: Number(nv.price), stock: Number(nv.stock) || 0 });
  if (r.ok) { flash('Variant added'); setNv({ name: '', sku: '', price: '', stock: '0' }); } else flash(r.error, 'err');
};
```

**After (Lines 28–36 — `ProductBlock.add`):**
```tsx
const add = async () => {
  if (nv.price.trim() === '' || Number.isNaN(Number(nv.price))) {
    flash('Enter a valid price', 'err');
    return;
  }
  const r = await saveVariant({ productId: p.id, name: nv.name, sku: nv.sku, price: Number(nv.price), stock: Number(nv.stock) || 0 });
  if (r.ok) { flash('Variant added'); setNv({ name: '', sku: '', price: '', stock: '0' }); } else flash(r.error, 'err');
};
```

**Before (Lines 83–87 — `AdminCatalog.addB`):**
```tsx
const addB = async () => {
  const first = db.variants.find((v) => v.active);
  const r = await saveBundle({ name: nb.name, sku: nb.sku || 'BND-NEW', price: Number(nb.price), components: first ? [{ variantId: first.id, qty: 1 }] : [] });
  if (r.ok) { flash('Bundle created — edit its components below'); setNb({ name: '', sku: '', price: '' }); } else flash(r.error, 'err');
};
```

**After (Lines 87–96 — `AdminCatalog.addB`):**
```tsx
const addB = async () => {
  if (nb.price.trim() === '' || Number.isNaN(Number(nb.price))) {
    flash('Enter a valid bundle price', 'err');
    return;
  }
  const first = db.variants.find((v) => v.active);
  const r = await saveBundle({ name: nb.name, sku: nb.sku || 'BND-NEW', price: Number(nb.price), components: first ? [{ variantId: first.id, qty: 1 }] : [] });
  if (r.ok) { flash('Bundle created — edit its components below'); setNb({ name: '', sku: '', price: '' }); } else flash(r.error, 'err');
};
```

---

### 4. `GRM-Frontend/app/admin/people.tsx` (Lines 7, 22, and 24)
**Issues:**
1. The **Password** field for creating new Staff/Customer accounts lacked `secureTextEntry`, exposing typed passwords in plaintext.
2. The user table showed a **Deactivate** button on the Admin's own row.

**Before (Lines 7, 22, 24):**
```tsx
const { db, saveSupplier, saveUser, toggleUser, flash } = useSystem();
...
<Btn small kind="ghost" title={x.active ? 'Deactivate' : 'Activate'} onPress={() => act(toggleUser(x.id), `${x.name} ${x.active ? 'deactivated' : 'activated'}`)} />
...
<Field label="Password" value={u.password} onChangeText={(t) => setU({ ...u, password: t })} />
```

**After (Lines 7, 22, 24):**
```tsx
const { db, user, saveSupplier, saveUser, toggleUser, flash } = useSystem();
...
x.id === user?.id ? <Muted>Current user</Muted> : <Btn small kind="ghost" title={x.active ? 'Deactivate' : 'Activate'} onPress={() => act(toggleUser(x.id), `${x.name} ${x.active ? 'deactivated' : 'activated'}`)} />
...
<Field label="Password" value={u.password} onChangeText={(t) => setU({ ...u, password: t })} secureTextEntry />
```

---

### 5. `GRM-Frontend/app/staff/quotations.tsx` (Lines 79–91)
**Issue:**
The **New Quotation** modal rendered customer selector chips with raw internal IDs (`U-3`, `U-4`) instead of customer names.

**Before (Lines 79–86):**
```tsx
{customers.length === 0 ? (
  <Muted>No active Customer accounts found.</Muted>
) : (
  <>
    <Chips label="Customer" options={customers.map((c) => c.id) as readonly string[]} value={custId} onChange={setCustId} />
    <Muted>{customers.find((c) => c.id === custId)?.name ?? 'Select a customer'}</Muted>
  </>
)}
```

**After (Lines 79–91):**
```tsx
{customers.length === 0 ? (
  <Muted>No active Customer accounts found.</Muted>
) : (
  <View style={{ gap: 6 }}>
    <Muted style={{ fontWeight: '700' }}>CUSTOMER</Muted>
    <Row style={{ alignItems: 'center' }}>
      {customers.map((c) => (
        <Btn key={c.id} small kind={custId === c.id ? 'primary' : 'ghost'} title={c.name} onPress={() => setCustId(c.id)} />
      ))}
    </Row>
    <Muted>{customers.find((c) => c.id === custId)?.email ?? 'Select a customer'}</Muted>
  </View>
)}
```

---

### 6. `GRM-Frontend/app/invoice/[id].tsx` (Line 21) & `GRM-Frontend/app/admin/po/[id].tsx` (Lines 4, 16)
**Issue:**
The **Print / Export PDF** button was rendered on Android/iOS but executed `Platform.OS === 'web' && window.print()`, making it a dead button on mobile. Also removed unused `peso` import in `app/admin/po/[id].tsx`.

**Before (`app/invoice/[id].tsx` Line 21):**
```tsx
<NoPrint><Row><Btn title="Print / Export PDF" onPress={() => Platform.OS === 'web' && window.print()} testID="print" /><Btn kind="ghost" title="Back" onPress={() => router.back()} /></Row></NoPrint>
```

**After (`app/invoice/[id].tsx` Line 21):**
```tsx
<NoPrint><Row>{Platform.OS === 'web' && <Btn title="Print / Export PDF" onPress={() => window.print()} testID="print" />}<Btn kind="ghost" title="Back" onPress={() => router.back()} /></Row></NoPrint>
```

**Before (`app/admin/po/[id].tsx` Lines 4, 16):**
```tsx
import { useSystem, variantLabel, fmtDT, peso } from '../../../context/SystemContext';
...
<NoPrint><Row><Btn title="Print / Export PDF" onPress={() => Platform.OS === 'web' && window.print()} /><Btn kind="ghost" title="Back" onPress={() => router.back()} /></Row></NoPrint>
```

**After (`app/admin/po/[id].tsx` Lines 4, 16):**
```tsx
import { useSystem, variantLabel, fmtDT } from '../../../context/SystemContext';
...
<NoPrint><Row>{Platform.OS === 'web' && <Btn title="Print / Export PDF" onPress={() => window.print()} />}<Btn kind="ghost" title="Back" onPress={() => router.back()} /></Row></NoPrint>
```

---

### 7. `GRM-Frontend/app/index.tsx` (Lines 6, 11, 25–28, and removed Line 36)
**Issues:**
1. Leftover hardcoded `Demo logins — admin@grm.local / Admin123!...` footer was still visible on the Home screen.
2. Hero card used fixed desktop sizing (`fontSize: 40`, `padding: 28`), which looked oversized on narrow mobile phones.
3. Removed unused `H1` import.

**Before (Lines 6, 24–27, 36):**
```tsx
import { Screen, Btn, H1, H2, Muted, Row, C, Badge } from '../components/ui';
...
<View style={{ backgroundColor: C.white, borderWidth: 1, borderColor: C.line, borderRadius: 14, padding: 28, gap: 12 }}>
  <Badge text="MAHAYAHAY · BANKAL · LAPU-LAPU CITY" tone="ok" />
  <Text style={{ fontSize: 40, fontWeight: '800', color: C.ink, letterSpacing: -1.2 }}>Smart locks & solar, in stock and ready.</Text>
  <Muted style={{ fontSize: 15, maxWidth: 640 }}>
...
<Muted>Demo logins — admin@grm.local / Admin123! · staff@grm.local / Staff123! · customer@grm.local / Customer123!</Muted>
```

**After (Lines 6, 11, 25–28):**
```tsx
import { Screen, Btn, H2, Muted, Row, C, Badge, useMobile } from '../components/ui';
...
const mobile = useMobile();
...
<View style={{ backgroundColor: C.white, borderWidth: 1, borderColor: C.line, borderRadius: 14, padding: mobile ? 18 : 28, gap: 12 }}>
  <Badge text="MAHAYAHAY · BANKAL · LAPU-LAPU CITY" tone="ok" />
  <Text style={{ fontSize: mobile ? 28 : 40, fontWeight: '800', color: C.ink, letterSpacing: -1.0 }}>Smart locks & solar, in stock and ready.</Text>
  <Muted style={{ fontSize: mobile ? 14 : 15, maxWidth: 640 }}>
```
*(Demo logins footer removed.)*

---

### 8. `GRM-Frontend/components/Guard.tsx` (Line 16)
**Issue:**
403 access-denied text still instructed users to `"Use the Role Switcher above"`, which was previously removed.

**Before (Line 16):**
```tsx
You are browsing as <Muted style={{ fontWeight: '700' }}>{role}</Muted>. This area requires: {roles.join(' or ')}. Use the Role Switcher above or log in with the proper account (JWT role claim is checked on every route and API call).
```

**After (Line 16):**
```tsx
You are browsing as <Muted style={{ fontWeight: '700' }}>{role}</Muted>. This area requires: {roles.join(' or ')}. Please log in with an authorized account (JWT role claim is checked on every route and API call).
```

---

### 9. `GRM-Frontend/tsconfig.json` (Line 5)
**Issue:**
React Native 0.88 (Expo SDK 58) exposes types via `package.json` `"exports"` (`types_generated/index.d.ts`), which requires `"moduleResolution": "bundler"`. Adding it explicitly ensures IDE TypeScript servers resolve `react-native` types cleanly alongside `expo/tsconfig.base`.

**Added (Line 5):**
```json
"moduleResolution": "bundler",
```
