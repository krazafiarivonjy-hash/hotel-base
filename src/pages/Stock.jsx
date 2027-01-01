// DÉSACTIVÉ 2027-01-02 — retiré du NAV.
// Stock — articles restaurant/bar + fournisseurs + mouvements (entrée achat / sortie vente / ajustement inventaire) + alertes seuil bas.
// Dépendances : firestore/paths (stockItemsCol, stockMovesCol, suppliersCol), components/Modal.
// Détacher : retirer 'stock' de Layout+App. Autonome (pas lié au module Menu resto — les prix de vente restent dans menu_items).
// Étendre : lier stock_items ↔ menu_items (recette : 1 pizza = 200g farine), rapports valorisation stock, alertes push.

import { useEffect, useState } from 'react';
import { addDoc, deleteDoc, onSnapshot, updateDoc } from 'firebase/firestore';
import { stockItemsCol, stockItemDoc, stockMovesCol, suppliersCol, supplierDoc } from '../firestore/paths.js';
import { fmtAr, fmtDate } from '../utils/format.js';
import Modal from '../components/Modal.jsx';
import { useToast } from '../contexts/ToastContext.jsx';
import { useConfirm } from '../components/ConfirmDialog.jsx';
import { Plus, Pencil, Trash2, TrendingDown, TrendingUp, AlertTriangle } from 'lucide-react';

const ITEM_BLANK = { name: '', unit: 'pièce', currentQty: 0, minQty: 0, costPrice: 0, supplierId: '' };
const SUP_BLANK = { name: '', phone: '', notes: '' };

export default function Stock() {
  const [tab, setTab] = useState('items');
  const [items, setItems] = useState([]);
  const [suppliers, setSuppliers] = useState([]);
  const [moves, setMoves] = useState([]);

  useEffect(() => onSnapshot(stockItemsCol(), (s) => setItems(s.docs.map((d) => ({ id: d.id, ...d.data() })).sort((a, b) => a.name.localeCompare(b.name)))), []);
  useEffect(() => onSnapshot(suppliersCol(), (s) => setSuppliers(s.docs.map((d) => ({ id: d.id, ...d.data() })))), []);
  useEffect(() => onSnapshot(stockMovesCol(), (s) => setMoves(s.docs.map((d) => ({ id: d.id, ...d.data() })).sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0)))), []);

  const alerts = items.filter((i) => Number(i.currentQty) <= Number(i.minQty || 0));

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between flex-wrap gap-2">
        <h1 className="display text-2xl md:text-3xl font-medium text-ink-900 dark:text-paper-50">Stock resto</h1>
        <div className="flex gap-1 bg-paper-200/60 dark:bg-ink-700 p-1 rounded-lg" role="tablist" aria-label="Sections stock">
          <TabBtn active={tab === 'items'} onClick={() => setTab('items')}>Articles</TabBtn>
          <TabBtn active={tab === 'moves'} onClick={() => setTab('moves')}>Mouvements</TabBtn>
          <TabBtn active={tab === 'suppliers'} onClick={() => setTab('suppliers')}>Fournisseurs</TabBtn>
        </div>
      </div>

      {alerts.length > 0 && (
        <div className="card border-red-200 dark:border-red-900/40" style={{ backgroundColor: 'rgba(249, 66, 58, 0.06)' }}>
          <div className="flex items-center gap-2 text-red-700 dark:text-red-400 font-semibold mb-2"><AlertTriangle size={18} />Alerte stock bas ({alerts.length})</div>
          <ul className="text-sm space-y-1">
            {alerts.map((i) => <li key={i.id}>{i.name} — <strong>{i.currentQty}</strong> {i.unit} (seuil {i.minQty})</li>)}
          </ul>
        </div>
      )}

      {tab === 'items' && <ItemsTab items={items} suppliers={suppliers} />}
      {tab === 'moves' && <MovesTab moves={moves} items={items} />}
      {tab === 'suppliers' && <SuppliersTab suppliers={suppliers} />}
    </div>
  );
}

function TabBtn({ active, onClick, children }) {
  return (
    <button
      onClick={onClick}
      role="tab"
      aria-selected={active}
      className={`px-3 py-1 rounded text-sm transition-colors ${active
        ? 'bg-paper-50 dark:bg-ink-800 text-ink-900 dark:text-paper-50 font-medium'
        : 'text-ink-500 dark:text-ink-300 hover:text-ink-900 dark:hover:text-paper-50'}`}>
      {children}
    </button>
  );
}

function ItemsTab({ items, suppliers }) {
  const [open, setOpen] = useState(false);
  const [edit, setEdit] = useState(null);
  const [form, setForm] = useState(ITEM_BLANK);
  const [moveOpen, setMoveOpen] = useState(null);
  const [moveForm, setMoveForm] = useState({ type: 'in', qty: 0, notes: '' });
  const { toast } = useToast();
  const { confirm } = useConfirm();

  const save = (e) => {
    e.preventDefault();
    const data = { ...form, currentQty: Number(form.currentQty) || 0, minQty: Number(form.minQty) || 0, costPrice: Number(form.costPrice) || 0 };
    if (edit) updateDoc(stockItemDoc(edit.id), data);
    else addDoc(stockItemsCol(), { ...data, createdAt: Date.now() });
    setOpen(false);
    toast.success(edit ? 'Article mis à jour' : 'Article ajouté');
  };

  const del = async (it) => {
    const ok = await confirm({ title: 'Supprimer article', message: `Retirer "${it.name}" du stock ?`, danger: true, confirmLabel: 'Supprimer' });
    if (!ok) return;
    deleteDoc(stockItemDoc(it.id));
    toast.info('Article supprimé');
  };

  const doMove = (e) => {
    e.preventDefault();
    const it = moveOpen;
    const delta = (moveForm.type === 'in' ? 1 : -1) * Number(moveForm.qty);
    const newQty = Number(it.currentQty) + delta;
    addDoc(stockMovesCol(), { itemId: it.id, itemName: it.name, type: moveForm.type, qty: Number(moveForm.qty), notes: moveForm.notes, createdAt: Date.now() });
    updateDoc(stockItemDoc(it.id), { currentQty: newQty });
    setMoveOpen(null);
    setMoveForm({ type: 'in', qty: 0, notes: '' });
    toast.success(`${moveForm.type === 'in' ? 'Entrée' : 'Sortie'} ${moveForm.qty} ${it.unit} · ${it.name}`);
  };

  return (
    <>
      <div className="flex justify-end">
        <button onClick={() => { setEdit(null); setForm(ITEM_BLANK); setOpen(true); }} className="btn-primary"><Plus size={16} />Nouvel article</button>
      </div>

      <div className="card overflow-x-auto">
        <table className="table">
          <thead><tr><th>Article</th><th>Stock</th><th>Seuil</th><th>Prix achat</th><th>Fournisseur</th><th></th></tr></thead>
          <tbody>
            {items.map((i) => {
              const sup = suppliers.find((s) => s.id === i.supplierId);
              const low = Number(i.currentQty) <= Number(i.minQty || 0);
              return (
                <tr key={i.id}>
                  <td className="font-medium">{i.name}</td>
                  <td className={low ? 'text-red-600 font-bold' : ''}>{i.currentQty} {i.unit}</td>
                  <td className="text-ink-500 dark:text-ink-300">{i.minQty} {i.unit}</td>
                  <td>{fmtAr(i.costPrice)}</td>
                  <td className="text-ink-500 dark:text-ink-300">{sup?.name || '—'}</td>
                  <td className="text-right">
                    <button onClick={() => { setMoveOpen(i); setMoveForm({ type: 'in', qty: 0, notes: '' }); }} className="btn-ghost text-sage-600"><TrendingUp size={14} /></button>
                    <button onClick={() => { setMoveOpen(i); setMoveForm({ type: 'out', qty: 0, notes: '' }); }} className="btn-ghost text-red-600"><TrendingDown size={14} /></button>
                    <button onClick={() => { setEdit(i); setForm({ ...ITEM_BLANK, ...i }); setOpen(true); }} className="btn-ghost"><Pencil size={14} /></button>
                    <button onClick={() => del(i)} className="btn-ghost text-red-600"><Trash2 size={14} /></button>
                  </td>
                </tr>
              );
            })}
            {items.length === 0 && <tr><td colSpan="6" className="text-center text-ink-400 dark:text-ink-500 py-6">Aucun article</td></tr>}
          </tbody>
        </table>
      </div>

      <Modal open={open} onClose={() => setOpen(false)} title={edit ? 'Modifier article' : 'Nouvel article'}>
        <form onSubmit={save} className="space-y-3">
          <div><label className="label">Nom</label><input className="input" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required /></div>
          <div className="grid grid-cols-2 gap-3">
            <div><label className="label">Unité</label><input className="input" value={form.unit} onChange={(e) => setForm({ ...form, unit: e.target.value })} placeholder="kg, L, pièce" /></div>
            <div><label className="label">Stock actuel</label><input type="number" min="0" className="input" value={form.currentQty} onChange={(e) => setForm({ ...form, currentQty: e.target.value })} /></div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div><label className="label">Seuil alerte</label><input type="number" min="0" className="input" value={form.minQty} onChange={(e) => setForm({ ...form, minQty: e.target.value })} /></div>
            <div><label className="label">Prix achat unit</label><input type="number" min="0" className="input" value={form.costPrice} onChange={(e) => setForm({ ...form, costPrice: e.target.value })} /></div>
          </div>
          <div>
            <label className="label">Fournisseur</label>
            <select className="input" value={form.supplierId} onChange={(e) => setForm({ ...form, supplierId: e.target.value })}>
              <option value="">—</option>
              {suppliers.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
          </div>
          <button type="submit" className="btn-primary w-full">Enregistrer</button>
        </form>
      </Modal>

      <Modal open={!!moveOpen} onClose={() => setMoveOpen(null)} title={moveOpen ? `${moveForm.type === 'in' ? 'Entrée' : 'Sortie'} — ${moveOpen.name}` : ''}>
        <form onSubmit={doMove} className="space-y-3">
          <div><label className="label">Quantité</label><input type="number" min="1" className="input" value={moveForm.qty} onChange={(e) => setMoveForm({ ...moveForm, qty: e.target.value })} required /></div>
          <div><label className="label">Note</label><input className="input" value={moveForm.notes} onChange={(e) => setMoveForm({ ...moveForm, notes: e.target.value })} placeholder="Achat fournisseur, inventaire, casse..." /></div>
          <button type="submit" className="btn-primary w-full">Valider</button>
        </form>
      </Modal>
    </>
  );
}

function MovesTab({ moves }) {
  return (
    <div className="card overflow-x-auto">
      <table className="table">
        <thead><tr><th>Date</th><th>Article</th><th>Type</th><th>Quantité</th><th>Note</th></tr></thead>
        <tbody>
          {moves.map((m) => (
            <tr key={m.id}>
              <td className="text-ink-500 dark:text-ink-300">{fmtDate(m.createdAt)}</td>
              <td className="font-medium">{m.itemName}</td>
              <td><span className={`text-xs px-2 py-1 rounded ${m.type === 'in' ? 'text-sage-600' : 'text-red-500'}`}>{m.type === 'in' ? 'Entrée' : 'Sortie'}</span></td>
              <td>{m.qty}</td>
              <td className="text-ink-500 dark:text-ink-300">{m.notes || '—'}</td>
            </tr>
          ))}
          {moves.length === 0 && <tr><td colSpan="5" className="text-center text-ink-400 dark:text-ink-500 py-6">Aucun mouvement</td></tr>}
        </tbody>
      </table>
    </div>
  );
}

function SuppliersTab({ suppliers }) {
  const [open, setOpen] = useState(false);
  const [edit, setEdit] = useState(null);
  const [form, setForm] = useState(SUP_BLANK);
  const { toast } = useToast();
  const { confirm } = useConfirm();

  const save = (e) => {
    e.preventDefault();
    if (edit) updateDoc(supplierDoc(edit.id), form);
    else addDoc(suppliersCol(), { ...form, createdAt: Date.now() });
    setOpen(false);
    toast.success(edit ? 'Fournisseur mis à jour' : 'Fournisseur ajouté');
  };

  const del = async (s) => {
    const ok = await confirm({ title: 'Supprimer fournisseur', message: `Retirer ${s.name} ?`, danger: true, confirmLabel: 'Supprimer' });
    if (!ok) return;
    deleteDoc(supplierDoc(s.id));
    toast.info('Fournisseur supprimé');
  };

  return (
    <>
      <div className="flex justify-end">
        <button onClick={() => { setEdit(null); setForm(SUP_BLANK); setOpen(true); }} className="btn-primary"><Plus size={16} />Nouveau fournisseur</button>
      </div>
      <div className="card overflow-x-auto">
        <table className="table">
          <thead><tr><th>Nom</th><th>Téléphone</th><th>Notes</th><th></th></tr></thead>
          <tbody>
            {suppliers.map((s) => (
              <tr key={s.id}>
                <td className="font-medium">{s.name}</td>
                <td>{s.phone || '—'}</td>
                <td className="text-ink-500 dark:text-ink-300">{s.notes || '—'}</td>
                <td className="text-right">
                  <button onClick={() => { setEdit(s); setForm({ ...SUP_BLANK, ...s }); setOpen(true); }} className="btn-ghost"><Pencil size={14} /></button>
                  <button onClick={() => del(s)} className="btn-ghost text-red-600"><Trash2 size={14} /></button>
                </td>
              </tr>
            ))}
            {suppliers.length === 0 && <tr><td colSpan="4" className="text-center text-ink-400 dark:text-ink-500 py-6">Aucun fournisseur</td></tr>}
          </tbody>
        </table>
      </div>
      <Modal open={open} onClose={() => setOpen(false)} title={edit ? 'Modifier fournisseur' : 'Nouveau fournisseur'}>
        <form onSubmit={save} className="space-y-3">
          <div><label className="label">Nom</label><input className="input" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required /></div>
          <div><label className="label">Téléphone</label><input className="input" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} /></div>
          <div><label className="label">Notes</label><textarea className="input" rows="2" value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} /></div>
          <button type="submit" className="btn-primary w-full">Enregistrer</button>
        </form>
      </Modal>
    </>
  );
}
