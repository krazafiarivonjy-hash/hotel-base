// Maintenance — signalement pannes (chambre + lieu commun), suivi réparation, historique + coûts.
// Dépendances : firestore/paths (maintenanceCol, roomsCol).
// Détacher : retirer 'maintenance' de Layout+App. Autonome, mais pose les chambres signalées en statut "maintenance" (via Rooms module).
// Étendre : photos panne, assignation à employé (via employees), devis réparation.

import { useEffect, useState } from 'react';
import { addDoc, deleteDoc, onSnapshot, updateDoc } from 'firebase/firestore';
import { maintenanceCol, maintenanceDoc, roomsCol, roomDoc } from '../firestore/paths.js';
import { fmtAr, fmtDate } from '../utils/format.js';
import Modal from '../components/Modal.jsx';
import { useToast } from '../contexts/ToastContext.jsx';
import { useConfirm } from '../components/ConfirmDialog.jsx';
import { Plus, CheckCircle, Trash2, AlertTriangle } from 'lucide-react';

const BLANK = { location: '', roomId: '', issue: '', priority: 'normale', cost: 0 };
const PRIORITIES = {
  basse:   'bg-paper-200/60 dark:bg-ink-700 text-ink-700 dark:text-paper-100',
  normale: 'text-emerald-600 dark:text-emerald-300',
  haute:   'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-300'
};

export default function Maintenance() {
  const [logs, setLogs] = useState([]);
  const [rooms, setRooms] = useState([]);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState(BLANK);
  const [filter, setFilter] = useState('open');
  const { toast } = useToast();
  const { confirm } = useConfirm();
  const [resolveOpen, setResolveOpen] = useState(null);
  const [resolveCost, setResolveCost] = useState(0);

  useEffect(() => onSnapshot(maintenanceCol(), (s) => setLogs(s.docs.map((d) => ({ id: d.id, ...d.data() })).sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0)))), []);
  useEffect(() => onSnapshot(roomsCol(), (s) => setRooms(s.docs.map((d) => ({ id: d.id, ...d.data() })))), []);

  const create = (e) => {
    e.preventDefault();
    const data = { ...form, cost: Number(form.cost) || 0, status: 'open', createdAt: Date.now() };
    addDoc(maintenanceCol(), data);
    if (form.roomId) updateDoc(roomDoc(form.roomId), { status: 'maintenance' });
    setForm(BLANK);
    setOpen(false);
    toast.success('Panne signalée');
  };

  const openResolve = (log) => { setResolveOpen(log); setResolveCost(log.cost || 0); };
  const doResolve = () => {
    updateDoc(maintenanceDoc(resolveOpen.id), { status: 'resolved', resolvedAt: Date.now(), cost: Number(resolveCost) || 0 });
    if (resolveOpen.roomId) updateDoc(roomDoc(resolveOpen.roomId), { status: 'cleaning' });
    setResolveOpen(null);
    toast.success('Panne résolue, chambre à nettoyer.');
  };

  const del = async (l) => {
    const ok = await confirm({ title: 'Supprimer signalement', message: 'Cette action est irréversible.', danger: true, confirmLabel: 'Supprimer' });
    if (!ok) return;
    deleteDoc(maintenanceDoc(l.id));
    toast.info('Signalement supprimé');
  };

  const visible = filter === 'all' ? logs : logs.filter((l) => l.status === filter);
  const roomsById = Object.fromEntries(rooms.map((r) => [r.id, r]));

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between flex-wrap gap-2">
        <h1 className="display text-2xl md:text-3xl font-medium text-ink-900 dark:text-paper-50">Maintenance</h1>
        <div className="flex gap-2">
          <select className="input w-auto" value={filter} onChange={(e) => setFilter(e.target.value)}>
            <option value="open">En cours</option>
            <option value="resolved">Résolues</option>
            <option value="all">Toutes</option>
          </select>
          <button onClick={() => { setForm(BLANK); setOpen(true); }} className="btn-primary"><Plus size={16} />Signaler panne</button>
        </div>
      </div>

      <div className="space-y-2">
        {visible.map((log) => {
          const room = roomsById[log.roomId];
          const prioCls = PRIORITIES[log.priority] || PRIORITIES.normale;
          return (
            <div key={log.id} className="card">
              <div className="flex items-start justify-between flex-wrap gap-2">
                <div className="flex-1">
                  <div className="flex items-center gap-2">
                    <AlertTriangle size={16} className="text-emerald-600 dark:text-emerald-300" />
                    <span className="font-semibold">{room ? `Chambre N° ${room.number}` : (log.location || 'Lieu commun')}</span>
                    <span className={`text-xs px-2 py-0.5 rounded ${prioCls}`}>{log.priority}</span>
                    {log.status === 'resolved' && <span className="text-xs text-sage-600 px-2 py-0.5 rounded">Résolu</span>}
                  </div>
                  <div className="text-sm mt-1 text-ink-700 dark:text-paper-100">{log.issue}</div>
                  <div className="text-xs text-ink-500 dark:text-ink-300 mt-1">
                    Signalé le {fmtDate(log.createdAt)}
                    {log.resolvedAt && ` · Résolu le ${fmtDate(log.resolvedAt)}`}
                    {log.cost > 0 && ` · Coût : ${fmtAr(log.cost)}`}
                  </div>
                </div>
                <div className="flex gap-1">
                  {log.status === 'open' && <button onClick={() => openResolve(log)} className="btn-ghost text-sage-600"><CheckCircle size={14} />Résoudre</button>}
                  <button onClick={() => del(log)} className="btn-ghost text-red-600"><Trash2 size={14} /></button>
                </div>
              </div>
            </div>
          );
        })}
        {visible.length === 0 && <div className="text-ink-500 dark:text-ink-300">Aucun signalement.</div>}
      </div>

      <Modal open={!!resolveOpen} onClose={() => setResolveOpen(null)} title="Clôturer la panne" size="sm">
        {resolveOpen && (
          <form onSubmit={(e) => { e.preventDefault(); doResolve(); }} className="space-y-3">
            <p className="text-sm text-ink-500 dark:text-ink-300">Entre le coût final de la réparation. La chambre passera en nettoyage.</p>
            <div>
              <label className="label">Coût final (Ar)</label>
              <input type="number" min="0" className="input" value={resolveCost} onChange={(e) => setResolveCost(e.target.value)} autoFocus />
            </div>
            <div className="flex gap-2">
              <button type="button" onClick={() => setResolveOpen(null)} className="btn-ghost flex-1">Annuler</button>
              <button type="submit" className="btn-primary flex-1">Clôturer</button>
            </div>
          </form>
        )}
      </Modal>

      <Modal open={open} onClose={() => setOpen(false)} title="Signaler une panne">
        <form onSubmit={create} className="space-y-3">
          <div>
            <label className="label">Chambre (facultatif)</label>
            <select className="input" value={form.roomId} onChange={(e) => setForm({ ...form, roomId: e.target.value, location: e.target.value ? '' : form.location })}>
              <option value="">— Lieu commun —</option>
              {rooms.map((r) => <option key={r.id} value={r.id}>N° {r.number}</option>)}
            </select>
          </div>
          {!form.roomId && (
            <div><label className="label">Lieu</label><input className="input" value={form.location} onChange={(e) => setForm({ ...form, location: e.target.value })} placeholder="Réception, resto, piscine..." /></div>
          )}
          <div><label className="label">Description</label><textarea className="input" rows="3" value={form.issue} onChange={(e) => setForm({ ...form, issue: e.target.value })} required /></div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="label">Priorité</label>
              <select className="input" value={form.priority} onChange={(e) => setForm({ ...form, priority: e.target.value })}>
                <option value="basse">Basse</option>
                <option value="normale">Normale</option>
                <option value="haute">Haute</option>
              </select>
            </div>
            <div><label className="label">Coût estimé</label><input type="number" min="0" className="input" value={form.cost} onChange={(e) => setForm({ ...form, cost: e.target.value })} /></div>
          </div>
          <button type="submit" className="btn-primary w-full">Signaler</button>
        </form>
      </Modal>
    </div>
  );
}
