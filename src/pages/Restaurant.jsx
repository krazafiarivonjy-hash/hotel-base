// Restaurant — menu CRUD catégorisé + prise commande (panier) → paiement cash OU ajout note chambre OU addition table.
// Dépendances : firestore/paths (menu_items, orders, invoices, payments), components/Modal.
// Détacher : retirer 'restaurant' de Layout+App. Factures continueront à afficher les commandes resto déjà créées (via orders.invoiceId).
// Étendre : modificateurs (sans oignon / saignant), tables/salles, ticket cuisine impression, happy hour.

import { useEffect, useState } from 'react';
import { addDoc, deleteDoc, onSnapshot, query, updateDoc, where } from 'firebase/firestore';
import { menuItemsCol, menuItemDoc, ordersCol, invoicesCol, invoiceDoc, paymentsCol } from '../firestore/paths.js';
import { fmtAr } from '../utils/format.js';
import Modal from '../components/Modal.jsx';
import { useToast } from '../contexts/ToastContext.jsx';
import { useConfirm } from '../components/ConfirmDialog.jsx';
import { Plus, Pencil, Trash2, ShoppingCart, Minus } from 'lucide-react';

const BLANK = { name: '', category: 'plat', price: 0 };
const CATS = { boisson: 'Boisson', entree: 'Entrée', plat: 'Plat', dessert: 'Dessert', autre: 'Autre' };

export default function Restaurant() {
  const [tab, setTab] = useState('order');
  const [items, setItems] = useState([]);
  useEffect(() => onSnapshot(menuItemsCol(), (s) => setItems(s.docs.map((d) => ({ id: d.id, ...d.data() })).sort((a, b) => a.name.localeCompare(b.name)))), []);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between flex-wrap gap-2">
        <h1 className="display text-2xl md:text-3xl font-medium text-ink-900 dark:text-paper-50">Restaurant</h1>
        <div className="flex gap-1 bg-paper-200/60 dark:bg-ink-700 p-1 rounded-lg" role="tablist" aria-label="Sections restaurant">
          <TabBtn active={tab === 'order'} onClick={() => setTab('order')}>Commande</TabBtn>
          <TabBtn active={tab === 'menu'} onClick={() => setTab('menu')}>Menu</TabBtn>
        </div>
      </div>
      {tab === 'menu' ? <MenuTab items={items} /> : <OrderTab items={items} />}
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

function MenuTab({ items }) {
  const [open, setOpen] = useState(false);
  const [edit, setEdit] = useState(null);
  const [form, setForm] = useState(BLANK);
  const { toast } = useToast();
  const { confirm } = useConfirm();

  const save = (e) => {
    e.preventDefault();
    const data = { ...form, price: Number(form.price) || 0 };
    if (edit) updateDoc(menuItemDoc(edit.id), data);
    else addDoc(menuItemsCol(), { ...data, createdAt: Date.now() });
    setOpen(false);
    toast.success(edit ? 'Article mis à jour' : 'Article ajouté');
  };

  const del = async (it) => {
    const ok = await confirm({ title: 'Supprimer article', message: `Retirer "${it.name}" du menu ?`, danger: true, confirmLabel: 'Supprimer' });
    if (!ok) return;
    deleteDoc(menuItemDoc(it.id));
    toast.info('Article supprimé');
  };

  const groups = Object.entries(CATS).map(([k, label]) => [k, label, items.filter((i) => i.category === k)]);

  return (
    <>
      <div className="flex justify-end">
        <button onClick={() => { setEdit(null); setForm(BLANK); setOpen(true); }} className="btn-primary"><Plus size={16} />Nouvel article</button>
      </div>
      {groups.map(([k, label, group]) => group.length > 0 && (
        <section key={k} className="card">
          <div className="text-sm font-semibold text-ink-500 dark:text-ink-300 mb-2">{label}</div>
          <div className="divide-y">
            {group.map((it) => (
              <div key={it.id} className="flex items-center justify-between py-2">
                <div><div className="font-medium">{it.name}</div><div className="text-sm text-ink-500 dark:text-ink-300">{fmtAr(it.price)}</div></div>
                <div className="flex gap-1">
                  <button onClick={() => { setEdit(it); setForm({ ...BLANK, ...it }); setOpen(true); }} className="btn-ghost"><Pencil size={14} /></button>
                  <button onClick={() => del(it)} className="btn-ghost text-red-600"><Trash2 size={14} /></button>
                </div>
              </div>
            ))}
          </div>
        </section>
      ))}
      {items.length === 0 && (
        <div className="card text-center py-10">
          <div className="text-ink-700 dark:text-paper-100">Carte vide.</div>
          <div className="text-sm text-ink-500 dark:text-ink-300 mt-1">
            Ajoute un premier article — les clients pourront commander depuis l'onglet Commande.
          </div>
        </div>
      )}

      <Modal open={open} onClose={() => setOpen(false)} title={edit ? 'Modifier article' : 'Nouvel article'}>
        <form onSubmit={save} className="space-y-3">
          <div><label className="label">Nom</label><input className="input" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required /></div>
          <div><label className="label">Catégorie</label><select className="input" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>{Object.entries(CATS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></div>
          <div><label className="label">Prix (Ar)</label><input type="number" min="0" className="input" value={form.price} onChange={(e) => setForm({ ...form, price: e.target.value })} required /></div>
          <button type="submit" className="btn-primary w-full">Enregistrer</button>
        </form>
      </Modal>
    </>
  );
}

function OrderTab({ items }) {
  const [cart, setCart] = useState([]);
  const [invoices, setInvoices] = useState([]);
  const [target, setTarget] = useState('cash');
  const [payMethod, setPayMethod] = useState('especes');
  const [tableLabel, setTableLabel] = useState('');
  const { toast } = useToast();

  useEffect(() => onSnapshot(query(invoicesCol(), where('status', '==', 'open')), (s) => setInvoices(s.docs.map((d) => ({ id: d.id, ...d.data() })))), []);

  const add = (it) => setCart((c) => {
    const ex = c.find((x) => x.id === it.id);
    if (ex) return c.map((x) => x.id === it.id ? { ...x, qty: x.qty + 1 } : x);
    return [...c, { id: it.id, name: it.name, price: it.price, qty: 1, category: it.category || 'autre' }];
  });
  const inc = (id) => setCart((c) => c.map((x) => x.id === id ? { ...x, qty: x.qty + 1 } : x));
  const dec = (id) => setCart((c) => c.flatMap((x) => x.id === id ? (x.qty > 1 ? [{ ...x, qty: x.qty - 1 }] : []) : [x]));
  const total = cart.reduce((s, x) => s + x.qty * x.price, 0);

  const submit = () => {
    if (cart.length === 0) return;
    const isInvoice = target !== 'cash' && target !== 'table';
    const isTable = target === 'table';
    const order = {
      // category stockée par item pour rapports détaillés (voir Reports.jsx)
      items: cart.map((x) => ({ id: x.id, name: x.name, qty: x.qty, price: x.price, category: x.category || 'autre' })),
      total, createdAt: Date.now(),
      invoiceId: isInvoice ? target : null,
      tableLabel: isTable ? tableLabel : null,
      paymentMethod: isInvoice || isTable ? null : payMethod,
      status: isInvoice ? 'billed' : isTable ? 'open_table' : 'paid'
    };
    addDoc(ordersCol(), order);
    if (isInvoice) {
      const inv = invoices.find((i) => i.id === target);
      updateDoc(invoiceDoc(target), { total: (inv?.total || 0) + total });
    }
    if (!isInvoice && !isTable) {
      addDoc(paymentsCol(), { amount: total, method: payMethod, source: 'restaurant', createdAt: Date.now(), guestName: '—' });
    }
    setCart([]);
    toast.success(isInvoice ? 'Ajouté à la note de la chambre' : isTable ? `Addition ouverte · ${tableLabel || 'Table'}` : 'Commande encaissée');
  };

  const groups = Object.entries(CATS).map(([k, label]) => [k, label, items.filter((i) => i.category === k)]);

  return (
    <div className="grid lg:grid-cols-3 gap-4">
      <div className="lg:col-span-2 space-y-3">
        {groups.map(([k, label, group]) => group.length > 0 && (
          <section key={k}>
            <div className="text-sm font-semibold text-ink-500 dark:text-ink-300 mb-1">{label}</div>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {group.map((it) => (
                <button key={it.id} onClick={() => add(it)} className="card text-left card-hover press-scale">
                  <div className="font-medium text-sm">{it.name}</div>
                  <div className="text-xs text-ink-500 dark:text-ink-300 mt-1">{fmtAr(it.price)}</div>
                </button>
              ))}
            </div>
          </section>
        ))}
        {items.length === 0 && (
          <div className="card text-center py-10">
            <div className="text-ink-700 dark:text-paper-100">Menu vide.</div>
            <div className="text-sm text-ink-500 dark:text-ink-300 mt-1">
              Ouvre l'onglet Menu pour ajouter les articles à la carte.
            </div>
          </div>
        )}
      </div>

      <div className="card space-y-3 lg:sticky lg:top-4 h-fit">
        <div className="flex items-center gap-2 font-semibold"><ShoppingCart size={18} />Panier</div>
        {cart.length === 0 && (
          <div className="text-sm text-ink-500 dark:text-ink-300">
            Tape sur un article pour l'ajouter.
          </div>
        )}
        {cart.map((x) => (
          <div key={x.id} className="flex items-center justify-between text-sm">
            <span className="flex-1 truncate">{x.name}</span>
            <div className="flex items-center gap-1">
              <button onClick={() => dec(x.id)} className="btn-ghost p-1"><Minus size={12} /></button>
              <span className="w-6 text-center">{x.qty}</span>
              <button onClick={() => inc(x.id)} className="btn-ghost p-1"><Plus size={12} /></button>
            </div>
            <span className="w-20 text-right font-medium">{fmtAr(x.qty * x.price)}</span>
          </div>
        ))}
        {cart.length > 0 && (
          <>
            <div className="border-t pt-2 flex justify-between font-bold"><span>Total</span><span>{fmtAr(total)}</span></div>
            <div>
              <label className="label">Destination</label>
              <select className="input" value={target} onChange={(e) => setTarget(e.target.value)}>
                <option value="cash">Paiement direct (cash)</option>
                <option value="table">Addition table</option>
                {invoices.map((inv) => <option key={inv.id} value={inv.id}>Chambre — {inv.guestName}</option>)}
              </select>
            </div>
            {target === 'cash' && (
              <div>
                <label className="label">Moyen</label>
                <select className="input" value={payMethod} onChange={(e) => setPayMethod(e.target.value)}>
                  <option value="especes">Espèces</option>
                  <option value="mvola">MVola</option>
                  <option value="orange">Orange</option>
                  <option value="cb">CB</option>
                </select>
              </div>
            )}
            {target === 'table' && (
              <div>
                <label className="label">Table / référence</label>
                <input className="input" value={tableLabel} onChange={(e) => setTableLabel(e.target.value)} placeholder="Table 5" />
              </div>
            )}
            <button onClick={submit} className="btn-primary w-full">Valider</button>
          </>
        )}
      </div>
    </div>
  );
}
