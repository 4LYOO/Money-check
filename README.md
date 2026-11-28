# Money Check

Appli de budget pour un couple : web app installable (PWA) sur iPhone, données stockées
uniquement dans le téléphone, synchro chiffrée de bout en bout (à venir).

Le cahier des charges complet est dans [`docs/cahier-des-charges.md`](docs/cahier-des-charges.md).

## Avancement

| # | Étape | État |
|---|---|---|
| 0 | Fondations : PWA, design Liquid Glass, 5 onglets + bouton « + », glissement, Réglages | Fait |
| 1 | Données : modèle complet, Dexie, premier lancement, comptes, catégories et budgets | Fait |
| 2 | Saisie en 3 gestes, détails, commerçants, revenus, modification et suppression | Fait |
| 3 | Charges récurrentes, génération automatique, calendrier, 30 prochains jours, alerte compte juste | Fait |
| 4 | Accueil : reste à vivre et détail du calcul, budget par jour, progression, prochains prélèvements, jauges | Fait |
| 5 | Budgets : jauges par catégorie, détail et budget modifiable, fixes & abonnements, coût annuel | Fait |
| 6 | Objectifs : progression, versements, rythme nécessaire ou date estimée | Fait |
| 7 | Stats : 10 graphiques interactifs, filtre de période, vue tableau | Fait |
| 8 | Sauvegarde : export chiffré (mot de passe), restauration par fusion, rappel après 30 jours | Fait |
| 9 | Synchro chiffrée : relais Cloudflare, appairage QR code, phrase de récupération, journal + conflits | Fait |
| 10 | Import CSV : La Banque Postale, Revolut, CIC (+ autre banque), classement auto, doublons, validation | Fait |
| 11 | Finitions : accessibilité (audit axe sans violation), performance, états vides, mode sombre, animations | Fait |

## Développement

```bash
npm install
npm run dev        # serveur local, accessible depuis le réseau Wi-Fi
npm run build      # vérification des types + build de production dans dist/
npm run preview    # sert le build (avec service worker)
npm test           # tests automatiques (données, montants)
```

## Organisation du code

```
src/
  components/navigation/  barre d'onglets, pager (glissement entre onglets)
  components/saisie/      pavé numérique, grille des catégories, commerçant
  components/charts/      graphiques SVG (colonnes, courbes, anneau, carte de chaleur…)
  components/ui/          composants visuels (feuille modale, formulaires, contrôle segmenté...)
  data/                   stockage local : modèle, base Dexie, lectures et écritures
  domain/                 calculs purs : échéancier, alertes (testés sans base)
  import/                 lecture des relevés CSV, classement, doublons
  sync/                   synchro chiffrée : clé du couple, phrase, moteur (journal, fusion)
worker/                   relais Cloudflare Worker (voir worker/README.md)
  screens/                un fichier par écran (onboarding/, reglages/ : sous-pages)
  lib/                    outils (animations à ressort, thème, PWA, formats)
  styles/                 design system : jetons, verre, mise en page
```

Règles : montants en centimes (entiers), dates ISO 8601, aucune ressource externe
(pas de CDN, pas d'analytics), interface 100 % en français, aucun émoji.

Accessibilité : contrastes vérifiés (axe-core, WCAG 2 AA), zones tactiles de 44 px,
zoom autorisé, champs en 16 px (pas de zoom iOS), `prefers-reduced-motion` et
`prefers-reduced-transparency` respectés, couleurs des graphiques validées pour le daltonisme.

Performance : les écrans lourds (graphiques, synchro, import CSV) ne sont chargés qu'à
l'ouverture, et chaque onglet n'est construit qu'à sa première visite ; tout reste
disponible hors ligne (mis en cache par le service worker).

## Synchro entre les deux iPhone

Voir [`worker/README.md`](worker/README.md) : installation du relais (gratuit) puis appairage.

## Installer sur iPhone

1. Activer GitHub Pages une fois : *Settings → Pages → Source : GitHub Actions*.
2. Chaque push sur `main` publie l'appli sur `https://<compte>.github.io/Money-check/`.
3. Sur l'iPhone, ouvrir cette adresse dans **Safari**, puis *Partager → Sur l'écran d'accueil*.
