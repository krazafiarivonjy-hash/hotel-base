// Layout — tableau de réception. Surface paper/ink, wordmark display serif, nav ink-dot,
// pas d'underline rouge, pas de badge rôle brand, nuit affichée dans le header.

import { useState } from 'react';
import { useAuth } from '../contexts/AuthContext.jsx';
import { BedDouble, CalendarRange, Receipt, UtensilsCrossed, Wallet, BarChart3, Users, UserCog, Wrench, LogOut, Home, Menu, X, Moon, Sun } from 'lucide-react';

// Stock resto désactivé 2027-01-02 — fichier conservé, entrée retirée du NAV.
const NAV = [
  { key: 'dashboard', label: 'Accueil', icon: Home, group: 'main' },
  { key: 'rooms', label: 'Chambres', icon: BedDouble, group: 'main' },
  { key: 'reservations', label: 'Réservations', icon: CalendarRange, group: 'main' },
  { key: 'invoices', label: 'Factures', icon: Receipt, group: 'main' },
  { key: 'restaurant', label: 'Resto', icon: UtensilsCrossed, group: 'main' },
  { key: 'cash', label: 'Caisse', icon: Wallet, group: 'gestion' },
  { key: 'reports', label: 'Rapports', icon: BarChart3, group: 'gestion' },
  { key: 'personnel', label: 'Personnel', icon: UserCog, group: 'gestion' },
  { key: 'maintenance', label: 'Maintenance', icon: Wrench, group: 'gestion' },
  { key: 'users', label: 'Utilisateurs', icon: Users, group: 'admin' }
];

const PRIMARY_IDS = ['dashboard', 'rooms', 'reservations', 'invoices', 'restaurant'];
const MOBILE_BAR = ['dashboard', 'rooms', 'reservations', 'invoices', 'restaurant'];

const NIGHT_FMT = new Intl.DateTimeFormat('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' });

export default function Layout({ page, setPage, children }) {
  const { user, role, logout } = useAuth();
  const [open, setOpen] = useState(false);
  const [dark, setDark] = useState(() => document.documentElement.classList.contains('dark'));
  const go = (k) => { setPage(k); setOpen(false); };

  const toggleDark = () => {
    const next = !dark;
    setDark(next);
    document.documentElement.classList.toggle('dark', next);
  };

  const night = NIGHT_FMT.format(new Date());

  return (
    <div className="min-h-dvh bg-paper-100 dark:bg-ink-900 flex flex-col">
      {/* Header — paper surface, hairline bottom, wordmark serif */}
      <header className="bg-paper-50 dark:bg-ink-900 border-b border-ink-200/70 dark:border-ink-700 sticky top-0 z-30 safe-area-pt">
        <div className="max-w-7xl mx-auto px-4 md:px-6">
          {/* Row 1 — wordmark + context + actions */}
          <div className="flex items-baseline justify-between py-3 md:py-4 gap-3">
            <div className="flex items-baseline gap-4 min-w-0">
              <button onClick={() => setOpen(true)} className="md:hidden p-2 -ml-2 press-scale text-ink-500 dark:text-ink-300" aria-label="Menu">
                <Menu size={20} />
              </button>
              <div className="flex items-baseline gap-3 min-w-0">
                <div className="display text-2xl md:text-[28px] leading-none text-ink-900 dark:text-paper-50 font-medium tracking-tight">
                  Hotel Base
                </div>
                <div className="hidden sm:flex items-baseline gap-2 text-xs text-ink-500 dark:text-ink-300 truncate">
                  <span className="opacity-60">Nuit du</span>
                  <span className="capitalize">{night}</span>
                </div>
              </div>
            </div>
            <div className="flex items-center gap-1">
              <div className="hidden md:flex items-baseline gap-2 text-xs text-ink-500 dark:text-ink-300 mr-2">
                <span className="truncate max-w-[180px]">{user?.email}</span>
                <span className="opacity-40">·</span>
                <span className="capitalize">{role}</span>
              </div>
              <button onClick={toggleDark} className="p-2 press-scale text-ink-500 dark:text-ink-300 hover:text-emerald-600 dark:hover:text-emerald-300" aria-label={dark ? 'Mode clair' : 'Mode sombre'}>
                {dark ? <Sun size={17} /> : <Moon size={17} />}
              </button>
              <button onClick={logout} className="p-2 press-scale text-ink-500 dark:text-ink-300 hover:text-red-600" aria-label="Déconnexion">
                <LogOut size={17} />
              </button>
            </div>
          </div>

          {/* Row 2 — tabs desktop, ink dot indicator */}
          <nav className="hidden md:flex gap-0.5 -mb-px" aria-label="Sections">
            {NAV.map((tab) => {
              const Icon = tab.icon;
              const active = page === tab.key;
              return (
                <button
                  key={tab.key}
                  onClick={() => go(tab.key)}
                  className={`relative flex items-center gap-2 px-3 py-3 text-[13px] press-scale ${active ? 'text-ink-900 dark:text-paper-50 font-medium' : 'text-ink-500 dark:text-ink-300'}`}
                  style={{ transition: 'color 150ms ease', minHeight: 44 }}
                  aria-current={active ? 'page' : undefined}>
                  <Icon size={14} strokeWidth={1.75} />
                  <span>{tab.label}</span>
                  {active && (
                    <span
                      className="absolute left-1/2 bottom-0.5 w-1 h-1 rounded-full bg-emerald-500 animate-underline deco"
                      style={{ transform: 'translateX(-50%)' }}
                      aria-hidden="true"
                    />
                  )}
                </button>
              );
            })}
          </nav>
        </div>
      </header>

      {/* Mobile drawer */}
      {open && (
        <div className="md:hidden fixed inset-0 z-50 bg-ink-900/60" onClick={() => setOpen(false)}>
          <div className="w-72 h-full bg-paper-50 dark:bg-ink-800 overflow-auto safe-area-pt animate-slide-in" onClick={(e) => e.stopPropagation()}>
            <div className="flex justify-between items-baseline p-4 border-b border-ink-200/70 dark:border-ink-700">
              <div>
                <div className="display text-xl text-ink-900 dark:text-paper-50">Hotel Base</div>
                <div className="text-[11px] text-ink-500 dark:text-ink-300 capitalize mt-0.5">{night}</div>
              </div>
              <button onClick={() => setOpen(false)} className="p-2 press-scale text-ink-500 dark:text-ink-300" aria-label="Fermer"><X size={18} /></button>
            </div>
            <DrawerNav page={page} go={go} />
            <div className="p-4 border-t border-ink-200/70 dark:border-ink-700 text-xs text-ink-500 dark:text-ink-300">
              {user?.email} · <span className="capitalize">{role}</span>
            </div>
          </div>
        </div>
      )}

      {/* Main */}
      <main className="flex-1 overflow-auto animate-tab-in" key={page}>
        <div className="max-w-7xl mx-auto px-4 md:px-6 py-5 md:py-8 pb-24 md:pb-10">{children}</div>
      </main>

      {/* Mobile bottom-nav — 48dp min target, ink dot active */}
      <nav
        className="md:hidden fixed bottom-0 left-0 right-0 bg-paper-50 dark:bg-ink-900 border-t border-ink-200/70 dark:border-ink-700 flex justify-around z-30 safe-area-pb"
        aria-label="Navigation rapide">
        {NAV.filter((n) => MOBILE_BAR.includes(n.key)).map((n) => {
          const Icon = n.icon;
          const active = page === n.key;
          return (
            <button
              key={n.key}
              onClick={() => go(n.key)}
              className={`flex-1 flex flex-col items-center justify-center py-1.5 press-scale relative ${active ? 'text-ink-900 dark:text-paper-50' : 'text-ink-500 dark:text-ink-300'}`}
              style={{ minHeight: 56, transition: 'color 150ms ease' }}
              aria-current={active ? 'page' : undefined}>
              <Icon size={20} strokeWidth={1.75} />
              <span className="text-[10px] mt-0.5 font-medium">{n.label}</span>
              {active && (
                <span
                  className="absolute top-1 left-1/2 w-1 h-1 rounded-full bg-emerald-500 animate-underline deco"
                  style={{ transform: 'translateX(-50%)' }}
                  aria-hidden="true"
                />
              )}
            </button>
          );
        })}
      </nav>
    </div>
  );
}

function DrawerNav({ page, go }) {
  const groups = [
    { key: 'main', label: 'Opérations' },
    { key: 'gestion', label: 'Gestion' },
    { key: 'admin', label: 'Admin' }
  ];
  return (
    <nav className="p-2 space-y-5" aria-label="Menu latéral">
      {groups.map((g) => (
        <div key={g.key}>
          <div className="section-title px-3 py-1">{g.label}</div>
          {NAV.filter((n) => n.group === g.key).map((n) => {
            const Icon = n.icon;
            const active = page === n.key;
            return (
              <button key={n.key} onClick={() => go(n.key)}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-md text-left transition press-scale ${active ? 'bg-paper-200/60 dark:bg-ink-700 text-ink-900 dark:text-paper-50 font-medium' : 'hover:bg-paper-200/40 dark:hover:bg-ink-700/50 text-ink-700 dark:text-paper-100'}`}>
                <Icon size={17} strokeWidth={1.75} />
                <span className="text-sm">{n.label}</span>
              </button>
            );
          })}
        </div>
      ))}
    </nav>
  );
}
