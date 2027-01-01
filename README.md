# Hotel Base — Gestion hôtel

Template React + Firebase. Offline-ready (PWA + Firestore persistence). Mobile + desktop.

## Modules MVP livrés

- **Chambres** : CRUD complet (numéro, type, capacité, prix/nuit, statut)
- **Réservations** : création, calendrier via dates, check-in / check-out (auto occupe/libère chambre, ouvre facture)
- **Factures progressives** : nuitées + extras libres + commandes resto s'accumulent, encaissement multi-moyen
- **Restaurant** : menu CRUD (catégories, prix), prise commande panier → paiement direct OU ajout note chambre

## Modules à faire en v2

- Caisse dédiée (liste paiements filtrables)
- Rapports CA jour/mois (chart)
- Users management (actuellement : tout compte Auth = rôle patron par défaut)

## Setup

### 1. Installer deps
```powershell
cd "D:\Tohinay\Apprentissage, side\New business\hotel-base"
npm install
```

### 2. Config Firebase
Crée projet Firebase → copie config dans `.env.local` (voir `.env.local.example`).
Active Authentication → méthode Email/Password.
Crée un user depuis Firebase Console → Authentication → Add User.
Déploie Firestore rules (`firestore.rules`).

### 3. Dev
```powershell
npm run dev
```
Ouvre http://localhost:5174

### 4. Build prod
```powershell
npm run build
npm run preview
```

## Multi-hôtel (passer en multi-tenant plus tard)

Toutes les collections sont sous `/hotels/{hotelId}/`. Change `VITE_HOTEL_ID` dans `.env.local` par client.
Pour vrai multi-tenant (1 app, N hôtels) : stocker hotelId par user dans `/users/{uid}` et filtrer côté rules.

## Multi-user

Actuellement mono-user de fait. Archi en place pour multi (rôles patron/reception/serveur dans `AuthContext`).
Pour activer réel multi-user : impose internet continu (Firestore sync temps réel), affine Firestore rules par rôle.

## Offline

- Firestore persistence IndexedDB → lectures + écritures en cache, sync auto quand retour online
- PWA (vite-plugin-pwa) → cache shell app (JS/CSS/HTML)
- Première ouverture nécessite internet (pour télécharger app + login)
- Ensuite utilisable hors ligne pour tout sauf login (Auth Firebase nécessite réseau si session expirée)

## Structure

```
src/
  firebase.js            config + Firestore persistence
  firestore/paths.js     collections/docs helpers
  utils/format.js        fmtAr, dates, nights
  contexts/AuthContext   auth + rôles
  components/
    Layout.jsx           sidebar desktop + drawer + bottom-nav mobile
    Modal.jsx            modal responsive
  pages/
    Login.jsx            email + password
    Dashboard.jsx        stats du jour
    Rooms.jsx            CRUD chambres
    Reservations.jsx     résa + check-in/out
    Invoices.jsx         facture progressive + encaissement
    Restaurant.jsx       menu + commandes
  App.jsx                routing state-based
```

## Checklist validation

- [ ] `npm install` passe sans erreur
- [ ] `npm run dev` démarre sur :5174
- [ ] Login fonctionne (user Firebase créé au préalable)
- [ ] Chambres : créer, modifier, supprimer
- [ ] Résa : créer, check-in (chambre passe "occupée", facture créée)
- [ ] Facture : extras ajoutés, commandes resto apparaissent, total correct, encaissement
- [ ] Resto : menu CRUD, commande cash, commande liée chambre
- [ ] Mobile : hamburger + bottom-nav visibles < 768px
- [ ] Offline : couper réseau, actions file dans cache, sync au retour
- [ ] PWA : install prompt navigateur, app standalone
