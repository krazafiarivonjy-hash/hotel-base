import { createContext, useContext, useEffect, useState } from 'react';
import { onAuthStateChanged, signInWithEmailAndPassword, signOut } from 'firebase/auth';
import { getDoc, setDoc } from 'firebase/firestore';
import { auth } from '../firebase.js';
import { userDoc } from '../firestore/paths.js';

const AuthCtx = createContext(null);
const DEV_MODE = (import.meta.env.VITE_FIREBASE_API_KEY || 'demo') === 'demo';
const LS_KEY = 'hotel_base_dev_user';

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [role, setRole] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (DEV_MODE) {
      const raw = localStorage.getItem(LS_KEY);
      if (raw) {
        const u = JSON.parse(raw);
        setUser(u);
        setRole(u.role || 'patron');
      }
      setLoading(false);
      return;
    }
    return onAuthStateChanged(auth, async (u) => {
      setUser(u);
      if (u) {
        try {
          const snap = await getDoc(userDoc(u.uid));
          if (snap.exists()) {
            setRole(snap.data().role || 'patron');
          } else {
            await setDoc(userDoc(u.uid), { email: u.email, role: 'patron', createdAt: Date.now() });
            setRole('patron');
          }
        } catch {
          setRole('patron');
        }
      } else {
        setRole(null);
      }
      setLoading(false);
    });
  }, []);

  const login = async (email, password) => {
    if (DEV_MODE) {
      const u = { uid: `dev_${email}`, email, role: 'patron' };
      localStorage.setItem(LS_KEY, JSON.stringify(u));
      setUser(u);
      setRole('patron');
      return;
    }
    return signInWithEmailAndPassword(auth, email, password);
  };

  const logout = async () => {
    if (DEV_MODE) {
      localStorage.removeItem(LS_KEY);
      setUser(null);
      setRole(null);
      return;
    }
    return signOut(auth);
  };

  return (
    <AuthCtx.Provider value={{ user, role, loading, devMode: DEV_MODE, login, logout }}>
      {children}
    </AuthCtx.Provider>
  );
}

export const useAuth = () => useContext(AuthCtx);
