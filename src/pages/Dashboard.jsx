// Accueil — tableau de clefs. Chaque chambre = une tuile numérotée lisible en un balayage.
// Sous le tableau : une ligne inline "Ce soir" (libres · occupées · arrivées · CA).
// 0 chambres → empty state qui nomme la prochaine étape.

import { useEffect, useState } from 'react';
import { addDoc, getDocs, onSnapshot, query, where } from 'firebase/firestore';
import { roomsCol, reservationsCol, paymentsCol } from '../firestore/paths.js';
import { today, fmtAr } from '../utils/format.js';
import { BedDouble } from 'lucide-react';

let seedRunning = false;
function seedDemo(existingCount) {
  if (!window.location.search.includes('seed')) return;
  if (existingCount > 0) return;
  if (seedRunning) return;
  seedRunning = true;
  const rooms = [
    { number: '101', type: 'standard', capacity: 2, pricePerNight: 80000, status: 'available', zone: 'RDC', _occ: null },
    { number: '102', type: 'standard', capacity: 2, pricePerNight: 80000, status: 'occupied', zone: 'RDC', _occ: 'Rakoto' },
    { number: '103', type: 'double', capacity: 2, pricePerNight: 95000, status: 'cleaning', zone: 'RDC', _occ: null },
    { number: '104', type: 'standard', capacity: 2, pricePerNight: 80000, status: 'available', zone: 'RDC', _occ: null },
    { number: '201', type: 'suite', capacity: 3, pricePerNight: 150000, status: 'occupied', zone: '1er étage', _occ: 'Hanitra' },
    { number: '202', type: 'double', capacity: 2, pricePerNight: 95000, status: 'available', zone: '1er étage', _occ: null },
    { number: '203', type: 'double', capacity: 2, pricePerNight: 95000, status: 'inspecting', zone: '1er étage', _occ: null },
    { number: '204', type: 'suite', capacity: 3, pricePerNight: 150000, status: 'maintenance', zone: '1er étage', _occ: null },
    { number: 'B1', type: 'familiale', capacity: 4, pricePerNight: 180000, status: 'occupied', zone: 'Bungalow', _occ: 'Solofo' },
    { number: 'B2', type: 'familiale', capacity: 4, pricePerNight: 180000, status: 'available', zone: 'Bungalow', _occ: null }
  ];
  rooms.forEach((r) => {
    const { _occ, ...doc } = r;
    const ref = addDoc(roomsCol(), { ...doc, createdAt: Date.now() });
    if (_occ) {
      ref.then((docRef) => addDoc(reservationsCol(), { roomId: docRef.id, guestName: _occ, status: 'checked_in', checkIn: new Date().toISOString().slice(0, 10), pricePerNight: r.pricePerNight }));
    }
  });
}

const STATUS_DOT = {
  available: 'bg-sage-500',
  occupied: 'bg-lamp-500',
  cleaning: 'bg-red-300',
  inspecting: 'bg-dusk-500',
  maintenance: 'bg-red-600'
};

const STATUS_LABEL = {
  available: 'libre',
  occupied: 'occupée',
  cleaning: 'à nettoyer',
  inspecting: 'à inspecter',
  maintenance: 'maintenance'
};

export default function Dashboard({ setPage }) {
  const [rooms, setRooms] = useState([]);
  const [resas, setResas] = useState([]);
  const [payments, setPayments] = useState([]);

  useEffect(() => onSnapshot(roomsCol(), (s) => {
    const list = s.docs.map((d) => ({ id: d.id, ...d.data() }));
    list.sort((a, b) => (a.number || '').localeCompare(b.number || '', undefined, { numeric: true }));
    setRooms(list);
    seedDemo(list.length);
  }), []);

  useEffect(() => onSnapshot(
    query(reservationsCol(), where('status', 'in', ['confirmed', 'checked_in'])),
    (s) => setResas(s.docs.map((d) => ({ id: d.id, ...d.data() })))
  ), []);

  useEffect(() => onSnapshot(paymentsCol(), (s) =>
    setPayments(s.docs.map((d) => ({ id: d.id, ...d.data() })))
  ), []);

  const t = today();
  const occupied = rooms.filter((r) => r.status === 'occupied').length;
  const free = rooms.filter((r) => r.status === 'available').length;
  const arrivals = resas.filter((r) => r.checkIn === t && r.status === 'confirmed').length;
  // CA du jour = somme des paiements encaissés aujourd'hui (facture + resto cash).
  // Borne journée locale [00:00, 24:00).
  const dayStart = new Date(); dayStart.setHours(0, 0, 0, 0);
  const caToday = payments
    .filter((p) => (p.createdAt || 0) >= dayStart.getTime())
    .reduce((s, p) => s + (p.amount || 0), 0);

  // Find occupant for each occupied room
  const occupantByRoom = {};
  resas.filter((r) => r.status === 'checked_in').forEach((r) => {
    if (r.roomId) occupantByRoom[r.roomId] = r.guestName || '';
  });

  if (rooms.length === 0) {
    return (
      <div className="max-w-xl">
        <h1 className="display text-4xl md:text-5xl text-ink-900 dark:text-paper-50 font-medium">Le tableau est nu.</h1>
        <p className="mt-3 text-ink-500 dark:text-ink-300 leading-relaxed">
          Ajoutez vos chambres pour voir l'hôtel d'un coup d'œil — qui dort, qui arrive, qui attend une clef.
        </p>
        <button
          onClick={() => setPage && setPage('rooms')}
          className="btn-primary mt-6">
          <BedDouble size={15} strokeWidth={1.75} />
          Ajouter la première chambre
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-10">
      {/* Key board — the signature moment */}
      <section>
        <header className="flex items-baseline justify-between mb-4">
          <h1 className="display text-2xl md:text-3xl text-ink-900 dark:text-paper-50 font-medium">Tableau de clefs</h1>
          <div className="text-xs text-ink-500 dark:text-ink-300">
            <span className="tabular-nums">{rooms.length}</span> chambres
          </div>
        </header>
        <div className="grid grid-cols-3 sm:grid-cols-5 md:grid-cols-7 lg:grid-cols-9 gap-3">
          {rooms.map((r) => (
            <KeyTag key={r.id} room={r} occupant={occupantByRoom[r.id]} />
          ))}
        </div>
      </section>

      {/* Ce soir — one-line ledger summary, no tiles */}
      <section>
        <div className="rule pt-6">
          <div className="section-title mb-3">Ce soir</div>
          <dl className="grid grid-cols-2 md:grid-cols-4 gap-6">
            <LedgerStat label="Libres" value={free} />
            <LedgerStat label="Occupées" value={occupied} />
            <LedgerStat label="Arrivées attendues" value={arrivals} />
            <LedgerStat label="Encaissé aujourd'hui" value={fmtAr(caToday)} />
          </dl>
        </div>
      </section>

      {/* Legend — small ink line */}
      <div className="flex flex-wrap gap-x-5 gap-y-2 text-[11px] text-ink-500 dark:text-ink-300">
        {Object.entries(STATUS_LABEL).map(([k, l]) => (
          <span key={k} className="flex items-center gap-1.5">
            <span className={`w-1.5 h-1.5 rounded-full ${STATUS_DOT[k]}`} aria-hidden="true" />
            {l}
          </span>
        ))}
      </div>
    </div>
  );
}

function KeyTag({ room, occupant }) {
  const status = STATUS_DOT[room.status] || STATUS_DOT.available;
  const initial = occupant ? occupant.trim().charAt(0).toUpperCase() : '';
  const label = room.status === 'occupied' && initial
    ? `${initial}. · occupée`
    : STATUS_LABEL[room.status] || '—';
  return (
    <div
      className="surface card-hover p-3 aspect-[4/5] flex flex-col justify-between relative"
      title={`Chambre ${room.number} · ${STATUS_LABEL[room.status] || room.status}${occupant ? ` · ${occupant}` : ''}`}>
      <span className={`absolute top-2 right-2 w-1.5 h-1.5 rounded-full ${status} deco`} aria-hidden="true" />
      <div className="display text-2xl md:text-3xl text-ink-900 dark:text-paper-50 leading-none">
        {room.number || '—'}
      </div>
      <div className={`text-[10px] truncate ${room.status === 'occupied' && initial ? 'text-ink-700 dark:text-paper-100 font-medium' : 'text-ink-500 dark:text-ink-300'}`}>
        {label}
      </div>
    </div>
  );
}

function LedgerStat({ label, value }) {
  return (
    <div>
      <dt className="text-xs text-ink-500 dark:text-ink-300">{label}</dt>
      <dd className="display text-3xl md:text-4xl text-ink-900 dark:text-paper-50 mt-1 tabular-nums leading-none">
        {value}
      </dd>
    </div>
  );
}
