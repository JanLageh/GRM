import React, { useEffect, useState } from 'react';
import { View } from 'react-native';
import { useRouter } from 'expo-router';
import { useSystem, peso, totals, Payment } from '../context/SystemContext';
import { Screen, Card, H1, Muted, T, Btn, Row, Chips, Field, Modal } from '../components/ui';

export default function Cart() {
  const { cart, listings, role, user, setCartQty, clearCart, requestQuotation, checkout, flash } = useSystem();
  const router = useRouter();
  const [auth, setAuth] = useState(false);
  const [installerModal, setInstallerModal] = useState(false);
  const [installerNotes, setInstallerNotes] = useState('');
  const [placing, setPlacing] = useState(false);
  const [note, setNote] = useState('');
  const [pay, setPay] = useState<Payment>('Cash on Delivery');
  const [addr, setAddr] = useState(user?.address ?? '');
  useEffect(() => {
    if (user?.address && !addr) setAddr(user.address);
  }, [user?.address]);
  const lines = cart.map((c) => ({ c, l: listings.find((x) => x.kind === c.kind && x.id === c.refId) }));
  const t = totals(lines.map(({ c, l }) => ({ unitPrice: l?.price ?? 0, qty: c.qty })), 0);
  const installerFee = Math.round(t.total * 0.1 * 100) / 100;
  const totalWithInstaller = t.total + installerFee;

  if (role === 'Staff') return <Screen max={600}><Card><H1>Cart</H1><Muted>Staff accounts record sales through the Walk-In POS and Quotation Builder.</Muted><Btn title="Open POS" onPress={() => router.push('/staff/pos')} /></Card></Screen>;
  if (role === 'Admin') return <Screen max={600}><Card><H1>Cart</H1><Muted>Admin accounts do not record walk-in or cart sales.</Muted><Btn title="Back to Dashboard" onPress={() => router.push('/admin')} /></Card></Screen>;

  const guard = (fn: () => void) => () => (role === 'Guest' ? setAuth(true) : fn());
  const doQuote = async () => { const r = await requestQuotation(note); if (r.ok) { flash('Quotation request submitted to Staff'); router.push('/customer/quotations'); } else flash(r.error, 'err'); };
  const promptCheckout = () => {
    if (!addr.trim()) {
      flash('Delivery address is required', 'err');
      return;
    }
    setInstallerModal(true);
  };
  const doCheckout = async (hireInstaller: boolean) => {
    setPlacing(true);
    try {
      const r = await checkout(pay, addr, { hireInstaller, installerNotes });
      if (r.ok) {
        setInstallerModal(false);
        setInstallerNotes('');
        flash(
          hireInstaller
            ? `Order ${r.data.id} placed (Pending · Installer requested)`
            : `Order ${r.data.id} placed (Pending)`
        );
        router.push('/customer/orders');
      } else {
        flash(r.error, 'err');
      }
    } finally {
      setPlacing(false);
    }
  };

  return (
    <Screen max={900}>
      <H1>{role === 'Guest' ? 'Temporary Session Cart' : 'My Saved Cart'}</H1>
      <Card>
        {lines.length === 0 ? <Muted>Your cart is empty. Visit the catalog to add items.</Muted> : null}
        {lines.map(({ c, l }) => (
          <Row key={c.kind + c.refId} style={{ justifyContent: 'space-between', alignItems: 'center', borderBottomWidth: 1, borderBottomColor: '#E5E7EB', paddingBottom: 10 }}>
            <View style={{ flex: 1, minWidth: 200 }}><T bold>{l?.name} — {l?.sub}</T><Muted>{l?.sku} · {peso(l?.price ?? 0)} · {l?.stock} in stock</Muted></View>
            <Row style={{ alignItems: 'center' }}>
              <Btn small kind="ghost" title="−" onPress={() => setCartQty(c.kind, c.refId, c.qty - 1)} />
              <T bold>{c.qty}</T>
              <Btn small kind="ghost" title="+" onPress={() => setCartQty(c.kind, c.refId, c.qty + 1)} />
              <T bold style={{ minWidth: 100, textAlign: 'right' }}>{peso((l?.price ?? 0) * c.qty)}</T>
            </Row>
          </Row>
        ))}
        <T bold style={{ textAlign: 'right', fontSize: 18 }}>Estimated total: {peso(t.total)}</T>
        {lines.length > 0 && <View style={{ alignSelf: 'flex-start' }}><Btn small kind="ghost" title="Clear cart" onPress={clearCart} /></View>}
      </Card>

      {lines.length > 0 && (
        <>
          <Card title="Request Quotation">
            <Muted>Send this list to Staff for a formal price quote (with possible discount and validity date).</Muted>
            <Field label="Note to Staff (optional)" value={note} onChangeText={setNote} />
            <View style={{ alignSelf: 'flex-start' }}><Btn title="Request Quotation" onPress={guard(doQuote)} testID="request-quote" /></View>
          </Card>
          <Card title="Checkout & Place Order">
            <Chips label="Offline payment method" options={['Cash on Delivery', 'Manual Bank Transfer'] as const} value={pay as any} onChange={(v) => setPay(v)} />
            <Field label="Delivery address" value={addr} onChangeText={setAddr} placeholder="Street, Barangay, City" testID="addr" />
            <Muted>{pay === 'Manual Bank Transfer' ? 'Staff will confirm your bank transfer manually and mark the invoice Paid.' : 'Pay in cash when the order is delivered.'}</Muted>
            <View style={{ alignSelf: 'flex-start' }}><Btn title="Proceed to Checkout" onPress={guard(promptCheckout)} testID="checkout" /></View>
          </Card>
        </>
      )}

      <Modal visible={installerModal} onClose={() => !placing && setInstallerModal(false)} title="Would you like to hire an installer?">
        <Muted>
          Our certified technicians can install your smart lock, solar panels, or battery system upon delivery. Installation is quoted at 10% of your total order price.
        </Muted>
        <View style={{ backgroundColor: '#F9FAFB', borderWidth: 1, borderColor: '#E5E7EB', borderRadius: 10, padding: 12, gap: 6 }}>
          <Row style={{ justifyContent: 'space-between' }}>
            <Muted>Order subtotal</Muted>
            <T>{peso(t.total)}</T>
          </Row>
          <Row style={{ justifyContent: 'space-between' }}>
            <Muted>Installation fee (10%)</Muted>
            <T bold style={{ color: '#065F46' }}>+{peso(installerFee)}</T>
          </Row>
          <View style={{ height: 1, backgroundColor: '#E5E7EB', marginVertical: 2 }} />
          <Row style={{ justifyContent: 'space-between' }}>
            <T bold>Total with installer</T>
            <T bold style={{ fontSize: 16 }}>{peso(totalWithInstaller)}</T>
          </Row>
        </View>
        <Field
          label="Installation notes / preferred date (optional)"
          value={installerNotes}
          onChangeText={setInstallerNotes}
          placeholder="e.g., Wood door / Concrete roof / Saturday morning"
          testID="installer-notes"
        />
        <Row>
          <Btn
            title={placing ? 'Placing order...' : `Yes, Hire Installer (+${peso(installerFee)})`}
            kind="ok"
            disabled={placing}
            onPress={() => doCheckout(true)}
            testID="checkout-with-installer"
          />
          <Btn
            title={`No, Delivery Only (${peso(t.total)})`}
            kind="ghost"
            disabled={placing}
            onPress={() => doCheckout(false)}
            testID="checkout-no-installer"
          />
          <Btn
            title="Cancel"
            kind="ghost"
            disabled={placing}
            onPress={() => setInstallerModal(false)}
          />
        </Row>
      </Modal>

      <Modal visible={auth} onClose={() => setAuth(false)} title="Sign in to continue">
        <Muted>Quotations and orders are tied to a Customer account. Please log in or register first — your cart will be kept.</Muted>
        <Row>
          <Btn title="Log In" onPress={() => { setAuth(false); router.push('/login'); }} testID="auth-login" />
          <Btn title="Register" kind="ghost" onPress={() => { setAuth(false); router.push('/register'); }} />
          <Btn title="Cancel" kind="ghost" onPress={() => setAuth(false)} />
        </Row>
      </Modal>
    </Screen>
  );
}

