# Money Check

Appli de budget pour un couple : web app installable (PWA) sur iPhone, données stockées
uniquement dans le téléphone, synchro chiffrée de bout en bout (à venir).

Le cahier des charges complet est dans [`docs/cahier-des-charges.md`](docs/cahier-des-charges.md).

## Avancement

| # | Étape | État |
|---|---|---|
| 0 | Fondations : PWA, design Liquid Glass, onglets, glissement, Réglages | Fait |
| 1 | Données (Dexie, premier lancement, catégories) | À faire |
| 2 – 11 | Saisie, calendrier, accueil, budgets, objectifs, stats, sauvegarde, synchro, import CSV, finitions | À faire |

## Développement

```bash
npm install
npm run dev        # serveur local, accessible depuis le réseau Wi-Fi
npm run build      # vérification des types + build de production dans dist/
npm run preview    # sert le build (avec service worker)
```

## Organisation du code

```
src/
  components/navigation/  barre d'onglets, pager (glissement entre onglets)
  components/ui/          composants visuels (feuille modale, contrôle segmenté...)
  screens/                un fichier par écran
  lib/                    outils (animations à ressort, thème, PWA, formats)
  styles/                 design system : jetons, verre, mise en page
```

Règles : montants en centimes (entiers), dates ISO 8601, aucune ressource externe
(pas de CDN, pas d'analytics), interface 100 % en français, aucun émoji.

## Installer sur iPhone

1. Activer GitHub Pages une fois : *Settings → Pages → Source : GitHub Actions*.
2. Chaque push sur `main` publie l'appli sur `https://<compte>.github.io/Money-check/`.
3. Sur l'iPhone, ouvrir cette adresse dans **Safari**, puis *Partager → Sur l'écran d'accueil*.
