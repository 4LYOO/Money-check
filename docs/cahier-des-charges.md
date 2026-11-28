# Cahier des charges — Appli budget du couple

> Document à donner à Claude Code. L'appli se construit **étape par étape** (section 10) : terminer et tester chaque étape avant de passer à la suivante.

---

## 1. Objectif

Application de gestion du budget pour un couple, utilisée sur **deux iPhone**. Elle permet de suivre les dépenses, les charges fixes, les abonnements, les revenus et l'épargne, avec un **pot commun** : toutes les dépenses sont partagées, personne ne doit rien à personne.

Priorités, dans cet ordre :
1. **Confidentialité** : les données ne sont lisibles que par nous deux.
2. **Rapidité de saisie** : une dépense en 3 gestes.
3. **Clarté** : savoir en un coup d'œil où on en est.
4. **Design soigné** : Liquid Glass, professionnel, fluide.

---

## 2. Contraintes techniques

- **Web app installable (PWA)**, ajoutée à l'écran d'accueil de chaque iPhone. Aucune appli native (pas de Mac disponible).
- **Stockage local** dans le téléphone (IndexedDB). L'appli fonctionne entièrement **hors ligne**.
- **Aucune donnée en clair ne quitte le téléphone.** La synchro passe par un stockage distant qui ne reçoit que des données **chiffrées de bout en bout** (section 8).
- Pas de traqueur, pas d'analytics, aucune police ni bibliothèque chargée depuis un CDN externe : tout est inclus dans le build.
- Demander `navigator.storage.persist()` au démarrage pour éviter qu'iOS efface les données.
- Interface **100 % en français**, montants en **euros**.

### Stack proposée
- Vite + React + TypeScript
- Dexie.js (surcouche d'IndexedDB)
- Graphiques : bibliothèque légère et personnalisable (ex. Recharts ou ECharts), stylée selon le design system
- Icônes : jeu d'icônes à trait fin, style Apple (ex. Lucide). **Aucun émoji nulle part.**
- Chiffrement : Web Crypto API (AES-GCM 256 bits)
- Hébergement du code : GitHub Pages ou Cloudflare Pages (seul le code est hébergé, jamais les données)
- Relais de synchro : Cloudflare Worker + stockage KV ou R2 (offre gratuite)

### Règles de données
- Montants stockés en **centimes (entiers)**, jamais en nombres à virgule.
- Dates en ISO 8601.
- Chaque enregistrement a : `id` (UUID), `createdAt`, `updatedAt`, `deletedAt` (suppression logique), `deviceId`. **Indispensable pour la synchro, dès l'étape 1.**

---

## 3. Personnes et comptes

- **2 personnes**, configurées au premier lancement (prénom). Chaque téléphone sait qui l'utilise.
- **Comptes bancaires** : La Banque Postale, Revolut, CIC (modifiables). Chaque compte a :
  - un nom, une banque, un titulaire (personne) ;
  - un **solde actuel**, facultatif, mis à jour à la main ou par l'import CSV (utile pour les alertes).
- Pas de logique de remboursement entre les personnes. Le champ « compte » sert uniquement à :
  - savoir quel compte est prélevé (calendrier, alertes) ;
  - voir la part de chacun dans les statistiques.

---

## 4. Modèle de données

### 4.1 Dépense
| Champ | Obligatoire | Comportement |
|---|---|---|
| Montant | Oui | Le clavier numérique s'ouvre directement dessus |
| Catégorie | Oui | Grille d'icônes |
| Sous-catégorie | Si la catégorie en a | S'affiche seulement dans ce cas |
| Besoin / Envie | Oui | Choisi à chaque dépense. **Ce choix enregistre la dépense** |
| Date | Oui | Aujourd'hui par défaut, modifiable |
| Compte | Oui | Celui de la personne qui saisit, par défaut |
| Saisi par | Auto | Personne du téléphone |
| Commerçant | Non | Autocomplétion d'après l'historique |
| Note | Non | Texte libre |
| Source | Auto | `manuel` ou `import` (+ banque) |

### 4.2 Charge récurrente (fixes et abonnements)
Nom, montant, fréquence (mensuelle / trimestrielle / annuelle), jour de prélèvement, compte prélevé, catégorie, type (`fixe` ou `abonnement`), date de fin d'engagement (facultative), statut (actif / en pause).
- Une charge trimestrielle ou annuelle est **lissée** en provision mensuelle pour le reste à vivre (ex. 240 €/an → 20 €/mois).
- À la date de prélèvement, l'appli génère automatiquement la dépense correspondante (marquée « récurrente »). Si l'import CSV la retrouve ensuite, elle est fusionnée et pas comptée deux fois.

### 4.3 Revenu
Source (salaire, aide, prime, remboursement, autre), montant, compte qui le reçoit, date, récurrent (avec jour) ou ponctuel.

### 4.4 Objectif d'épargne
Nom, montant visé, date visée (facultative), montant déjà épargné, historique des versements.
- Calcul affiché : « X € par mois pour y arriver » si une date est fixée, sinon « au rythme actuel, objectif atteint en [mois] ».
- Un versement vers un objectif = une dépense de catégorie **Épargne** liée à l'objectif.

### 4.5 Budget par catégorie
Montant mensuel prévu par catégorie (facultatif). Il alimente les jauges.

---

## 5. Catégories

Catégories simples, peu de sous-catégories. **Toutes modifiables dans les réglages** : ajouter, renommer, choisir l'icône dans le jeu d'icônes, réordonner, masquer.

| Catégorie | Sous-catégories |
|---|---|
| Logement | Loyer · Énergie/eau · Internet |
| Courses | — |
| Restos & sorties | — |
| Transport | Abonnement · Ponctuel |
| Abonnements | — |
| Santé | — |
| Vêtements | — |
| Maison | — |
| Loisirs | Jeux · Sport · Culture |
| Cadeaux | — |
| Imprévus | — |
| Épargne | — |
| Autre | — |

Chaque catégorie a une icône (jeu d'icônes, pas d'émoji) et une couleur d'accent discrète.

---

## 6. Navigation et écrans

### 6.1 Structure
- **Barre d'onglets en bas**, en verre flottant, avec 5 onglets : Accueil · Calendrier · Budgets · Objectifs · Stats.
- **Bouton « + » de saisie** : bouton rond en verre à droite de la barre d'onglets, accessible depuis tous les onglets ; il ouvre la saisie en feuille modale.
- **Réglages** : une icône dans le coin en haut à droite, accessible depuis tous les onglets (ouverture en feuille modale).

### 6.2 Gestes de navigation
- **Glissement horizontal sur le contenu** : passer à l'onglet précédent ou suivant, avec une transition qui suit le doigt (pas de saut sec). Lâcher avant la moitié annule le changement.
- **Glissement sur la barre d'onglets** : une **bulle de verre** marque l'onglet actif et suit le doigt quand on glisse sur la barre. Les icônes grossissent légèrement au passage. On lâche pour sélectionner.
- Un simple toucher sur un onglet fonctionne aussi.
- Le glissement entre onglets est **désactivé** sur les zones qui défilent horizontalement (graphiques, calendrier, listes déroulantes), pour éviter les changements d'onglet accidentels.
- Respecter les zones sûres de l'iPhone (`env(safe-area-inset-*)`) et éviter tout conflit avec le geste « retour » du bord de l'écran.

### 6.3 Accueil
De haut en bas :
1. **Carte principale** (grande, en verre) : reste à vivre du mois + budget par jour.
2. **Progression du mois** : dépensé par rapport à prévu, avec le jour actuel marqué.
3. **Alerte**, uniquement si nécessaire (ex. « Le compte CIC risque d'être juste le 5 »).
4. **3 prochains prélèvements** (nom, montant, date, compte).
5. **Les 3 catégories les plus entamées** (jauges).
6. **5 dernières dépenses**. Un toucher ouvre la dépense pour la modifier ou la supprimer.

### 6.4 Saisie
Ouverte par le bouton « + » (feuille modale). Le parcours principal doit se faire en **3 gestes** :
1. Taper le montant (pavé numérique personnalisé, grand, affiché dès l'ouverture).
2. Toucher la catégorie, puis la sous-catégorie si elle existe.
3. Toucher **Besoin** ou **Envie** : la dépense est enregistrée avec une animation de confirmation discrète, et l'écran se remet à zéro.

Une zone dépliable (fermée par défaut) contient : date, compte, commerçant (autocomplété), note.
Un sélecteur en haut permet de passer en **Revenu** (même logique, adaptée).

### 6.5 Calendrier
- Vue mensuelle : pastilles sur les jours de prélèvement et de revenus.
- Toucher un jour : la liste des opérations prévues et passées.
- Vue liste « à venir » : les 30 prochains jours.
- **Alerte compte juste** : si le solde connu d'un compte, moins les prélèvements prévus sur ce compte avant le prochain revenu, passe sous un seuil (réglable, 50 € par défaut), afficher l'alerte ici et sur l'Accueil.
- La gestion des charges récurrentes (ajouter, modifier, mettre en pause) est accessible depuis cet onglet.

### 6.6 Budgets
- Une jauge par catégorie : dépensé / budget du mois, avec une couleur qui évolue (normal → attention à 80 % → dépassé).
- Une section **Fixes & abonnements** : la liste, le total mensuel et le **coût annuel total** des abonnements.
- Toucher une catégorie : la liste de ses dépenses du mois.

### 6.7 Objectifs
- Une carte par objectif : progression, montant restant, rythme nécessaire ou date estimée.
- Bouton « Verser » : ajoute un versement (crée la dépense Épargne liée).

### 6.8 Stats
Un filtre de période en haut : mois · trimestre · année · personnalisé.
1. Répartition par catégorie (anneau, toucher une part pour le détail)
2. Dépenses et revenus mois par mois (barres)
3. Part besoins / envies et son évolution
4. Dépenses cumulées du mois comparées au mois précédent, au même jour (courbes)
5. Classement des commerçants
6. Taux d'épargne mensuel
7. Part des abonnements et charges fixes dans le budget
8. Dépenses par jour de la semaine (carte de chaleur)
9. Projection de fin de mois + date estimée pour chaque objectif
10. Répartition par personne / par compte

Graphiques interactifs (toucher pour voir la valeur), animés à l'apparition, aux couleurs du design system.

### 6.9 Réglages
- Personnes et téléphone actuel
- Comptes (solde, banque, titulaire)
- Catégories et budgets
- Revenus récurrents
- Seuil d'alerte
- **Synchro** : appairage, statut, dernière synchro
- **Import CSV**
- **Export / restauration de sauvegarde** (fichier JSON chiffré)
- Apparence : clair / sombre / automatique

---

## 7. Calcul du reste à vivre

```
Reste à vivre (mois) =
    revenus du mois (les 2 personnes, reçus + prévus)
  − charges fixes du mois
  − abonnements du mois
  − provisions des charges trimestrielles/annuelles (lissées)
  − épargne prévue du mois (objectifs)
  − dépenses variables déjà faites ce mois

Budget par jour = reste à vivre ÷ jours restants dans le mois (aujourd'hui inclus)
```
- Mis à jour instantanément à chaque saisie.
- Si le reste à vivre devient négatif, l'afficher clairement (couleur d'alerte), sans dramatiser.
- Un toucher sur la carte affiche le **détail du calcul**, ligne par ligne.

---

## 8. Synchronisation chiffrée entre les deux iPhone

### Principe
- Chaque téléphone garde **toutes** les données en local et fonctionne hors ligne.
- Un petit relais (Cloudflare Worker) stocke uniquement des **blocs chiffrés**. Il ne connaît ni la clé, ni le contenu.
- La synchro se lance **automatiquement** à l'ouverture de l'appli, après chaque saisie et au retour au premier plan. (iOS ne permet pas la synchro en arrière-plan pour une web app.)

### Appairage
1. Le premier téléphone crée un **espace de couple** : il génère une clé de chiffrement aléatoire (256 bits) et un identifiant d'espace.
2. Il affiche un **QR code** contenant l'identifiant et la clé.
3. Le second téléphone scanne le QR code. Les deux téléphones partagent alors la même clé, qui **ne transite jamais par le relais**.
4. Proposer aussi une **phrase de récupération** à noter sur papier, pour restaurer l'accès si un téléphone est perdu.

### Technique
- Chiffrement AES-GCM 256 bits (Web Crypto), un IV aléatoire par bloc.
- La clé est stockée localement dans IndexedDB en `CryptoKey` non extractible quand c'est possible.
- Les données sont envoyées sous forme de **journal de modifications** : chaque création, modification ou suppression est un événement chiffré, horodaté, avec `deviceId`.
- Conflits : pour un même enregistrement, la **modification la plus récente gagne** (`updatedAt`). Les suppressions sont des marqueurs (`deletedAt`), pas des effacements.
- Le relais n'accepte que les requêtes portant un jeton d'accès propre à l'espace (dérivé de la clé, jamais la clé elle-même).
- Prévoir une compaction régulière du journal (instantané chiffré + événements récents).

### Sauvegarde
- Export manuel d'une sauvegarde complète chiffrée (fichier JSON), à ranger où on veut (Fichiers, AirDrop).
- Rappel discret dans l'appli si aucune sauvegarde n'a été faite depuis 30 jours.

---

## 9. Import CSV (La Banque Postale, Revolut, CIC)

- ~~Avant de coder l'import, demander un exemple d'export de chaque banque~~ — décision : import réalisé **sans exemple réel**, d'après les formats connus. Colonnes reconnues par leur nom (plusieurs variantes), choix manuel de la banque et des colonnes si un fichier n'est pas reconnu. À confirmer avec les premiers vrais exports.
- Points à gérer : séparateur (`;` ou `,`), virgule décimale, encodage (UTF-8 / Latin-1), lignes d'en-tête en trop, colonnes débit/crédit séparées ou montant signé, formats de date.
- Détection automatique de la banque d'après les colonnes. Le choix manuel reste possible.
- **Classement automatique** : le libellé bancaire est associé à un commerçant et une catégorie d'après l'historique. L'appli apprend des corrections.
- **Doublons** : une ligne importée qui correspond à une dépense déjà saisie (même montant, même compte, date à ±3 jours) est proposée en fusion, pas en double.
- **Écran de validation** avant d'enregistrer : la liste des lignes, avec pour chacune catégorie, Besoin/Envie et statut (nouvelle / doublon probable / ignorée). Actions groupées possibles.
- Si le fichier contient un solde (Revolut, CIC), proposer de mettre à jour le solde du compte.

---

## 10. Design — Liquid Glass

### Direction
Professionnel, sobre, soigné, avec de la **profondeur**. Inspiré du Liquid Glass d'Apple. **Aucun émoji.**

### Matières
- Surfaces en **verre translucide** : `backdrop-filter: blur() saturate()`, fond semi-transparent, **liseré lumineux** fin sur le bord supérieur (reflet), légère réfraction suggérée par un dégradé.
- **Ombres en plusieurs couches** (douce et large + fine et proche) pour décoller les cartes du fond.
- **Fond vivant** : dégradés profonds et flous qui bougent très lentement, pour que le verre ait quelque chose à « réfracter ».
- Hiérarchie de profondeur claire : fond → cartes → barre d'onglets et feuilles modales (le plus en avant).

### Typographie et icônes
- Police système Apple (`-apple-system`, SF Pro). Chiffres **tabulaires** pour les montants.
- Les montants importants sont grands et lisibles. Les libellés sont secondaires, en plus petit.
- Icônes à trait fin, cohérentes, de même taille.

### Mouvement
- Animations à ressort (spring), courtes et fluides, à 60 images/s.
- La bulle de la barre d'onglets se déforme légèrement en glissant, comme une goutte.
- Respecter `prefers-reduced-motion` (animations réduites).

### Accessibilité
- Mode clair et mode sombre, tous deux soignés.
- Respecter `prefers-reduced-transparency` : verre plus opaque.
- Contraste du texte suffisant sur le verre (ajouter un voile si besoin).
- Zones tactiles d'au moins 44 × 44 px.

---

## 11. Étapes de construction

Chaque étape doit être **fonctionnelle et testée sur iPhone** avant la suivante.

| # | Étape | Contenu |
|---|---|---|
| 0 | Fondations | Projet Vite + React + TS, PWA installable (manifest, service worker, icône), design system Liquid Glass (couleurs, verre, ombres, typo), barre d'onglets (5 onglets) + bouton « + » de saisie + glissement entre onglets + bouton Réglages |
| 1 | Données | Modèle complet (section 4) avec champs de synchro, Dexie, premier lancement (personnes, comptes), réglages des catégories |
| 2 | Saisie | Saisie en 3 gestes, zone dépliable, autocomplétion du commerçant, revenus, modification/suppression |
| 3 | Récurrences & calendrier | Charges récurrentes, génération automatique, calendrier, liste à venir, alerte compte juste |
| 4 | Accueil | Reste à vivre + détail du calcul, budget par jour, toutes les cartes de l'Accueil |
| 5 | Budgets | Jauges, budgets par catégorie, section fixes & abonnements, coût annuel |
| 6 | Objectifs | Objectifs, versements, projections |
| 7 | Stats | Les 10 graphiques + filtre de période |
| 8 | Sauvegarde | Export / restauration JSON chiffré, rappel de sauvegarde |
| 9 | Synchro | Relais Cloudflare Worker, chiffrement, appairage par QR code, phrase de récupération, journal + résolution des conflits |
| 10 | Import CSV | Lecteurs La Banque Postale / Revolut / CIC, classement auto, doublons, écran de validation |
| 11 | Finitions | Animations, états vides soignés, mode sombre, accessibilité, performance |

---

## 12. Règles pour Claude Code

- Expliquer brièvement chaque étape avant de la coder, et indiquer comment la tester sur iPhone.
- Ne jamais ajouter de service externe qui recevrait des données en clair.
- Garder le code organisé (composants, logique métier, stockage, synchro séparés) et commenté en français.
- Demander avant tout choix qui modifie ce cahier des charges.
