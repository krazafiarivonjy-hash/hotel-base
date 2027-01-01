# Audit janvier 2027 — hotel-base

Branche : `feature/audit-mazava-palette`
Build : vert (vite, 1.0s)
Contexte : retour palette mazava + fix bug acompte + désactivation Stock + polish FR.

---

## Bugs trouvés + fix

### 1. CRITIQUE — Acompte jamais enregistré (payment), Dashboard CA manque l'acompte
- **Lieu :** `src/pages/Reservations.jsx:83-92` (checkIn) et `src/pages/Reservations.jsx:68-75` (walk-in)
- **Cause :** `setDoc(invRef, { deposit })` stockait le montant sur la facture mais aucun `payment` n'était créé. Dashboard `paymentsCol` → CA today raté.
- **Fix :** après création de l'invoice, si `r.deposit > 0` → `addDoc(paymentsCol(), { invoiceId, amount, method, source: 'acompte', ... })`. Même logique dans walk-in (invoice créée directement, acompte pris en main).
- **Flow préservé :** quand Invoices.markPaid encaisse le solde, il crée un payment source=`invoice` avec amount=`solde` (= total − deposit). Pas de double-comptage.
- **Edge no_show/cancelled :** si no-show ET acompte déjà pris physiquement : l'UI `noShow()` ne crée pas de facture donc pas de payment. Ce comportement est *intentionnel* selon le brief (acompte reste physique en caisse, pas de remboursement auto). **Note pour Tohinay :** si l'acompte d'une résa no-show doit entrer dans la Caisse, créer un paiement manuel via une entrée dédiée (à prévoir v2).

### 2. Champ `depositMethod` manquant
- **Lieu :** `src/pages/Reservations.jsx:26` (blankForm)
- **Cause :** aucun moyen de paiement capté pour l'acompte → Cash.jsx affichait `—`.
- **Fix :** ajout `depositMethod: 'especes'` par défaut + select dans `ResaForm` (disabled quand deposit=0). Propagé dans résa → checkIn → payment.

### 3. SOURCE `acompte` non géré dans Reports/Cash
- **Lieu :** `src/pages/Reports.jsx:14`, `src/pages/Cash.jsx:12`
- **Fix :** ajout `acompte: 'Acompte résa'` dans `SOURCES`, bucket `acompte → invoice` dans le CA journalier Reports (acompte = revenu hôtellerie).

### 4. `seedDemo` résiduel (code dev)
- **Lieu :** `src/pages/Dashboard.jsx:11-36`
- **Fix :** supprimé. Import `addDoc`, `getDocs`, `reservationsCol` dans Dashboard nettoyés (reservationsCol encore utilisé pour le snapshot des résas).

### 5. `text-orange-600`, `bg-brand-50`, `bg-white shadow` hors palette
- **Lieu :** Stock.jsx L116 (out trend), Reports/Cash KpiCard `big`, tabs Restaurant/Personnel/Stock.
- **Fix :** swept vers red-600 + emerald-700 accent + TabBtn unifié (paper-50/ink-800 + aria-selected).

### 6. Pluralisation FR `(s)` en dur
- **Lieu :** Reservations.jsx (`${n} nuit(s)` ×2), Invoices.jsx (×3), Rooms.jsx (`{r.capacity} pers.`), Dashboard.jsx (`{rooms.length} chambres`).
- **Fix :** helper `pl(n, 'nuit')` dans `src/utils/format.js`. Règle FR : 0/1 → singulier, ≥2 → pluriel.

---

## Décisions

- **Emerald remappé à mazava #00843d** au lieu de garder l'ochre. `lamp-*` entièrement retiré du code et de `tailwind.config.js` (sweep → `emerald-*`).
- **`brand` aliasé à emerald** pour la rétrocompat (aucun `brand-*` ne subsiste après sweep, mais l'alias tient pour du code tiers futur).
- **KpiCard / StatCard uniformisés** : plus de `bg-brand-50` en emphase. Seule la valeur passe en `text-emerald-700` sur prop `emphasis`.
- **PDF recoloré** à emerald (`brand = [0,132,61]`) et sage pour "Payée". Acompte + solde déjà séparés dans `invoicePdf` — pas de changement structurel.
- **Toast icons** : success=sage, error=red, info=dusk, warning=emerald (warning = attention utilisateur, c'est l'accent mazava).
- **Select natifs** stylés globalement via `select.input` (appearance:none + chevron SVG inline). Pas de composant custom.
- **Focus ring** à `#00843d` (light) / `#64d4a6` (dark).
- **Radial Login** viré ochre → rgba(0,132,61,…).
- **Stock désactivé** : retiré du `NAV`, entrée `stock` gardée dans `App.jsx PAGES` (fichier vivant, accessible via setPage mais introuvable dans UI), header commenté.

---

## Questions ouvertes (pour Tohinay demain)

1. **No-show + acompte** : faut-il un bouton "Encaisser acompte quand même" sur le rappel no-show ? (v2)
2. **Emerald dark vs light** : `#64d4a6` choisi pour le dark focus ; à valider visuellement sur ton écran.
3. **Toast warning en emerald** : volontaire (accent brand) mais peut se confondre avec success=sage. Si besoin, swap warning → lamp ou orange.
4. **Acompte payment → invoice link** : si tu veux tracer l'acompte dans l'historique de la facture, il faudrait ajouter un filtre `paymentsCol where invoiceId=...` dans `Invoices.jsx`. Pas fait ici (hors scope).
5. **Stock définitif ?** Si jamais on veut le supprimer, il faut aussi retirer l'import + route dans `App.jsx`.

---

## Checklist test end-to-end

Devise : tu joues une nuit complète de réception. Fais tout depuis le navigateur, light + dark, mobile + desktop.

### A. Création + acompte
- [ ] Ajouter 3 chambres (101 standard 80k, 102 double 95k, 201 suite 150k), zones "RDC" et "1er étage".
- [ ] Dashboard : `3 chambres` (pas `3 chambre(s)`). Tableau de clefs OK.
- [ ] Créer résa : client "Tohy", chambre 101, 2 nuits, acompte 20 000 Ar espèces. → PDF confirmation : vérifier "Acompte 20 000 Ar" + "Solde à régler 140 000 Ar".
- [ ] Créer résa : client "Hanitra", chambre 102, 1 nuit, acompte 0.
- [ ] Vérifier liste : "Chambre 101 · ... (2 nuits)" et "... (1 nuit)". Pas de `nuit(s)`.

### B. Check-in + bug acompte
- [ ] Check-in Tohy (resa avec acompte 20k).
- [ ] Aller dans **Caisse** (date = aujourd'hui) : doit apparaître **1 ligne** source "Acompte résa", montant 20 000 Ar, moyen "Espèces", client "Tohy".
- [ ] Dashboard "Encaissé aujourd'hui" = 20 000 Ar.
- [ ] Reports (7 derniers jours) : CA chambres + acomptes = 20k, barre du jour = 20k dans couleur emerald.

### C. Extras + encaissement
- [ ] Ouvrir facture Tohy : ajouter extra "Mini-bar" ×2 à 5 000 Ar.
- [ ] Vérifier totaux : Sous-total = 2×80k + 10k = 170k, Acompte perçu = −20k, Solde = 150k.
- [ ] Cliquer "Solder et libérer" > MVola.
- [ ] Toast sage "Solde encaissé (150 000 Ar) · chambre à nettoyer".
- [ ] Chambre 101 passe en "à nettoyer".
- [ ] Caisse : 2 lignes aujourd'hui (20k acompte espèces + 150k facture MVola).
- [ ] Reports : barre = 170k, répartition Chambres 170k.

### D. Walk-in
- [ ] Walk-in "Solofo" sur 201, 1 nuit, acompte 50 000 Ar CB. Vérifier payment source=acompte method=cb dans Caisse.

### E. Restaurant + note chambre
- [ ] Ajouter 2 articles menu : "Romazava" (plat, 15k), "THB" (boisson, 6k).
- [ ] Commande 1 Romazava + 2 THB, destination = "Chambre — Hanitra" (facture Hanitra d'abord : check-in Hanitra avant).
- [ ] Vérifier facture Hanitra : section "Commandes restaurant" apparaît, total mis à jour.
- [ ] Commande cash : 1 Romazava, espèces. → Caisse +15k source "Resto cash".

### F. Chambres workflow ménage
- [ ] Chambre 101 → tap sur tuile → "Nettoyée — à inspecter" → dot dusk.
- [ ] Re-tap → "Valider et libérer" → dot sage.

### G. No-show + cancel
- [ ] Créer résa "Fake" chambre 102, demain, acompte 10k.
- [ ] No-show : vérifier toast warning (icône emerald), statut no-show, PAS de payment créé (acompte physique reste en caisse).
- [ ] Annuler une résa (sans acompte) : statut "Annulée".

### H. Dark mode
- [ ] Toggle Moon icon. Vérifier : emerald lisible, focus ring emerald-300, toasts colorés.
- [ ] Toutes les pages scroll OK, aucun texte invisible.

### I. Mobile 360px
- [ ] DevTools → 360×780. Bottom-nav fixe, 5 items (stock absent ✓).
- [ ] Modal Nouvelle résa : le grid "Acompte + Moyen" tient sur une ligne ou wrap propre.
- [ ] Reports : charts pas écrasés.

### J. A11y
- [ ] Tab-order cohérent sur Login, Reservations form, Invoice modal.
- [ ] Focus visible (outline emerald) partout.
- [ ] Toast `role="alert"` OK.
- [ ] Tabs Restaurant/Personnel `role="tab" aria-selected` OK.

### K. Build
- [ ] `npm run build` → 0 erreur, 0 warning Tailwind class-not-found.
- [ ] Taille bundle raisonnable (~545k gzip, dominé par recharts + jspdf + firebase — hors scope).

---

_Livré le 2027-01-01 22:xx UTC — prêt pour review mazava._
