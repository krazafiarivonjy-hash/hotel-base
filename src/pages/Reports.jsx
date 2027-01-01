// Reports — CA par jour, par source (chambre/resto/extras), détail resto par catégorie + top articles.
// Dépendances : firestore/paths (paymentsCol, ordersCol, invoiceLinesCol via tous les invoices), recharts.
// Détacher : retirer 'reports' de Layout+App. Les paiements continuent d'être enregistrés.
// Étendre : export Excel, comparaison période, filtre par chambre/employé.

import { useEffect, useMemo, useState } from 'react';
import { onSnapshot, collectionGroup, query } from 'firebase/firestore';
import { db, HOTEL_ID } from '../firebase.js';
import { paymentsCol, ordersCol } from '../firestore/paths.js';
import { fmtAr, toISODate, addDays, today } from '../utils/format.js';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, PieChart, Pie, Cell, Legend, CartesianGrid } from 'recharts';

// Chart palette — mazava emerald (chambres) + mazava red (resto) + muted tints pour catégories.
const SOURCE_COLORS = { invoice: '#00843d', restaurant: '#f9423a', acompte: '#006b31' };
const SOURCE_LABELS = { invoice: 'Chambres', restaurant: 'Restaurant', acompte: 'Acomptes' };
const CATEGORY_LABELS = { boisson: 'Boissons', entree: 'Entrées', plat: 'Plats', dessert: 'Desserts', autre: 'Autres' };
const CATEGORY_COLORS = { boisson: '#5b6f8a', entree: '#4f7a5c', plat: '#00843d', dessert: '#f9423a', autre: '#8a7d68' };

const TOOLTIP_STYLE = {
  backgroundColor: '#fcf9f2',
  border: '1px solid rgba(203, 192, 170, 0.7)',
  borderRadius: 6,
  fontSize: 12,
  color: '#1a1612',
  boxShadow: '0 1px 2px rgba(26,22,18,0.06), 0 4px 8px rgba(26,22,18,0.08)',
  padding: '8px 10px'
};
const AXIS_TICK = { fill: '#8a7d68', fontSize: 11 };

export default function Reports() {
  const [payments, setPayments] = useState([]);
  const [orders, setOrders] = useState([]);
  const [range, setRange] = useState('7d');

  useEffect(() => onSnapshot(paymentsCol(), (s) => setPayments(s.docs.map((d) => ({ id: d.id, ...d.data() })))), []);
  useEffect(() => onSnapshot(ordersCol(), (s) => setOrders(s.docs.map((d) => ({ id: d.id, ...d.data() })))), []);

  const startTs = useMemo(() => {
    const days = range === '7d' ? 7 : range === '30d' ? 30 : 90;
    return new Date(addDays(today(), -days + 1) + 'T00:00:00').getTime();
  }, [range]);

  // Acompte + invoice → même bucket "Chambres" pour le CA jour (revenus d'hôtellerie).
  const bucketOf = (src) => (src === 'acompte' ? 'invoice' : (src || 'invoice'));

  const { daily, bySource, totalCA } = useMemo(() => {
    const now = today();
    const days = range === '7d' ? 7 : range === '30d' ? 30 : 90;
    const byDay = {};
    const bySrc = { invoice: 0, restaurant: 0 };
    let tot = 0;
    for (let i = 0; i < days; i++) {
      const d = addDays(now, -(days - 1 - i));
      byDay[d] = { date: d.slice(5), total: 0, invoice: 0, restaurant: 0 };
    }
    payments.filter((p) => (p.createdAt || 0) >= startTs).forEach((p) => {
      const d = toISODate(new Date(p.createdAt));
      const bucket = bucketOf(p.source);
      if (byDay[d]) {
        byDay[d].total += p.amount || 0;
        byDay[d][bucket] = (byDay[d][bucket] || 0) + (p.amount || 0);
      }
      bySrc[bucket] = (bySrc[bucket] || 0) + (p.amount || 0);
      tot += p.amount || 0;
    });
    return {
      daily: Object.values(byDay),
      bySource: Object.entries(bySrc).map(([k, v]) => ({ name: SOURCE_LABELS[k] || k, value: v, key: k })),
      totalCA: tot
    };
  }, [payments, range, startTs]);

  // Resto breakdown : agrège les orders (payés ou ajoutés à une note) de la période par catégorie item
  const restoDetail = useMemo(() => {
    const byCat = { boisson: 0, entree: 0, plat: 0, dessert: 0, autre: 0 };
    const topArticles = {}; // nom → { qty, revenue }
    let totalResto = 0;
    orders.filter((o) => (o.createdAt || 0) >= startTs).forEach((o) => {
      (o.items || []).forEach((it) => {
        const cat = it.category || 'autre';
        const rev = (it.qty || 0) * (it.price || 0);
        byCat[cat] = (byCat[cat] || 0) + rev;
        totalResto += rev;
        if (!topArticles[it.name]) topArticles[it.name] = { name: it.name, qty: 0, revenue: 0, category: cat };
        topArticles[it.name].qty += it.qty || 0;
        topArticles[it.name].revenue += rev;
      });
    });
    const catData = Object.entries(byCat).filter(([, v]) => v > 0).map(([k, v]) => ({ key: k, name: CATEGORY_LABELS[k] || k, value: v }));
    const top = Object.values(topArticles).sort((a, b) => b.revenue - a.revenue).slice(0, 8);
    return { catData, top, totalResto };
  }, [orders, startTs]);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between flex-wrap gap-2">
        <h1 className="display text-2xl md:text-3xl font-medium text-ink-900 dark:text-paper-50">Rapports</h1>
        <select className="input w-auto" value={range} onChange={(e) => setRange(e.target.value)} aria-label="Période">
          <option value="7d">7 derniers jours</option>
          <option value="30d">30 derniers jours</option>
          <option value="90d">90 derniers jours</option>
        </select>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <KpiCard label="CA total période" value={fmtAr(totalCA)} emphasis />
        <KpiCard label="CA chambres + acomptes" value={fmtAr(bySource.find((x) => x.key === 'invoice')?.value || 0)} />
        <KpiCard label="CA restaurant (payé)" value={fmtAr(bySource.find((x) => x.key === 'restaurant')?.value || 0)} />
        <KpiCard label="CA resto (brut commandes)" value={fmtAr(restoDetail.totalResto)} hint="inclut notes chambre" />
      </div>

      <div className="card">
        <h2 className="text-sm font-semibold text-ink-700 dark:text-paper-100 mb-2">CA journalier</h2>
        <div style={{ width: '100%', height: 280 }}>
          <ResponsiveContainer>
            <BarChart data={daily} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
              <CartesianGrid vertical={false} stroke="rgba(203, 192, 170, 0.4)" strokeDasharray="0" />
              <XAxis dataKey="date" tick={AXIS_TICK} tickLine={false} axisLine={{ stroke: 'rgba(203, 192, 170, 0.6)' }} />
              <YAxis tick={AXIS_TICK} tickLine={false} axisLine={false} tickFormatter={(v) => v >= 1000 ? `${v / 1000}k` : v} />
              <Tooltip contentStyle={TOOLTIP_STYLE} cursor={{ fill: 'rgba(0, 132, 61, 0.08)' }} formatter={(v) => fmtAr(v)} />
              <Legend wrapperStyle={{ fontSize: 12, color: '#8a7d68' }} iconType="circle" iconSize={8} />
              <Bar dataKey="invoice" stackId="a" fill={SOURCE_COLORS.invoice} name="Chambres" radius={[3, 3, 0, 0]} />
              <Bar dataKey="restaurant" stackId="a" fill={SOURCE_COLORS.restaurant} name="Resto payé" radius={[3, 3, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div className="grid md:grid-cols-2 gap-4">
        <div className="card">
          <h2 className="text-sm font-semibold text-ink-700 dark:text-paper-100 mb-2">Répartition CA (payé)</h2>
          {bySource.every((x) => x.value === 0) ? (
            <EmptyChart msg="Aucun encaissement sur la période" hint="Élargis la période ou encaisse une facture." />
          ) : (
            <div style={{ width: '100%', height: 240 }}>
              <ResponsiveContainer>
                <PieChart>
                  <Pie data={bySource} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={80} innerRadius={48} paddingAngle={2} label={(e) => `${e.name}: ${fmtAr(e.value)}`} labelLine={false}>
                    {bySource.map((entry) => <Cell key={entry.key} fill={SOURCE_COLORS[entry.key] || '#8a7d68'} stroke="none" />)}
                  </Pie>
                  <Tooltip contentStyle={TOOLTIP_STYLE} formatter={(v) => fmtAr(v)} />
                </PieChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        <div className="card">
          <h2 className="text-sm font-semibold text-ink-700 dark:text-paper-100 mb-2">Restaurant — ventes par catégorie</h2>
          {restoDetail.catData.length === 0 ? (
            <EmptyChart msg="Aucune commande restaurant sur la période" hint="Ouvre Resto → Commande pour en saisir une." />
          ) : (
            <>
              <div style={{ width: '100%', height: 200 }}>
                <ResponsiveContainer>
                  <PieChart>
                    <Pie data={restoDetail.catData} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={70} innerRadius={42} paddingAngle={2} label={(e) => e.name} labelLine={false}>
                      {restoDetail.catData.map((entry) => <Cell key={entry.key} fill={CATEGORY_COLORS[entry.key] || '#8a7d68'} stroke="none" />)}
                    </Pie>
                    <Tooltip contentStyle={TOOLTIP_STYLE} formatter={(v) => fmtAr(v)} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <ul className="space-y-1 text-sm mt-2">
                {restoDetail.catData.map((c) => (
                  <li key={c.key} className="flex justify-between items-center">
                    <span className="flex items-center gap-2"><span className="w-2 h-2 rounded-full" style={{ background: CATEGORY_COLORS[c.key] }} />{c.name}</span>
                    <span className="font-semibold">{fmtAr(c.value)}</span>
                  </li>
                ))}
              </ul>
            </>
          )}
        </div>
      </div>

      <div className="card">
        <h2 className="text-sm font-semibold text-ink-700 dark:text-paper-100 mb-2">Top articles restaurant</h2>
        {restoDetail.top.length === 0 ? (
          <EmptyChart msg="Aucune donnée sur cette période" hint="Les articles apparaissent dès la première commande." />
        ) : (
          <table className="table">
            <thead><tr><th>#</th><th>Article</th><th>Catégorie</th><th className="text-right">Quantité</th><th className="text-right">CA</th></tr></thead>
            <tbody>
              {restoDetail.top.map((a, i) => (
                <tr key={a.name}>
                  <td className="text-ink-400 dark:text-ink-500">{i + 1}</td>
                  <td className="font-medium">{a.name}</td>
                  <td><span className="text-xs px-2 py-0.5 rounded" style={{ background: (CATEGORY_COLORS[a.category] || '#8a7d68') + '22', color: CATEGORY_COLORS[a.category] || '#8a7d68' }}>{CATEGORY_LABELS[a.category] || a.category}</span></td>
                  <td className="text-right">{a.qty}</td>
                  <td className="text-right font-semibold">{fmtAr(a.revenue)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}

function KpiCard({ label, value, emphasis, hint }) {
  return (
    <div className="card">
      <div className="text-xs text-ink-500 dark:text-ink-300">{label}</div>
      <div className={`font-bold mt-1 ${emphasis ? 'text-xl text-emerald-700 dark:text-emerald-300' : 'text-lg'}`}>{value}</div>
      {hint && <div className="text-[10px] text-ink-400 dark:text-ink-500 mt-1">{hint}</div>}
    </div>
  );
}

function EmptyChart({ msg, hint }) {
  return (
    <div className="h-40 flex flex-col items-center justify-center text-center gap-1">
      <div className="text-sm text-ink-500 dark:text-ink-300">{msg}</div>
      {hint && <div className="text-[11px] text-ink-400 dark:text-ink-500">{hint}</div>}
    </div>
  );
}
