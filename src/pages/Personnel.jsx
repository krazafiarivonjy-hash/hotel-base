// Personnel — fiches employés + pointage présences quotidien + calcul paie mensuelle avec avances déduites.
// Dépendances : firestore/paths (employees, attendances, payrolls), components/Modal.
// Détacher : retirer 'personnel' de Layout+App. Autonome.
// Étendre : planning hebdomadaire avec créneaux, heures sup, congés payés, bulletin de paie PDF.

import { useEffect, useMemo, useState } from 'react';
import { addDoc, deleteDoc, onSnapshot, updateDoc } from 'firebase/firestore';
import { employeesCol, employeeDoc, attendancesCol, attendanceDoc, payrollsCol, payrollDoc } from '../firestore/paths.js';
import { fmtAr, fmtDate, today, monthKey } from '../utils/format.js';
import Modal from '../components/Modal.jsx';
import { useToast } from '../contexts/ToastContext.jsx';
import { useConfirm } from '../components/ConfirmDialog.jsx';
import { Plus, Pencil, Trash2, Check, X, Minus } from 'lucide-react';

const EMP_BLANK = { name: '', role: '', phone: '', baseSalary: 0 };

export default function Personnel() {
  const [tab, setTab] = useState('employees');
  const [emps, setEmps] = useState([]);
  const [atts, setAtts] = useState([]);

  useEffect(() => onSnapshot(employeesCol(), (s) => setEmps(s.docs.map((d) => ({ id: d.id, ...d.data() })).sort((a, b) => a.name.localeCompare(b.name)))), []);
  useEffect(() => onSnapshot(attendancesCol(), (s) => setAtts(s.docs.map((d) => ({ id: d.id, ...d.data() })))), []);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between flex-wrap gap-2">
        <h1 className="display text-2xl md:text-3xl font-medium text-ink-900 dark:text-paper-50">Personnel</h1>
        <div className="flex gap-1 bg-paper-200/60 dark:bg-ink-700 p-1 rounded-lg" role="tablist" aria-label="Sections personnel">
          <TabBtn active={tab === 'employees'} onClick={() => setTab('employees')}>Employés</TabBtn>
          <TabBtn active={tab === 'attendance'} onClick={() => setTab('attendance')}>Présences</TabBtn>
          <TabBtn active={tab === 'payroll'} onClick={() => setTab('payroll')}>Paie</TabBtn>
        </div>
      </div>
      {tab === 'employees' && <EmployeesTab emps={emps} />}
      {tab === 'attendance' && <AttendanceTab emps={emps} atts={atts} />}
      {tab === 'payroll' && <PayrollTab emps={emps} atts={atts} />}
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

function EmployeesTab({ emps }) {
  const [open, setOpen] = useState(false);
  const [edit, setEdit] = useState(null);
  const [form, setForm] = useState(EMP_BLANK);
  const { toast } = useToast();
  const { confirm } = useConfirm();

  const save = (e) => {
    e.preventDefault();
    const data = { ...form, baseSalary: Number(form.baseSalary) || 0 };
    if (edit) updateDoc(employeeDoc(edit.id), data);
    else addDoc(employeesCol(), { ...data, createdAt: Date.now() });
    setOpen(false);
    toast.success(edit ? 'Employé mis à jour' : 'Employé ajouté');
  };

  const del = async (emp) => {
    const ok = await confirm({ title: 'Supprimer employé', message: `Retirer ${emp.name} ?`, danger: true, confirmLabel: 'Supprimer' });
    if (!ok) return;
    deleteDoc(employeeDoc(emp.id));
    toast.info('Employé supprimé');
  };

  return (
    <>
      <div className="flex justify-end">
        <button onClick={() => { setEdit(null); setForm(EMP_BLANK); setOpen(true); }} className="btn-primary"><Plus size={16} />Nouveau</button>
      </div>
      <div className="card overflow-x-auto">
        <table className="table">
          <thead><tr><th>Nom</th><th>Poste</th><th>Téléphone</th><th>Salaire base</th><th></th></tr></thead>
          <tbody>
            {emps.map((em) => (
              <tr key={em.id}>
                <td className="font-medium">{em.name}</td>
                <td>{em.role}</td>
                <td>{em.phone || '—'}</td>
                <td>{fmtAr(em.baseSalary)}</td>
                <td className="text-right">
                  <button onClick={() => { setEdit(em); setForm({ ...EMP_BLANK, ...em }); setOpen(true); }} className="btn-ghost"><Pencil size={14} /></button>
                  <button onClick={() => del(em)} className="btn-ghost text-red-600"><Trash2 size={14} /></button>
                </td>
              </tr>
            ))}
            {emps.length === 0 && <tr><td colSpan="5" className="text-center text-ink-400 dark:text-ink-500 py-6">Aucun employé</td></tr>}
          </tbody>
        </table>
      </div>

      <Modal open={open} onClose={() => setOpen(false)} title={edit ? 'Modifier employé' : 'Nouvel employé'}>
        <form onSubmit={save} className="space-y-3">
          <div><label className="label">Nom</label><input className="input" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required /></div>
          <div><label className="label">Poste</label><input className="input" value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })} placeholder="Réception, cuisine, ménage..." /></div>
          <div><label className="label">Téléphone</label><input className="input" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} /></div>
          <div><label className="label">Salaire base mensuel (Ar)</label><input type="number" min="0" className="input" value={form.baseSalary} onChange={(e) => setForm({ ...form, baseSalary: e.target.value })} /></div>
          <button type="submit" className="btn-primary w-full">Enregistrer</button>
        </form>
      </Modal>
    </>
  );
}

function AttendanceTab({ emps, atts }) {
  const [date, setDate] = useState(today());

  const setStatus = (empId, status) => {
    const existing = atts.find((a) => a.employeeId === empId && a.date === date);
    if (existing) updateDoc(attendanceDoc(existing.id), { status });
    else addDoc(attendancesCol(), { employeeId: empId, date, status, createdAt: Date.now() });
  };

  return (
    <>
      <div><label className="label">Date</label><input type="date" className="input w-auto" value={date} onChange={(e) => setDate(e.target.value)} /></div>
      <div className="card overflow-x-auto">
        <table className="table">
          <thead><tr><th>Employé</th><th>Poste</th><th className="text-center">Statut</th></tr></thead>
          <tbody>
            {emps.map((em) => {
              const att = atts.find((a) => a.employeeId === em.id && a.date === date);
              const st = att?.status;
              return (
                <tr key={em.id}>
                  <td className="font-medium">{em.name}</td>
                  <td className="text-ink-500 dark:text-ink-300">{em.role}</td>
                  <td className="text-right">
                    <div className="inline-flex gap-1">
                      <button onClick={() => setStatus(em.id, 'present')} className={`px-3 py-1 rounded text-sm ${st === 'present' ? 'text-sage-600 font-semibold' : 'hover:bg-paper-200/60 dark:bg-ink-700'}`}><Check size={14} className="inline" /> Présent</button>
                      <button onClick={() => setStatus(em.id, 'absent')} className={`px-3 py-1 rounded text-sm ${st === 'absent' ? 'bg-red-100 text-red-700 font-semibold' : 'hover:bg-paper-200/60 dark:bg-ink-700'}`}><X size={14} className="inline" /> Absent</button>
                      <button onClick={() => setStatus(em.id, 'off')} className={`px-3 py-1 rounded text-sm ${st === 'off' ? 'bg-ink-200 dark:bg-ink-600 text-ink-700 dark:text-paper-100 font-semibold' : 'hover:bg-paper-200/60 dark:bg-ink-700'}`}><Minus size={14} className="inline" /> Repos</button>
                    </div>
                  </td>
                </tr>
              );
            })}
            {emps.length === 0 && <tr><td colSpan="3" className="text-center text-ink-400 dark:text-ink-500 py-6">Aucun employé</td></tr>}
          </tbody>
        </table>
      </div>
    </>
  );
}

function PayrollTab({ emps, atts }) {
  const [month, setMonth] = useState(monthKey(new Date()));
  const [payrolls, setPayrolls] = useState([]);
  const [advanceOpen, setAdvanceOpen] = useState(null);
  const [advanceAmount, setAdvanceAmount] = useState(0);

  useEffect(() => onSnapshot(payrollsCol(), (s) => setPayrolls(s.docs.map((d) => ({ id: d.id, ...d.data() })))), []);

  const rows = useMemo(() => emps.map((em) => {
    const monthAtts = atts.filter((a) => a.employeeId === em.id && a.date?.startsWith(month));
    const present = monthAtts.filter((a) => a.status === 'present').length;
    const absent = monthAtts.filter((a) => a.status === 'absent').length;
    const existing = payrolls.find((p) => p.employeeId === em.id && p.month === month);
    const advance = existing?.advance || 0;
    const paid = existing?.paidAt;
    const solde = (em.baseSalary || 0) - advance;
    return { em, present, absent, advance, paid, solde, payrollId: existing?.id };
  }), [emps, atts, payrolls, month]);

  const addAdvance = () => {
    const em = advanceOpen;
    const existing = payrolls.find((p) => p.employeeId === em.id && p.month === month);
    const newAdv = (existing?.advance || 0) + Number(advanceAmount);
    if (existing) updateDoc(payrollDoc(existing.id), { advance: newAdv });
    else addDoc(payrollsCol(), { employeeId: em.id, month, advance: newAdv, createdAt: Date.now() });
    setAdvanceOpen(null);
    setAdvanceAmount(0);
  };

  return (
    <>
      <div><label className="label">Mois</label><input type="month" className="input w-auto" value={month} onChange={(e) => setMonth(e.target.value)} /></div>
      <div className="card overflow-x-auto">
        <table className="table">
          <thead><tr><th>Employé</th><th>Présents</th><th>Absents</th><th>Salaire</th><th>Avances</th><th>Solde</th><th></th></tr></thead>
          <tbody>
            {rows.map(({ em, present, absent, advance, solde }) => (
              <tr key={em.id}>
                <td className="font-medium">{em.name}</td>
                <td className="text-sage-600">{present}</td>
                <td className="text-red-700">{absent}</td>
                <td>{fmtAr(em.baseSalary || 0)}</td>
                <td>{fmtAr(advance)}</td>
                <td className="font-semibold text-emerald-700 dark:text-emerald-300">{fmtAr(solde)}</td>
                <td className="text-right">
                  <button onClick={() => setAdvanceOpen(em)} className="btn-ghost text-sm">Avance</button>
                </td>
              </tr>
            ))}
            {rows.length === 0 && <tr><td colSpan="7" className="text-center text-ink-400 dark:text-ink-500 py-6">Aucun employé</td></tr>}
          </tbody>
        </table>
      </div>

      <Modal open={!!advanceOpen} onClose={() => setAdvanceOpen(null)} title={advanceOpen ? `Avance — ${advanceOpen.name}` : ''}>
        <form onSubmit={(e) => { e.preventDefault(); addAdvance(); }} className="space-y-3">
          <div><label className="label">Montant (Ar)</label><input type="number" min="0" className="input" value={advanceAmount} onChange={(e) => setAdvanceAmount(e.target.value)} required /></div>
          <button type="submit" className="btn-primary w-full">Enregistrer avance</button>
        </form>
      </Modal>
    </>
  );
}
