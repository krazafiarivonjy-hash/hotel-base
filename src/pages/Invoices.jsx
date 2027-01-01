// Invoices — facture progressive liée à une résa, lignes extras, agrégation commandes resto, encaissement multi-moyen, PDF ticket, gestion acompte.
// Dépendances : firestore/paths (invoices + lines + resa + orders + payments), utils/pdf, components/Modal.
// Détacher : retirer 'invoices' de Layout+App. Flux de création auto depuis Reservations.checkIn restera (facture orpheline accessible via Firestore).
// Étendre : facture manuelle sans résa (pour clients de passage), remise, taxes, numérotation séquentielle.

import { useEffect, useState } from 'react';
import { addDoc, deleteDoc, doc, onSnapshot, query, updateDoc, where } from 'firebase/firestore';
import { db, HOTEL_ID } from '../firebase.js';
import { invoicesCol, invoiceDoc, invoiceLinesCol, reservationDoc, reservationsCol, roomDoc, ordersCol, paymentsCol } from '../firestore/paths.js';
import { fmtAr, fmtDate, nightsBetween, today, pl } from '../utils/format.js';
import { invoicePdf } from '../utils/pdf.js';
import Modal from '../components/Modal.jsx';
import { useToast } from '../contexts/ToastContext.jsx';
import { useConfirm } from '../components/ConfirmDialog.jsx';
import { Plus, Trash2, FileText, CheckCircle, CalendarX } from 'lucide-react';

export default function Invoices({ pendingInvoiceId, clearPendingInvoice }) {
  const [invoices, setInvoices] = useState([]);
  const [selected, setSelected] = useState(null);
  const [filter, setFilter] = useState('open');

  useEffect(() => onSnapshot(invoicesCol(), (s) => setInvoices(s.docs.map((d) => ({ id: d.id, ...d.data() })).sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0)))), []);

  // Auto-open invoice requested by Reservations "Solder et libérer"
  useEffect(() => {
    if (!pendingInvoiceId || invoices.length === 0) return;
    const inv = invoices.find((i) => i.id === pendingInvoiceId);
    if (inv) { setSelected(inv); clearPendingInvoice && clearPendingInvoice(); }
  }, [pendingInvoiceId, invoices]);

  const visible = filter === 'all' ? invoices : invoices.filter((i) => i.status === filter);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between flex-wrap gap-2">
        <h1 className="display text-2xl md:text-3xl font-medium text-ink-900 dark:text-paper-50">Factures</h1>
        <select className="input w-auto" value={filter} onChange={(e) => setFilter(e.target.value)}>
          <option value="open">Ouvertes</option>
          <option value="paid">Payées</option>
          <option value="all">Toutes</option>
        </select>
      </div>

      <div className="space-y-2">
        {visible.map((inv) => (
          <button key={inv.id} onClick={() => setSelected(inv)} className="w-full card text-left hover:bg-paper-100/60 dark:bg-ink-800/60">
            <div className="flex items-center justify-between">
              <div>
                <div className="font-semibold">{inv.guestName || 'Client'}</div>
                <div className="text-xs text-ink-500 dark:text-ink-300">{fmtDate(inv.createdAt)}</div>
              </div>
              <div className="text-right">
                <div className="font-bold">{fmtAr(inv.total || 0)}</div>
                <span className={`text-xs ${inv.status === 'paid' ? 'text-sage-600' : 'text-emerald-600'}`}>
                  {inv.status === 'paid' ? 'Payée' : 'Ouverte'}
                </span>
              </div>
            </div>
          </button>
        ))}
        {visible.length === 0 && <div className="text-ink-500 dark:text-ink-300">Aucune facture. Un check-in en ouvre une.</div>}
      </div>

      <InvoiceDetail invoice={selected} onClose={() => setSelected(null)} />
    </div>
  );
}

function InvoiceDetail({ invoice, onClose }) {
  const [lines, setLines] = useState([]);
  const [resa, setResa] = useState(null);
  const [orders, setOrders] = useState([]);
  const [addOpen, setAddOpen] = useState(false);
  const [form, setForm] = useState({ label: '', qty: 1, unitPrice: 0 });
  const { toast } = useToast();
  const { confirm } = useConfirm();

  useEffect(() => {
    if (!invoice) return;
    const u1 = onSnapshot(invoiceLinesCol(invoice.id), (s) => setLines(s.docs.map((d) => ({ id: d.id, ...d.data() }))));
    const u2 = onSnapshot(query(reservationsCol(), where('invoiceId', '==', invoice.id)), (s) => setResa(s.docs[0] ? { id: s.docs[0].id, ...s.docs[0].data() } : null));
    const u3 = onSnapshot(query(ordersCol(), where('invoiceId', '==', invoice.id)), (s) => setOrders(s.docs.map((d) => ({ id: d.id, ...d.data() }))));
    return () => { u1(); u2(); u3(); };
  }, [invoice?.id]);

  if (!invoice) return null;

  const roomTotal = resa?.totalRooms || 0;
  const linesTotal = lines.reduce((s, l) => s + l.qty * l.unitPrice, 0);
  const ordersTotal = orders.reduce((s, o) => s + (o.total || 0), 0);
  const grandTotal = roomTotal + linesTotal + ordersTotal;
  const deposit = invoice.deposit || resa?.deposit || 0;
  const solde = grandTotal - deposit;

  // Fire-and-forget : UI fermée d'abord, Firestore écrit en parallèle.
  const addLine = (e) => {
    e.preventDefault();
    addDoc(invoiceLinesCol(invoice.id), { label: form.label, qty: Number(form.qty) || 1, unitPrice: Number(form.unitPrice) || 0, createdAt: Date.now() });
    updateDoc(invoiceDoc(invoice.id), { total: grandTotal + Number(form.qty) * Number(form.unitPrice) });
    setForm({ label: '', qty: 1, unitPrice: 0 });
    setAddOpen(false);
  };

  const delLine = async (l) => {
    const ok = await confirm({ title: 'Supprimer ligne', message: `Retirer "${l.label}" de la facture ?`, danger: true, confirmLabel: 'Supprimer' });
    if (!ok) return;
    deleteDoc(doc(db, 'hotels', HOTEL_ID, 'invoices', invoice.id, 'lines', l.id));
    toast.info('Ligne supprimée');
  };

  // Encaisser = solder + libérer : facture payée + résa checked_out + chambre à nettoyer.
  // UN seul événement côté réception : le client part.
  const markPaid = (method) => {
    updateDoc(invoiceDoc(invoice.id), { status: 'paid', total: grandTotal, paidAt: Date.now(), paymentMethod: method });
    addDoc(paymentsCol(), { invoiceId: invoice.id, amount: solde, method, source: 'invoice', createdAt: Date.now(), guestName: invoice.guestName });
    if (resa && resa.status !== 'checked_out') {
      updateDoc(reservationDoc(resa.id), { status: 'checked_out', checkedOutAt: Date.now() });
      if (resa.roomId) updateDoc(roomDoc(resa.roomId), { status: 'cleaning' });
    }
    onClose();
    toast.success(`Solde encaissé (${fmtAr(solde)}) · chambre à nettoyer`);
  };

  // Départ anticipé : recalcule les nuits à aujourd'hui, ajuste résa + facture.
  // N'encaisse pas. Ensuite user clique sur un moyen de paiement.
  const applyEarlyCheckout = async () => {
    if (!resa) return;
    const t = today();
    const newNights = nightsBetween(resa.checkIn, t);
    if (newNights < 1) return toast.error('Départ impossible avant la date d\'arrivée.');
    const ok = await confirm({
      title: 'Ajuster à aujourd\'hui',
      message: `Le client part plus tôt. ${pl(resa.nights, 'nuit')} facturée${resa.nights > 1 ? 's' : ''} → ${pl(newNights, 'nuit')}. Le séjour sera recalculé.`,
      confirmLabel: 'Ajuster'
    });
    if (!ok) return;
    const newTotalRooms = (resa.pricePerNight || 0) * newNights;
    updateDoc(reservationDoc(resa.id), {
      checkOut: t, nights: newNights, totalRooms: newTotalRooms, earlyCheckout: true
    });
    toast.info(`Séjour ajusté : ${pl(newNights, 'nuit')}.`);
  };

  const downloadPdf = () => invoicePdf(invoice, resa, lines, orders, resa?.roomId ? '—' : '', deposit);

  // Banner visible seulement si résa encore en cours et qu'elle partait plus tard que today
  const showEarlyOption = resa && resa.status === 'checked_in' && invoice.status !== 'paid' && resa.checkOut > today();

  return (
    <Modal open={!!invoice} onClose={onClose} title={`Facture — ${invoice.guestName || ''}`} size="lg">
      <div className="space-y-4">
        {resa && (
          <section>
            <div className="text-xs uppercase text-ink-500 dark:text-ink-300 font-medium mb-1">Séjour</div>
            <div className="flex justify-between text-sm">
              <span>{pl(resa.nights, 'nuit')} × {fmtAr(resa.pricePerNight)}</span>
              <span className="font-semibold">{fmtAr(roomTotal)}</span>
            </div>
            <div className="text-xs text-ink-500 dark:text-ink-300 mt-1">
              {fmtDate(resa.checkIn)} → {fmtDate(resa.checkOut)}
              {resa.earlyCheckout && <span className="ml-2 text-emerald-600">· départ anticipé</span>}
            </div>
            {showEarlyOption && (
              <button
                onClick={applyEarlyCheckout}
                className="mt-2 inline-flex items-center gap-1.5 text-xs text-emerald-600 hover:text-emerald-700">
                <CalendarX size={13} strokeWidth={1.75} />
                Client part aujourd'hui — recalculer les nuits
              </button>
            )}
          </section>
        )}

        {orders.length > 0 && (
          <section>
            <div className="text-xs uppercase text-ink-500 dark:text-ink-300 font-medium mb-1">Commandes restaurant</div>
            {orders.map((o) => (
              <div key={o.id} className="flex justify-between text-sm py-1">
                <span className="flex-1">{o.items?.map((i) => `${i.qty}× ${i.name}`).join(', ') || 'Commande'}</span>
                <span>{fmtAr(o.total)}</span>
              </div>
            ))}
          </section>
        )}

        <section>
          <div className="flex items-center justify-between mb-1">
            <div className="text-xs uppercase text-ink-500 dark:text-ink-300 font-medium">Extras</div>
            {invoice.status !== 'paid' && <button onClick={() => setAddOpen(true)} className="text-emerald-600 text-sm flex items-center gap-1"><Plus size={14} />Ajouter</button>}
          </div>
          {lines.length === 0 && <div className="text-sm text-ink-400 dark:text-ink-500">Aucun extra</div>}
          {lines.map((l) => (
            <div key={l.id} className="flex justify-between items-center text-sm py-1">
              <span className="flex-1">{l.qty}× {l.label}</span>
              <span className="mr-2">{fmtAr(l.qty * l.unitPrice)}</span>
              {invoice.status !== 'paid' && <button onClick={() => delLine(l)} className="text-red-500"><Trash2 size={12} /></button>}
            </div>
          ))}
        </section>

        <div className="border-t pt-3 space-y-1">
          <div className="flex justify-between text-sm"><span className="text-ink-500 dark:text-ink-300">Sous-total</span><span>{fmtAr(grandTotal)}</span></div>
          {deposit > 0 && (<div className="flex justify-between text-sm text-dusk-600"><span>Acompte perçu</span><span>−{fmtAr(deposit)}</span></div>)}
          <div className="flex justify-between items-center pt-2 border-t">
            <span className="font-bold text-lg">Solde</span>
            <span className="font-bold text-xl text-emerald-700">{fmtAr(Math.max(0, solde))}</span>
          </div>
        </div>

        <div className="flex gap-2">
          <button onClick={downloadPdf} className="btn-ghost flex-1"><FileText size={14} />PDF ticket</button>
        </div>

        {invoice.status !== 'paid' && (
          <div>
            <div className="text-xs text-ink-500 dark:text-ink-300 mb-2">
              Encaisser solde et libérer la chambre
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              <button onClick={() => markPaid('especes')} className="btn-primary"><CheckCircle size={14} />Espèces</button>
              <button onClick={() => markPaid('mvola')} className="btn-primary">MVola</button>
              <button onClick={() => markPaid('orange')} className="btn-primary">Orange</button>
              <button onClick={() => markPaid('cb')} className="btn-primary">CB</button>
            </div>
          </div>
        )}

        {invoice.status === 'paid' && (
          <div className="flex items-center gap-2 text-sage-600 text-sm">
            <CheckCircle size={14} strokeWidth={1.75} />
            Payée ({invoice.paymentMethod}) le {fmtDate(invoice.paidAt)} · chambre libérée
          </div>
        )}
      </div>

      <Modal open={addOpen} onClose={() => setAddOpen(false)} title="Ajouter extra" size="sm">
        <form onSubmit={addLine} className="space-y-3">
          <div>
            <label className="label">Désignation</label>
            <input className="input" value={form.label} onChange={(e) => setForm({ ...form, label: e.target.value })} required placeholder="Blanchisserie, mini-bar..." />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="label">Quantité</label>
              <input type="number" min="1" className="input" value={form.qty} onChange={(e) => setForm({ ...form, qty: e.target.value })} />
            </div>
            <div>
              <label className="label">Prix unitaire</label>
              <input type="number" min="0" className="input" value={form.unitPrice} onChange={(e) => setForm({ ...form, unitPrice: e.target.value })} required />
            </div>
          </div>
          <button type="submit" className="btn-primary w-full">Ajouter</button>
        </form>
      </Modal>
    </Modal>
  );
}
