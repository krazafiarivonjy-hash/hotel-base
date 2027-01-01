// Users — fiches utilisateurs avec rôle (patron / reception / serveur). Un user Firebase Auth est créé via Console ; cette page gère juste la fiche + rôle.
// Dépendances : firestore/paths (usersCol, userDoc), components/Modal.
// Détacher : retirer 'users' de Layout+App. AuthContext continuera à lire le rôle depuis users/{uid}.
// Étendre : créer les comptes Auth directement via Admin SDK (nécessite Cloud Function), ajouter droits fins par module.

import { useEffect, useState } from 'react';
import { deleteDoc, onSnapshot, setDoc, updateDoc } from 'firebase/firestore';
import { usersCol, userDoc } from '../firestore/paths.js';
import Modal from '../components/Modal.jsx';
import { useToast } from '../contexts/ToastContext.jsx';
import { useConfirm } from '../components/ConfirmDialog.jsx';
import { Plus, Pencil, Trash2 } from 'lucide-react';

const ROLES = { patron: 'Patron', reception: 'Réception', serveur: 'Serveur' };
const BLANK = { uid: '', email: '', name: '', role: 'reception' };

export default function UsersPage() {
  const [users, setUsers] = useState([]);
  const [open, setOpen] = useState(false);
  const [edit, setEdit] = useState(null);
  const [form, setForm] = useState(BLANK);
  const { toast } = useToast();
  const { confirm } = useConfirm();

  useEffect(() => onSnapshot(usersCol(), (s) => setUsers(s.docs.map((d) => ({ id: d.id, ...d.data() })))), []);

  const openNew = () => { setEdit(null); setForm(BLANK); setOpen(true); };
  const openEdit = (u) => { setEdit(u); setForm({ ...BLANK, ...u, uid: u.id }); setOpen(true); };

  const save = (e) => {
    e.preventDefault();
    const uid = form.uid || form.email;
    const data = { email: form.email, name: form.name, role: form.role, updatedAt: Date.now() };
    if (edit) updateDoc(userDoc(edit.id), data);
    else setDoc(userDoc(uid), { ...data, createdAt: Date.now() });
    setOpen(false);
    toast.success(edit ? 'Fiche mise à jour' : 'Utilisateur ajouté');
  };

  const del = async (u) => {
    const ok = await confirm({ title: 'Supprimer utilisateur', message: `Supprimer la fiche de ${u.email} ? Le compte Auth Firebase est à supprimer séparément dans la Console.`, danger: true, confirmLabel: 'Supprimer' });
    if (!ok) return;
    deleteDoc(userDoc(u.id));
    toast.info('Fiche supprimée');
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between flex-wrap gap-2">
        <h1 className="display text-2xl md:text-3xl font-medium text-ink-900 dark:text-paper-50">Utilisateurs</h1>
        <button onClick={openNew} className="btn-primary"><Plus size={16} />Nouveau</button>
      </div>

      <div className="card">
        <p className="text-sm text-ink-500 dark:text-ink-300 mb-3">
          Les comptes de connexion se créent dans la Console Firebase (Authentication → Add User). Cette page gère la fiche + le rôle lié au UID.
        </p>
        <table className="table">
          <thead><tr><th>Nom</th><th>Email</th><th>Rôle</th><th></th></tr></thead>
          <tbody>
            {users.map((u) => (
              <tr key={u.id}>
                <td>{u.name || '—'}</td>
                <td>{u.email}</td>
                <td><span className="text-xs bg-paper-200/60 dark:bg-ink-700 px-2 py-1 rounded uppercase">{ROLES[u.role] || u.role}</span></td>
                <td className="text-right">
                  <button onClick={() => openEdit(u)} className="btn-ghost"><Pencil size={14} /></button>
                  <button onClick={() => del(u)} className="btn-ghost text-red-600"><Trash2 size={14} /></button>
                </td>
              </tr>
            ))}
            {users.length === 0 && <tr><td colSpan="4" className="text-center text-ink-400 dark:text-ink-500 py-6">Aucun utilisateur</td></tr>}
          </tbody>
        </table>
      </div>

      <Modal open={open} onClose={() => setOpen(false)} title={edit ? 'Modifier utilisateur' : 'Nouvel utilisateur'}>
        <form onSubmit={save} className="space-y-3">
          {!edit && (
            <div>
              <label className="label">UID Firebase (facultatif, sinon email servira d'id)</label>
              <input className="input" value={form.uid} onChange={(e) => setForm({ ...form, uid: e.target.value })} />
            </div>
          )}
          <div>
            <label className="label">Email</label>
            <input type="email" className="input" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} required />
          </div>
          <div>
            <label className="label">Nom</label>
            <input className="input" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
          </div>
          <div>
            <label className="label">Rôle</label>
            <select className="input" value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })}>
              {Object.entries(ROLES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
          </div>
          <button type="submit" className="btn-primary w-full">Enregistrer</button>
        </form>
      </Modal>
    </div>
  );
}
