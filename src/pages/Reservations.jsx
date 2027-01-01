// Reservations — création résa, check-in/out, walk-in rapide, anti-double booking, acompte à la résa, PDF confirmation.
// Dépendances : firestore/paths (reservations, rooms, invoices), utils/format, utils/pdf, components/Modal.
// Détacher : retirer 'reservations' de Layout+App. Invoices/Dashboard dépendent toutefois de résa checked_in.
// Étendre : ajouter multi-invités (liste occupants), résa groupe (parent/enfants), scan CIN.

import { useEffect, useMemo, useState } from 'react';
import { addDoc, deleteDoc, doc, onSnapshot, setDoc, updateDoc } from 'firebase/firestore';
import { reservationsCol, reservationDoc, roomsCol, roomDoc, invoicesCol, paymentsCol } from '../firestore/paths.js';
import { fmtDate, fmtAr, nightsBetween, today, addDays, datesOverlap, pl } from '../utils/format.js';
import { reservationPdf } from '../utils/pdf.js';
import Modal from '../components/Modal.jsx';
import { useToast } from '../contexts/ToastContext.jsx';
import { useConfirm } from '../components/ConfirmDialog.jsx';
import { Plus, LogIn, LogOut, Trash2, Zap, FileText, Ban } from 'lucide-react';

const STATUSES = {
  confirmed:   { label: 'Confirmée', color: 'text-dusk-600',    dot: 'bg-dusk-500' },
  checked_in:  { label: 'En séjour', color: 'text-emerald-600', dot: 'bg-emerald-500' },
  checked_out: { label: 'Partie',    color: 'text-ink-400',     dot: 'bg-ink-300' },
  cancelled:   { label: 'Annulée',   color: 'text-ink-400',     dot: 'bg-ink-200' },
  no_show:     { label: 'No-show',   color: 'text-red-600',     dot: 'bg-red-500' }
};

const blankForm = () => {
  const t = today();
  return { guestName: '', guestPhone: '', roomId: '', checkIn: t, checkOut: addDays(t, 1), notes: '', deposit: 0, depositMethod: 'especes' };
};

export default function Reservations({ openInvoice }) {
  const [resas, setResas] = useState([]);
  const [rooms, setRooms] = useState([]);
  const [open, setOpen] = useState(false);
  const [walkinOpen, setWalkinOpen] = useState(false);
  const [filter, setFilter] = useState('active');
  const [form, setForm] = useState(blankForm());
  const { toast } = useToast();
  const { confirm } = useConfirm();

  useEffect(() => onSnapshot(reservationsCol(), (s) => setResas(s.docs.map((d) => ({ id: d.id, ...d.data() })).sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0)))), []);
  useEffect(() => onSnapshot(roomsCol(), (s) => setRooms(s.docs.map((d) => ({ id: d.id, ...d.data() })))), []);

  const roomsById = useMemo(() => Object.fromEntries(rooms.map((r) => [r.id, r])), [rooms]);
  const visible = resas.filter((r) => filter === 'all' || ['confirmed', 'checked_in'].includes(r.status));

  const hasConflict = (roomId, ci, co, excludeId = null) =>
    resas.some((r) => r.roomId === roomId && r.id !== excludeId && ['confirmed', 'checked_in'].includes(r.status) && datesOverlap(ci, co, r.checkIn, r.checkOut));

  // Fire-and-forget pattern : les Promises Firestore attendent l'ack serveur, ce qui peut bloquer longtemps.
  // onSnapshot reflète la mutation locale immédiatement. On close l'UI et laisse les writes partir en parallèle.
  const create = (walkin = false) => {
    const room = roomsById[form.roomId];
    if (!room) return alert('Choisis une chambre');
    const nights = nightsBetween(form.checkIn, form.checkOut);
    if (nights < 1) return alert('Dates invalides (min 1 nuit)');
    if (hasConflict(form.roomId, form.checkIn, form.checkOut)) {
      return alert('⚠ Cette chambre est déjà réservée sur cette période.');
    }
    const price = room.pricePerNight || 0;
    const resaRef = doc(reservationsCol());
    const depositAmt = Number(form.deposit) || 0;
    const depositMethod = form.depositMethod || 'especes';
    const base = {
      guestName: form.guestName, guestPhone: form.guestPhone, roomId: form.roomId,
      checkIn: form.checkIn, checkOut: form.checkOut, notes: form.notes,
      pricePerNight: price, nights, totalRooms: price * nights,
      deposit: depositAmt,
      depositMethod: depositAmt > 0 ? depositMethod : null,
      status: walkin ? 'checked_in' : 'confirmed',
      createdAt: Date.now()
    };
    if (walkin) {
      const invRef = doc(invoicesCol());
      setDoc(invRef, {
        reservationId: resaRef.id, guestName: form.guestName, roomId: room.id,
        status: 'open', deposit: depositAmt, total: 0, createdAt: Date.now()
      });
      setDoc(resaRef, { ...base, invoiceId: invRef.id, checkedInAt: Date.now() });
      updateDoc(roomDoc(room.id), { status: 'occupied' });
      // Acompte encaissé au walk-in = paiement enregistré tout de suite (source: acompte)
      if (depositAmt > 0) {
        addDoc(paymentsCol(), { invoiceId: invRef.id, amount: depositAmt, method: depositMethod, source: 'acompte', createdAt: Date.now(), guestName: form.guestName });
      }
    } else {
      setDoc(resaRef, base);
    }
    setOpen(false); setWalkinOpen(false); setForm(blankForm());
    toast.success(walkin ? 'Walk-in enregistré' : 'Réservation créée');
  };

  const checkIn = (r) => {
    const invRef = doc(invoicesCol());
    setDoc(invRef, {
      reservationId: r.id, guestName: r.guestName, roomId: r.roomId,
      status: 'open', deposit: r.deposit || 0, total: 0, createdAt: Date.now()
    });
    updateDoc(reservationDoc(r.id), { status: 'checked_in', checkedInAt: Date.now(), invoiceId: invRef.id });
    if (r.roomId) updateDoc(roomDoc(r.roomId), { status: 'occupied' });
    // Acompte encaissé à l'arrivée : paiement enregistré (sinon Dashboard CA manque l'acompte)
    if (r.deposit > 0) {
      addDoc(paymentsCol(), { invoiceId: invRef.id, amount: r.deposit, method: r.depositMethod || 'especes', source: 'acompte', createdAt: Date.now(), guestName: r.guestName });
    }
    toast.success(`Check-in : ${r.guestName}`);
  };

  const noShow = async (r) => {
    const ok = await confirm({ title: 'Marquer no-show', message: `${r.guestName} n'est pas venu. Acompte retenu, chambre libérée.`, danger: true, confirmLabel: 'Confirmer no-show' });
    if (!ok) return;
    updateDoc(reservationDoc(r.id), { status: 'no_show', noShowAt: Date.now() });
    toast.warning('Réservation marquée no-show.');
  };

  const cancel = async (r) => {
    const ok = await confirm({ title: 'Annuler la réservation', message: `Annuler la résa de ${r.guestName} ?`, confirmLabel: 'Oui, annuler' });
    if (!ok) return;
    updateDoc(reservationDoc(r.id), { status: 'cancelled', cancelledAt: Date.now() });
    toast.info('Réservation annulée.');
  };

  const del = async (r) => {
    const ok = await confirm({ title: 'Supprimer définitivement', message: `Supprimer la résa de ${r.guestName} ?`, danger: true, confirmLabel: 'Supprimer' });
    if (!ok) return;
    deleteDoc(reservationDoc(r.id));
    toast.info('Réservation supprimée.');
  };

  const downloadPdf = (r) => reservationPdf(r, roomsById[r.roomId] ? `N° ${roomsById[r.roomId].number}` : '');

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between flex-wrap gap-2">
        <h1 className="display text-2xl md:text-3xl font-medium text-ink-900 dark:text-paper-50">Réservations</h1>
        <div className="flex gap-2 flex-wrap">
          <select className="input w-auto" value={filter} onChange={(e) => setFilter(e.target.value)}>
            <option value="active">Actives</option>
            <option value="all">Toutes</option>
          </select>
          <button onClick={() => { setForm(blankForm()); setWalkinOpen(true); }} className="btn-ghost text-emerald-600"><Zap size={16} />Walk-in</button>
          <button onClick={() => { setForm(blankForm()); setOpen(true); }} className="btn-primary"><Plus size={16} />Nouvelle</button>
        </div>
      </div>

      <div className="space-y-2">
        {visible.map((r) => {
          const room = roomsById[r.roomId];
          const s = STATUSES[r.status] || STATUSES.confirmed;
          return (
            <div key={r.id} className="card">
              <div className="flex items-start justify-between flex-wrap gap-2">
                <div>
                  <div className="font-semibold text-lg">{r.guestName}</div>
                  <div className="text-sm text-ink-500 dark:text-ink-300">{r.guestPhone}</div>
                  <div className="text-sm mt-1">Chambre {room?.number || '?'} · {fmtDate(r.checkIn)} → {fmtDate(r.checkOut)} ({pl(r.nights, 'nuit')})</div>
                  <div className="text-sm font-medium mt-1">{fmtAr(r.totalRooms)}{r.deposit > 0 && <span className="text-xs text-ink-500 dark:text-ink-300 ml-2">acompte {fmtAr(r.deposit)}</span>}</div>
                </div>
                <div className="flex flex-col items-end gap-2">
                  <span className={`inline-flex items-center gap-1.5 text-xs ${s.color}`}>
                    <span className={`w-1.5 h-1.5 rounded-full ${s.dot}`} aria-hidden="true" />
                    {s.label}
                  </span>
                </div>
              </div>
              <div className="flex gap-2 mt-3 flex-wrap">
                {r.status === 'confirmed' && <button onClick={() => checkIn(r)} className="btn-primary text-sm"><LogIn size={14} />Check-in</button>}
                {r.status === 'checked_in' && r.invoiceId && openInvoice && (
                  <button onClick={() => openInvoice(r.invoiceId)} className="btn-primary text-sm">
                    <LogOut size={14} />Solder et libérer
                  </button>
                )}
                {r.status === 'confirmed' && <button onClick={() => noShow(r)} className="btn-ghost text-red-600 text-sm"><Ban size={14} />No-show</button>}
                {r.status === 'confirmed' && <button onClick={() => cancel(r)} className="btn-ghost text-ink-500 dark:text-ink-300 text-sm">Annuler</button>}
                <button onClick={() => downloadPdf(r)} className="btn-ghost text-sm"><FileText size={14} />PDF</button>
                <button onClick={() => del(r)} className="btn-ghost text-red-600 text-sm"><Trash2 size={14} /></button>
              </div>
            </div>
          );
        })}
        {visible.length === 0 && <div className="text-ink-500 dark:text-ink-300">Aucune réservation.</div>}
      </div>

      <ResaForm title="Nouvelle réservation" open={open} setOpen={setOpen} form={form} setForm={setForm} rooms={rooms} roomsById={roomsById} submit={() => create(false)} submitLabel="Créer" />
      <ResaForm title="Walk-in — arrivée directe" open={walkinOpen} setOpen={setWalkinOpen} form={form} setForm={setForm} rooms={rooms.filter((r) => r.status === 'available')} roomsById={roomsById} submit={() => create(true)} submitLabel="Check-in direct" />

    </div>
  );
}

function ResaForm({ title, open, setOpen, form, setForm, rooms, roomsById, submit, submitLabel }) {
  const room = roomsById[form.roomId];
  const nights = nightsBetween(form.checkIn, form.checkOut);
  const total = (room?.pricePerNight || 0) * nights;
  return (
    <Modal open={open} onClose={() => setOpen(false)} title={title}>
      <form onSubmit={(e) => { e.preventDefault(); submit(); }} className="space-y-3">
        <div>
          <label className="label">Nom du client</label>
          <input className="input" value={form.guestName} onChange={(e) => setForm({ ...form, guestName: e.target.value })} required />
        </div>
        <div>
          <label className="label">Téléphone</label>
          <input className="input" value={form.guestPhone} onChange={(e) => setForm({ ...form, guestPhone: e.target.value })} />
        </div>
        <div>
          <label className="label">Chambre</label>
          <select className="input" value={form.roomId} onChange={(e) => setForm({ ...form, roomId: e.target.value })} required>
            <option value="">-- Choisir --</option>
            {rooms.map((r) => <option key={r.id} value={r.id}>N° {r.number} · {fmtAr(r.pricePerNight)}/n</option>)}
          </select>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="label">Arrivée</label>
            <input type="date" className="input" value={form.checkIn} onChange={(e) => setForm({ ...form, checkIn: e.target.value })} required />
          </div>
          <div>
            <label className="label">Départ</label>
            <input type="date" className="input" value={form.checkOut} onChange={(e) => setForm({ ...form, checkOut: e.target.value })} required />
          </div>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="label">Acompte (Ar) — optionnel</label>
            <input type="number" min="0" className="input" value={form.deposit} onChange={(e) => setForm({ ...form, deposit: e.target.value })} />
          </div>
          <div>
            <label className="label">Moyen acompte</label>
            <select className="input" value={form.depositMethod || 'especes'} onChange={(e) => setForm({ ...form, depositMethod: e.target.value })} disabled={!Number(form.deposit)}>
              <option value="especes">Espèces</option>
              <option value="mvola">MVola</option>
              <option value="orange">Orange</option>
              <option value="cb">CB</option>
            </select>
          </div>
        </div>
        <div>
          <label className="label">Notes</label>
          <textarea className="input" rows="2" value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
        </div>
        {nights > 0 && room && (
          <div className="bg-paper-100/60 dark:bg-ink-800/60 rounded p-2 text-sm">
            {pl(nights, 'nuit')} × {fmtAr(room.pricePerNight)} = <strong>{fmtAr(total)}</strong>
          </div>
        )}
        <button type="submit" className="btn-primary w-full">{submitLabel}</button>
      </form>
    </Modal>
  );
}
