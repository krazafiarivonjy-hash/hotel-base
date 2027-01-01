// Chambres — vue tableau de clefs, groupée par zone. Une chambre = tuile numérotée.
// Filtre = chips ink au lieu de select. Pas de toggle carte/liste : le tableau EST le plan.
// Cycle housekeeping via popover tap sur tuile.

import { useEffect, useMemo, useState } from 'react';
import { addDoc, deleteDoc, onSnapshot, updateDoc } from 'firebase/firestore';
import { roomsCol, roomDoc } from '../firestore/paths.js';
import { fmtAr, pl } from '../utils/format.js';
import Modal from '../components/Modal.jsx';
import { useToast } from '../contexts/ToastContext.jsx';
import { useConfirm } from '../components/ConfirmDialog.jsx';
import { Plus, Pencil, Trash2, CheckCircle, Sparkles, Wrench, BedDouble } from 'lucide-react';

const BLANK = { number: '', type: 'standard', capacity: 2, pricePerNight: 0, status: 'available', zone: '' };

const STATUSES = {
  available:   { label: 'Libre',        short: 'libre',        dot: 'bg-sage-500',    text: 'text-sage-600' },
  occupied:    { label: 'Occupée',      short: 'occupée',      dot: 'bg-emerald-500', text: 'text-emerald-600' },
  cleaning:    { label: 'À nettoyer',   short: 'à nettoyer',   dot: 'bg-red-300',     text: 'text-red-500' },
  inspecting:  { label: 'À inspecter',  short: 'à inspecter',  dot: 'bg-dusk-500',    text: 'text-dusk-600' },
  maintenance: { label: 'Maintenance',  short: 'maintenance',  dot: 'bg-red-600',     text: 'text-red-700' }
};

export default function Rooms() {
  const [rooms, setRooms] = useState([]);
  const [open, setOpen] = useState(false);
  const [edit, setEdit] = useState(null);
  const [form, setForm] = useState(BLANK);
  const [filter, setFilter] = useState('all');
  const { toast } = useToast();
  const { confirm } = useConfirm();

  useEffect(() => onSnapshot(roomsCol(), (s) => setRooms(
    s.docs.map((d) => ({ id: d.id, ...d.data() }))
      .sort((a, b) => (a.number || '').localeCompare(b.number || '', undefined, { numeric: true }))
  )), []);

  const visible = filter === 'all' ? rooms : rooms.filter((r) => r.status === filter);
  const byZone = useMemo(() => {
    const groups = {};
    visible.forEach((r) => {
      const z = r.zone?.trim() || 'Sans zone';
      (groups[z] = groups[z] || []).push(r);
    });
    return Object.entries(groups).sort(([a], [b]) => a.localeCompare(b));
  }, [visible]);

  const counts = useMemo(() => {
    const c = { total: rooms.length, available: 0, occupied: 0, cleaning: 0, inspecting: 0, maintenance: 0 };
    rooms.forEach((r) => { c[r.status] = (c[r.status] || 0) + 1; });
    return c;
  }, [rooms]);

  const save = (e) => {
    e.preventDefault();
    const data = { ...form, pricePerNight: Number(form.pricePerNight) || 0, capacity: Number(form.capacity) || 1 };
    if (edit) updateDoc(roomDoc(edit.id), data);
    else addDoc(roomsCol(), { ...data, createdAt: Date.now() });
    setOpen(false);
    toast.success(edit ? 'Chambre mise à jour' : 'Chambre ajoutée');
  };

  const del = async (r) => {
    const ok = await confirm({ title: 'Supprimer la chambre', message: `Chambre n° ${r.number} — action irréversible.`, danger: true, confirmLabel: 'Supprimer' });
    if (!ok) return;
    deleteDoc(roomDoc(r.id));
    toast.info('Chambre supprimée');
  };

  const setStatus = (r, status) => {
    updateDoc(roomDoc(r.id), { status });
    toast.success(`Chambre ${r.number} → ${STATUSES[status]?.short}`);
  };

  const openNew = () => { setEdit(null); setForm(BLANK); setOpen(true); };
  const openEdit = (r) => { setEdit(r); setForm({ ...BLANK, ...r }); setOpen(true); };

  if (rooms.length === 0) {
    return (
      <div className="max-w-xl">
        <h1 className="display text-3xl md:text-4xl text-ink-900 dark:text-paper-50 font-medium">Aucune chambre au tableau.</h1>
        <p className="mt-3 text-ink-500 dark:text-ink-300 leading-relaxed">
          Ajoutez votre premier numéro — type, capacité, tarif à la nuit. Vous pouvez regrouper les chambres par zone (RDC, 1ᵉʳ étage, Bungalow A…) pour retrouver le plan de votre hôtel.
        </p>
        <button onClick={openNew} className="btn-primary mt-6">
          <Plus size={15} strokeWidth={1.75} /> Ajouter une chambre
        </button>

        <FormModal open={open} setOpen={setOpen} edit={edit} form={form} setForm={setForm} save={save} />
      </div>
    );
  }

  const chips = [
    { k: 'all', l: 'Toutes', dot: null, n: counts.total },
    ...Object.entries(STATUSES).map(([k, v]) => ({ k, l: v.label, dot: v.dot, n: counts[k] || 0 }))
  ];

  return (
    <div className="space-y-8">
      {/* Header — title, counts, action */}
      <header className="flex items-end justify-between flex-wrap gap-3">
        <div>
          <h1 className="display text-2xl md:text-3xl text-ink-900 dark:text-paper-50 font-medium">Chambres</h1>
          <div className="text-xs text-ink-500 dark:text-ink-300 mt-1 tabular-nums">
            {pl(counts.total, 'chambre')} · {counts.available} {counts.available === 1 ? 'libre' : 'libres'} · {counts.occupied} {counts.occupied === 1 ? 'occupée' : 'occupées'}
          </div>
        </div>
        <button onClick={openNew} className="btn-primary">
          <Plus size={15} strokeWidth={1.75} /> Ajouter une chambre
        </button>
      </header>

      {/* Filter chips — ink, no tiles */}
      <div className="flex flex-wrap gap-2 rule pt-5" role="tablist" aria-label="Filtrer par statut">
        {chips.map((c) => {
          const active = filter === c.k;
          return (
            <button
              key={c.k}
              onClick={() => setFilter(c.k)}
              aria-pressed={active}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs transition press-scale
                ${active
                  ? 'bg-ink-900 dark:bg-paper-50 text-paper-50 dark:text-ink-900'
                  : 'text-ink-500 dark:text-ink-300 hover:text-ink-900 dark:hover:text-paper-50 border border-ink-200/70 dark:border-ink-700'}`}>
              {c.dot && <span className={`w-1.5 h-1.5 rounded-full ${c.dot}`} aria-hidden="true" />}
              <span>{c.l}</span>
              <span className={`tabular-nums ${active ? 'opacity-80' : 'opacity-50'}`}>{c.n}</span>
            </button>
          );
        })}
      </div>

      {/* Key board — grouped by zone */}
      <div className="space-y-8">
        {byZone.map(([zone, group]) => (
          <section key={zone}>
            <h2 className="section-title mb-3">{zone}</h2>
            <div className="grid grid-cols-3 sm:grid-cols-5 md:grid-cols-7 lg:grid-cols-9 gap-3">
              {group.map((r) => (
                <KeyTag key={r.id} r={r} openEdit={() => openEdit(r)} setStatus={setStatus} del={() => del(r)} />
              ))}
            </div>
          </section>
        ))}
        {visible.length === 0 && (
          <div className="text-center py-10 text-ink-500 dark:text-ink-300 text-sm">
            Rien de {STATUSES[filter]?.short || 'ce statut'} pour l'instant.
          </div>
        )}
      </div>

      <FormModal open={open} setOpen={setOpen} edit={edit} form={form} setForm={setForm} save={save} />
    </div>
  );
}

function KeyTag({ r, openEdit, setStatus, del }) {
  const s = STATUSES[r.status] || STATUSES.available;
  const [menu, setMenu] = useState(false);
  return (
    <div className="relative">
      <button
        onClick={() => setMenu((m) => !m)}
        aria-expanded={menu}
        aria-haspopup="menu"
        aria-label={`Chambre ${r.number} · ${s.label}`}
        className={`w-full surface card-hover p-3 aspect-[4/5] flex flex-col justify-between text-left press-scale
          ${menu ? 'ring-1 ring-emerald-500 ring-offset-2 ring-offset-paper-100 dark:ring-offset-ink-900' : ''}`}>
        <div className="flex items-start justify-between">
          <div className="display text-2xl md:text-3xl leading-none text-ink-900 dark:text-paper-50">
            {r.number || '—'}
          </div>
          <span className={`w-1.5 h-1.5 rounded-full mt-1.5 ${s.dot} deco`} aria-hidden="true" />
        </div>
        <div className="space-y-0.5">
          <div className={`text-[10px] ${s.text}`}>{s.short}</div>
          <div className="text-[10px] text-ink-500 dark:text-ink-300 tabular-nums">{fmtAr(r.pricePerNight)}</div>
        </div>
      </button>
      {menu && (
        <>
          <div className="fixed inset-0 z-10" onClick={() => setMenu(false)} aria-hidden="true" />
          <div
            role="menu"
            className="absolute z-20 top-full mt-1 left-0 right-0 min-w-[200px] bg-paper-50 dark:bg-ink-800 border border-ink-200/70 dark:border-ink-700 rounded-md p-1 popover-shadow animate-scale-in"
            style={{ transformOrigin: 'top center' }}>
            <div className="px-3 py-2 border-b border-ink-200/50 dark:border-ink-700 mb-1">
              <div className="text-[10px] uppercase tracking-wide text-ink-400 dark:text-ink-500">Chambre</div>
              <div className="display text-lg text-ink-900 dark:text-paper-50">{r.number}</div>
              <div className="text-[11px] text-ink-500 dark:text-ink-300 capitalize">{r.type} · {pl(Number(r.capacity) || 0, 'pers.', 'pers.')}</div>
            </div>
            {r.status === 'cleaning' && (
              <MenuBtn icon={Sparkles} onClick={() => { setStatus(r, 'inspecting'); setMenu(false); }}>Nettoyée — à inspecter</MenuBtn>
            )}
            {r.status === 'inspecting' && (
              <MenuBtn icon={CheckCircle} onClick={() => { setStatus(r, 'available'); setMenu(false); }} tone="sage">Valider et libérer</MenuBtn>
            )}
            {r.status === 'maintenance' && (
              <MenuBtn icon={Wrench} onClick={() => { setStatus(r, 'cleaning'); setMenu(false); }}>Réparation OK</MenuBtn>
            )}
            {(r.status === 'available' || r.status === 'occupied') && (
              <MenuBtn icon={Wrench} onClick={() => { setStatus(r, 'maintenance'); setMenu(false); }}>Signaler maintenance</MenuBtn>
            )}
            <MenuBtn icon={Pencil} onClick={() => { openEdit(); setMenu(false); }}>Modifier la fiche</MenuBtn>
            <MenuBtn icon={Trash2} onClick={() => { del(); setMenu(false); }} tone="danger">Supprimer</MenuBtn>
          </div>
        </>
      )}
    </div>
  );
}

function MenuBtn({ icon: Icon, children, onClick, tone }) {
  const cls = tone === 'danger'
    ? 'text-red-600 hover:bg-red-50/60 dark:hover:bg-red-900/20'
    : tone === 'sage'
    ? 'text-sage-600 hover:bg-sage-50/60 dark:hover:bg-sage-700/20'
    : 'text-ink-700 dark:text-paper-100 hover:bg-paper-200/50 dark:hover:bg-ink-700/60';
  return (
    <button
      role="menuitem"
      onClick={onClick}
      className={`w-full text-left px-3 py-2 rounded-sm text-sm flex items-center gap-2.5 transition-colors ${cls}`}
      style={{ minHeight: 36, transition: 'background-color 120ms ease, color 120ms ease' }}>
      <Icon size={14} strokeWidth={1.75} />
      <span>{children}</span>
    </button>
  );
}

function FormModal({ open, setOpen, edit, form, setForm, save }) {
  return (
    <Modal open={open} onClose={() => setOpen(false)} title={edit ? 'Modifier la chambre' : 'Nouvelle chambre'}>
      <form onSubmit={save} className="space-y-4">
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="label">Numéro</label>
            <input className="input" value={form.number} onChange={(e) => setForm({ ...form, number: e.target.value })} required autoFocus placeholder="101" />
          </div>
          <div>
            <label className="label">Zone</label>
            <input className="input" value={form.zone} onChange={(e) => setForm({ ...form, zone: e.target.value })} placeholder="RDC, 1ᵉʳ, Bungalow A" />
          </div>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="label">Type</label>
            <select className="input" value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })}>
              <option value="standard">Standard</option>
              <option value="double">Double</option>
              <option value="suite">Suite</option>
              <option value="familiale">Familiale</option>
            </select>
          </div>
          <div>
            <label className="label">Capacité (pers.)</label>
            <input type="number" min="1" className="input" value={form.capacity} onChange={(e) => setForm({ ...form, capacity: e.target.value })} />
          </div>
        </div>
        <div>
          <label className="label">Tarif à la nuit (Ar)</label>
          <input type="number" min="0" className="input tabular-nums" value={form.pricePerNight} onChange={(e) => setForm({ ...form, pricePerNight: e.target.value })} required />
        </div>
        <div>
          <label className="label">Statut actuel</label>
          <select className="input" value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}>
            {Object.entries(STATUSES).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
          </select>
        </div>
        <div className="flex justify-end gap-3 pt-2">
          <button type="button" onClick={() => setOpen(false)} className="btn-text">Annuler</button>
          <button type="submit" className="btn-primary">{edit ? 'Enregistrer' : 'Ajouter la chambre'}</button>
        </div>
      </form>
    </Modal>
  );
}
