import React, { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'expo-router';
import { useSystem, peso, variantLabel, velocityOf, thresholdOf, isLow } from '../../context/SystemContext';
import { grmApi, ApiSalesReportDto } from '../../services/grmApi';
import { Screen, H1, Card, Kpi, Row, Table, Btn, Muted, Chips, Badge } from '../../components/ui';

type SummaryPeriod = 'Weekly' | 'Monthly' | 'Yearly';
const SUMMARY_PERIODS: SummaryPeriod[] = ['Weekly', 'Monthly', 'Yearly'];

function isoDate(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function periodBounds(period: SummaryPeriod) {
  const now = new Date();
  const toDate = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999);
  const fromDate = new Date(toDate);
  if (period === 'Weekly') fromDate.setDate(fromDate.getDate() - 6);
  else if (period === 'Monthly') fromDate.setDate(fromDate.getDate() - 29);
  else fromDate.setFullYear(fromDate.getFullYear() - 1);
  fromDate.setHours(0, 0, 0, 0);
  return { fromDate, toDate, fromStr: isoDate(fromDate), toStr: isoDate(toDate) };
}

export default function AdminDashboard() {
  const { db, apiOnline, recalculateReorder, flash } = useSystem();
  const router = useRouter();
  const [period, setPeriod] = useState<SummaryPeriod>('Monthly');
  const [salesApi, setSalesApi] = useState<ApiSalesReportDto | null>(null);

  const bounds = useMemo(() => periodBounds(period), [period]);

  useEffect(() => {
    let cancelled = false;
    if (!apiOnline) {
      setSalesApi(null);
      return;
    }
    grmApi.reports
      .sales(bounds.fromStr, bounds.toStr)
      .then((res) => {
        if (!cancelled) setSalesApi(res);
      })
      .catch(() => {
        if (!cancelled) setSalesApi(null);
      });
    return () => {
      cancelled = true;
    };
  }, [apiOnline, bounds.fromStr, bounds.toStr, db.orders.length, db.invoices.length]);

  const inPeriod = (iso?: string | null) => {
    if (!iso) return false;
    const t = new Date(iso).getTime();
    return t >= bounds.fromDate.getTime() && t <= bounds.toDate.getTime();
  };

  const revenue = db.invoices.filter((i) => i.status === 'Paid').reduce((a, i) => a + i.amount, 0);
  const active = db.orders.filter((o) => o.status === 'Pending' || o.status === 'Processing').length;
  const reqs = db.requisitions.filter((r) => r.status === 'Pending').length;
  const drafts = db.pos.filter((p) => p.status === 'Draft').length;
  const low = db.variants.filter((v) => v.active && isLow(v));

  const periodOrders = db.orders.filter((o) => o.status !== 'Cancelled' && inPeriod(o.createdAt));
  const periodInvoices = db.invoices.filter((i) => inPeriod(i.issuedAt));
  const periodQuotes = db.quotations.filter((q) => q.status !== 'Requested' && inPeriod(q.createdAt));

  const netSales = salesApi ? Number(salesApi.netRevenue) : periodOrders.reduce((a, o) => a + o.total, 0);
  const collected = salesApi
    ? Number(salesApi.collectedRevenue)
    : periodInvoices.filter((i) => i.status === 'Paid').reduce((a, i) => a + i.amount, 0);
  const unpaid = salesApi
    ? Number(salesApi.unpaidReceivables)
    : periodInvoices.filter((i) => i.status === 'Unpaid').reduce((a, i) => a + i.amount, 0);
  const inventoryVal = db.variants.reduce((a, v) => a + v.stock * v.price, 0);
  const acceptedQuotes = periodQuotes.filter((q) => q.status === 'Accepted' || q.status === 'Converted').length;
  const quoteRate = periodQuotes.length ? Math.round((acceptedQuotes / periodQuotes.length) * 100) : 0;

  const channelRows =
    salesApi && salesApi.byChannel.length > 0
      ? salesApi.byChannel.map((c) => [c.channel, String(c.orderCount), String(c.unitsSold), peso(Number(c.revenue))])
      : (['Online', 'WalkIn'] as const).map((ch) => {
          const list = periodOrders.filter((o) => o.channel === ch);
          const units = list.reduce((a, o) => a + o.lines.reduce((s, l) => s + l.qty, 0), 0);
          return [ch, String(list.length), String(units), peso(list.reduce((a, o) => a + o.total, 0))];
        });

  const recalc = async () => {
    const r = await recalculateReorder();
    flash(r.ok ? `Reorder recalculated (${r.data.draftPurchaseOrdersCreated} draft POs created)` : r.error, r.ok ? 'ok' : 'err');
  };

  return (
    <Screen>
      <Row style={{ justifyContent: 'space-between', alignItems: 'center' }}>
        <H1>Executive Dashboard</H1>
        <Btn small kind="ghost" title="Recalculate Reorder" onPress={recalc} />
      </Row>
      <Row style={{ alignItems: 'stretch' }}>
        <Kpi label="Total revenue (paid)" value={peso(revenue)} tone="ok" />
        <Kpi label="Active orders" value={String(active)} />
        <Kpi label="Pending requisitions" value={String(reqs)} />
        <Kpi label="Draft POs" value={String(drafts)} />
        <Kpi label="Low-stock alerts" value={String(low.length)} tone={low.length ? 'err' : undefined} />
      </Row>

      <Card
        title={`Report Summary (${period})`}
        right={
          <Row style={{ alignItems: 'center' }}>
            <Badge text={`${bounds.fromStr} → ${bounds.toStr}`} tone="neutral" />
            <Btn small title="Full Reports →" onPress={() => router.push('/admin/reports')} />
          </Row>
        }
      >
        <Row style={{ justifyContent: 'space-between', alignItems: 'center' }}>
          <Chips options={SUMMARY_PERIODS} value={period} onChange={setPeriod} />
          <Muted>{salesApi ? 'Live · PostgreSQL' : 'Local summary'}</Muted>
        </Row>
        <Row style={{ alignItems: 'stretch' }}>
          <Kpi label={`${period} Net Sales`} value={peso(netSales)} tone="ok" />
          <Kpi label="Collected" value={peso(collected)} tone="ok" />
          <Kpi label="Unpaid receivables" value={peso(unpaid)} />
          <Kpi label="Inventory value" value={peso(inventoryVal)} />
          <Kpi label="Quote conversion" value={`${quoteRate}% (${acceptedQuotes}/${periodQuotes.length})`} />
        </Row>
        <Table head={['Channel', 'Orders', 'Units sold', 'Net sales']} widths={[1.5, 0.8, 1, 1.3]} rows={channelRows} />
      </Card>

      <Card title="Low-stock alerts" right={<Btn small title="Review Draft POs" onPress={() => router.push('/admin/purchasing')} />}>
        {low.length === 0 ? (
          <Muted>No variants at or below reorder threshold.</Muted>
        ) : (
          <Table
            head={['Variant', 'SKU', 'Stock', 'Velocity', 'Reorder at']}
            widths={[2.2, 1, 0.6, 1, 1]}
            rows={low.map((v) => [variantLabel(db, v), v.sku, String(v.stock), velocityOf(v).toFixed(2) + '/day', String(thresholdOf(v))])}
          />
        )}
      </Card>
    </Screen>
  );
}
