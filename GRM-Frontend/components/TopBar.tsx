import React, { useState } from 'react';
import { View, Text, Pressable, ScrollView } from 'react-native';
import { useRouter, usePathname } from 'expo-router';
import { Feather } from '@expo/vector-icons';
import { useSystem, Role } from '../context/SystemContext';
import { C, noPrint, useMobile } from './ui';

const NAV: Record<Role, [string, string][]> = {
  Guest: [['Home', '/'], ['Catalog', '/catalog'], ['Cart', '/cart']],
  Customer: [['Home', '/'], ['Catalog', '/catalog'], ['Cart', '/cart'], ['Quotations', '/customer/quotations'], ['Orders & Invoices', '/customer/orders'], ['Profile', '/customer/profile']],
  Staff: [['Dashboard', '/staff'], ['Walk-In POS', '/staff/pos'], ['Quotations', '/staff/quotations'], ['Orders & Invoices', '/staff/orders'], ['Stock Log', '/staff/stock'], ['Purchasing', '/staff/purchasing'], ['Catalog', '/catalog']],
  Admin: [['Dashboard', '/admin'], ['Products', '/admin/catalog'], ['Pricing', '/admin/pricing'], ['Purchasing', '/admin/purchasing'], ['Inventory & Invoices', '/admin/inventory'], ['People', '/admin/people'], ['Reports', '/admin/reports'], ['Quotations', '/staff/quotations'], ['Orders', '/staff/orders']],
};
const HOME: Record<Role, string> = { Guest: '/', Customer: '/', Staff: '/staff', Admin: '/admin' };

export default function TopBar() {
  const { role, user, cart, notice, logout, apiOnline, syncWithBackend, flash } = useSystem();
  const router = useRouter();
  const path = usePathname();
  const mobile = useMobile();
  const [menuOpen, setMenuOpen] = useState(false);
  const count = cart.reduce((a, i) => a + i.qty, 0);

  const go = (p: string) => { setMenuOpen(false); router.push(p as any); };
  const isActive = (p: string) =>
    p === '/' ? path === '/' : path === p || (p !== '/staff' && p !== '/admin' && path.startsWith(p + '/'));

  const syncApi = async () => {
    const ok = await syncWithBackend();
    flash(ok ? 'Synced with GRM-Backend' : 'GRM-Backend offline', ok ? 'ok' : 'err');
  };

  const apiPill = (compact?: boolean) => (
    <Pressable
      onPress={syncApi}
      accessibilityLabel={apiOnline ? 'API connected' : 'API offline'}
      style={{
        flexDirection: 'row', alignItems: 'center', gap: 6,
        backgroundColor: apiOnline ? '#ECFDF5' : '#FEF2F2',
        borderWidth: 1, borderColor: apiOnline ? '#A7F3D0' : '#FECACA',
        borderRadius: 999, paddingHorizontal: compact ? 8 : 10, paddingVertical: 5, alignSelf: 'flex-start',
      }}
    >
      <View style={{ width: 7, height: 7, borderRadius: 4, backgroundColor: apiOnline ? C.ok : C.err }} />
      {compact ? null : (
        <Text style={{ fontSize: 11, fontWeight: '700', color: apiOnline ? '#065F46' : '#991B1B' }}>
          {apiOnline ? 'API: Connected' : 'API: Offline'}
        </Text>
      )}
    </Pressable>
  );

  const cartBtn = (role === 'Guest' || role === 'Customer') && (
    <Pressable
      onPress={() => go('/cart')}
      accessibilityLabel="Cart"
      style={{ flexDirection: 'row', gap: 6, alignItems: 'center', borderWidth: 1, borderColor: C.line, borderRadius: 999, paddingHorizontal: 11, paddingVertical: 6, minHeight: 34 }}
    >
      <Feather name="shopping-cart" size={14} color={C.ink} />
      <Text style={{ fontWeight: '700', fontSize: 12 }}>{count}</Text>
    </Pressable>
  );

  const logoutBtn = user ? (
    <Pressable
      onPress={async () => { setMenuOpen(false); await logout(); router.replace('/'); }}
      style={{ borderWidth: 1, borderColor: C.ink, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 6, minHeight: 34, justifyContent: 'center' }}
    >
      <Text style={{ fontSize: 12, fontWeight: '700' }}>{user.name.split(' ')[0]} · Log out</Text>
    </Pressable>
  ) : (
    <Pressable
      onPress={() => go('/login')}
      style={{ backgroundColor: C.ink, borderRadius: 999, paddingHorizontal: 14, paddingVertical: 7, minHeight: 34, justifyContent: 'center' }}
    >
      <Text style={{ fontSize: 12, fontWeight: '700', color: '#fff' }}>Log in / Register</Text>
    </Pressable>
  );

  const logo = (
    <Pressable onPress={() => go(HOME[role])} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, flexShrink: 1 }}>
      <View style={{ width: 32, height: 32, borderRadius: 7, backgroundColor: C.ink, alignItems: 'center', justifyContent: 'center' }}>
        <Feather name="lock" size={15} color="#fff" />
      </View>
      <View style={{ flexShrink: 1 }}>
        <Text numberOfLines={1} style={{ fontWeight: '800', fontSize: 15, color: C.ink }}>Garry's Smartlock & Solar</Text>
        {mobile ? null : <Text style={{ fontSize: 10, color: C.mute, fontWeight: '600' }}>Inventory Management System · Lapu-Lapu City</Text>}
      </View>
    </Pressable>
  );

  const noticeBar = notice && (
    <View testID="notice" style={{ backgroundColor: notice.tone === 'ok' ? '#ECFDF5' : '#FEF2F2', borderTopWidth: 1, borderTopColor: notice.tone === 'ok' ? '#A7F3D0' : '#FECACA', paddingHorizontal: 16, paddingVertical: 9 }}>
      <Text style={{ color: notice.tone === 'ok' ? '#065F46' : '#991B1B', fontWeight: '600', fontSize: 13 }}>{notice.tone === 'ok' ? '✓ ' : '⚠ '}{notice.msg}</Text>
    </View>
  );

  /* ============================ MOBILE LAYOUT ============================ */
  if (mobile) {
    return (
      <View {...noPrint} style={{ backgroundColor: C.white, borderBottomWidth: 1, borderBottomColor: C.line, zIndex: 20 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, paddingHorizontal: 12, paddingVertical: 8 }}>
          {logo}
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            {apiPill(true)}
            {cartBtn}
            <Pressable
              onPress={() => setMenuOpen((o) => !o)}
              accessibilityRole="button"
              accessibilityLabel="Toggle navigation menu"
              testID="mobile-menu-btn"
              style={{ width: 38, height: 38, borderRadius: 8, borderWidth: 1, borderColor: C.line, alignItems: 'center', justifyContent: 'center' }}
            >
              <Feather name={menuOpen ? 'x' : 'menu'} size={20} color={C.ink} />
            </Pressable>
          </View>
        </View>

        {menuOpen && (
          <View style={{ borderTopWidth: 1, borderTopColor: C.line, backgroundColor: C.white, maxHeight: 420 }}>
            <ScrollView contentContainerStyle={{ padding: 8, gap: 2 }}>
              {NAV[role].map(([label, p]) => {
                const active = isActive(p);
                return (
                  <Pressable
                    key={p + label}
                    onPress={() => go(p)}
                    style={{ paddingHorizontal: 14, paddingVertical: 13, borderRadius: 8, backgroundColor: active ? C.bg : 'transparent' }}
                  >
                    <Text style={{ fontSize: 15, fontWeight: active ? '800' : '500', color: active ? C.ink : C.mute }}>{label}</Text>
                  </Pressable>
                );
              })}
              <View style={{ height: 1, backgroundColor: C.line, marginVertical: 8 }} />
              <View style={{ paddingHorizontal: 8, paddingBottom: 6, gap: 10, alignItems: 'flex-start' }}>
                {apiPill(false)}
                {logoutBtn}
              </View>
            </ScrollView>
          </View>
        )}
        {noticeBar}
      </View>
    );
  }

  /* ============================ DESKTOP / TABLET LAYOUT ============================ */
  return (
    <View {...noPrint} style={{ backgroundColor: C.white, borderBottomWidth: 1, borderBottomColor: C.line, zIndex: 20 }}>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 10, paddingHorizontal: 16, paddingVertical: 10 }}>
        {logo}
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          {apiPill(false)}
          {cartBtn}
          {logoutBtn}
        </View>
      </View>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ borderTopWidth: 1, borderTopColor: C.line, backgroundColor: C.bg }} contentContainerStyle={{ paddingHorizontal: 12, gap: 2 }}>
        {NAV[role].map(([label, p]) => {
          const active = isActive(p);
          return (
            <Pressable key={p + label} onPress={() => go(p)} style={{ paddingHorizontal: 11, paddingVertical: 9, borderBottomWidth: 2, borderBottomColor: active ? C.ink : 'transparent' }}>
              <Text style={{ fontSize: 13, fontWeight: active ? '700' : '500', color: active ? C.ink : C.mute }}>{label}</Text>
            </Pressable>
          );
        })}
      </ScrollView>

      {noticeBar}
    </View>
  );
}
