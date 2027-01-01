// Cash — liste des paiements encaissés (toutes sources : facture chambre, commande resto cash). Filtres par date et moyen.
// Dépendances : firestore/paths (paymentsCol).
// Détacher : retirer 'cash' de Layout+App. Les enregistrements de paiements continuent (écrits par Invoices + Restaurant).
// Étendre : ouverture/fermeture de caisse par agent, écarts théorique/réel, impression X/Z.

import { useEffect, useMemo, useState } from 'react';
import { onSnapshot } from 'firebase/firestore';
import { paymentsCol } from '../firestore/paths.js';
import { fmtAr, fmtDateTime, today } from '../utils/format.js';

const METHODS = { especes: 'Espèces', mvola: 'MVola', orange: 'Orange', cb: 'CB' };
const SOURCES = { invoice: 'Facture chambre', restaurant: 'Resto cash', acompte: 'Acompte résa' };

export default function Cash() {
  const [payments, setPayments] = useState([]);
  const [date, setDate] = useState(today());
  const [method, setMethod] = useState('all');

  useEffect(() => onSnapshot(paymentsCol(), (s) => setPayments(s.docs.map((d) => ({ id: d.id, ...d.data() })).sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0)))), []);

  const visible = useMemo(() => {
    const dStart = new Date(date + 'T00:00:00').getTime();
    const dEnd = dStart + 86400000;
    return payments.filter((p) => p.createdAt >= dStart && p.createdAt < dEnd && (method === 'all' || p.method === method));
  }, [payments, date, method]);

  const totals = useMemo(() => {
    const byMethod = { especes: 0, mvola: 0, orange: 0, cb: 0 };
    visible.forEach((p) => { byMethod[p.method] = (byMethod[p.method] || 0) + (p.amount || 0); });
    const total = Object.values(byMethod).reduce((s, v) => s + v, 0);
    return { byMethod, total };
  }, [visible]);

  return (
    <div className="space-y-4">
      <h1 className="display text-2xl md:text-3xl font-medium text-ink-900 dark:text-paper-50">Caisse</h1>

      <div className="flex gap-2 flex-wrap items-end">
        <div>
          <label className="label">Date</label>
          <input type="date" className="input" value={date} onChange={(e) => setDate(e.target.value)} />
        </div>
        <div>
          <label className="label">Moyen</label>
          <select className="input" value={method} onChange={(e) => setMethod(e.target.value)}>
            <option value="all">Tous</option>
            {Object.entries(METHODS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
        </div>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
        <StatCard label="Total jour" value={fmtAr(totals.total)} emphasis />
        {Object.entries(METHODS).map(([k, v]) => (
          <StatCard key={k} label={v} value={fmtAr(totals.byMethod[k] || 0)} />
        ))}
      </div>

      <div className="card overflow-x-auto">
        <table className="table">
          <thead><tr><th>Heure</th><th>Source</th><th>Client</th><th>Moyen</th><th className="text-right">Montant</th></tr></thead>
          <tbody>
            {visible.map((p) => (
              <tr key={p.id}>
                <td className="text-ink-500 dark:text-ink-300">{fmtDateTime(p.createdAt)}</td>
                <td>{SOURCES[p.source] || p.source}</td>
                <td>{p.guestName || '—'}</td>
                <td><span className="text-xs bg-paper-200/60 dark:bg-ink-700 px-2 py-1 rounded">{METHODS[p.method] || p.method}</span></td>
                <td className="text-right font-semibold">{fmtAr(p.amount || 0)}</td>
              </tr>
            ))}
            {visible.length === 0 && (
              <tr>
                <td colSpan="5" className="text-center text-ink-500 dark:text-ink-300 py-8">
                  <div>Caisse vide ce jour.</div>
                  <div className="text-xs text-ink-400 dark:text-ink-500 mt-1">
                    Les acomptes, factures et cash resto atterrissent ici dès qu'ils sont encaissés.
                  </div>
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function StatCard({ label, value, emphasis }) {
  return (
    <div className="card">
      <div className="text-xs text-ink-500 dark:text-ink-300">{label}</div>
      <div className={`font-bold mt-1 ${emphasis ? 'text-xl text-emerald-700 dark:text-emerald-300' : 'text-lg'}`}>{value}</div>
    </div>
  );
}
