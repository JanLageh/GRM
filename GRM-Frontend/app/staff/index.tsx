import React, { useEffect, useState } from 'react';
import { useSystem, peso, velocityOf, thresholdOf, variantLabel, isLow } from '../../context/SystemContext';
import { grmApi, ApiDailySummaryReportDto } from '../../services/grmApi';
import { Screen, H1, Card, Kpi, Row, Table, Badge, Muted } from '../../components/ui';

export const isToday = (iso: string) => new Date(iso).toDateString() === new Date().toDateString();

export default function StaffDashboard() {
  const { db, apiOnline } = useSystem();
  const [todayApi, setTodayApi] = useState<ApiDailySummaryReportDto | null>(null);

  useEffect(() => {
    let cancelled = false;
    if (!apiOnline) {
      setTodayApi(null);
      return;
    }
    grmApi.reports
      .today()
      .then((res) => {
        if (!cancelled) setTodayApi(res);
      })
      .catch(() => {
        if (!cancelled) setTodayApi(null);
      });
    return () => {
      cancelled = true;
    };
  }, [apiOnline, db.orders.length, db.invoices.length]);

  const todayAll = db.orders.filter((o) => isToday(o.createdAt));
  const today = todayAll.filter((o) => o.status !== 'Cancelled');
  const onlineToday = today.filter((o) => o.channel === 'Online');
  const walkInToday = today.filter((o) => o.channel === 'WalkIn');
  const paidTodayLocal = db.invoices
    .filter((i) => i.status === 'Paid' && i.paidAt && isToday(i.paidAt))
    .reduce((a, i) => a + i.amount, 0);
  const unitsTodayLocal = today.reduce((a, o) => a + o.lines.reduce((s, l) => s + l.qty, 0), 0);

  const totalSalesToday = todayApi ? Number(todayApi.totalSales) : today.reduce((a, o) => a + o.total, 0);
  const ordersTodayCount = todayApi ? todayApi.ordersCount : today.length;
  const onlineCount = todayApi ? todayApi.onlineOrdersCount : onlineToday.length;
  const onlineTotal = todayApi ? Number(todayApi.onlineSalesTotal) : onlineToday.reduce((a, o) => a + o.total, 0);
  const walkInCount = todayApi ? todayApi.walkInOrdersCount : walkInToday.length;
  const walkInTotal = todayApi ? Number(todayApi.walkInSalesTotal) : walkInToday.reduce((a, o) => a + o.total, 0);
  const unitsSoldToday = todayApi ? todayApi.unitsSold : unitsTodayLocal;
  const paymentsCollected = todayApi ? Number(todayApi.paymentsCollectedToday) : paidTodayLocal;

  const statusRows =
    todayApi && todayApi.byStatus.length > 0
      ? todayApi.byStatus.map((s) => [s.status, String(s.orderCount), peso(Number(s.totalAmount))])
      : (['Pending', 'Processing', 'Completed', 'Cancelled'] as const).map((st) => {
          const list = todayAll.filter((o) => o.status === st);
          return [st, String(list.length), peso(list.reduce((a, o) => a + o.total, 0))];
        });

  const low = db.variants.filter((v) => v.active && isLow(v));
  const rows = (vs: typeof db.variants) =>
    vs.map((v) => [
      variantLabel(db, v),
      v.sku,
      String(v.stock),
      velocityOf(v).toFixed(2) + '/day',
      String(thresholdOf(v)),
      isLow(v) ? <Badge text="LOW" tone="warn" /> : <Badge text="OK" tone="ok" />,
    ]);

  return (
    <Screen>
      <H1>Staff Dashboard</H1>
      <Row style={{ alignItems: 'stretch' }}>
        <Kpi label="Today's sales" value={peso(totalSalesToday)} tone="ok" />
        <Kpi label="Orders today" value={String(ordersTodayCount)} />
        <Kpi label="Open orders" value={String(db.orders.filter((o) => o.status === 'Pending' || o.status === 'Processing').length)} />
        <Kpi label="Low-stock alerts" value={String(low.length)} tone={low.length ? 'err' : undefined} />
      </Row>

      <Card
        title="Daily Report Summary (Today)"
        right={<Badge text={todayApi ? 'Live · PostgreSQL' : 'Local summary'} tone={todayApi ? 'ok' : 'neutral'} />}
      >
        <Row style={{ alignItems: 'stretch' }}>
          <Kpi label={`Online sales (${onlineCount})`} value={peso(onlineTotal)} />
          <Kpi label={`Walk-in POS (${walkInCount})`} value={peso(walkInTotal)} />
          <Kpi label="Units sold today" value={String(unitsSoldToday)} />
          <Kpi label="Payments collected" value={peso(paymentsCollected)} tone="ok" />
        </Row>
        <Muted>Today's orders by status:</Muted>
        <Table head={['Status', 'Orders', 'Total']} widths={[1.4, 0.8, 1.2]} rows={statusRows} />
      </Card>

      <Card title="Low-Stock Alerts (StockCount ≤ ReorderThreshold)">
        {low.length === 0 ? (
          <Muted>All variants above their reorder thresholds.</Muted>
        ) : (
          <Table head={['Variant', 'SKU', 'Stock', 'Velocity', 'Threshold', 'Status']} widths={[2.2, 1, 0.6, 1, 0.8, 0.8]} rows={rows(low)} />
        )}
      </Card>
      <Card title="Real-time variant stock levels">
        <Table head={['Variant', 'SKU', 'Stock', 'Velocity', 'Threshold', 'Status']} widths={[2.2, 1, 0.6, 1, 0.8, 0.8]} rows={rows(db.variants)} />
      </Card>
    </Screen>
  );
}
