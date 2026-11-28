# Relais de synchro (Cloudflare Worker)

Le relais permet aux deux iPhone d'échanger leurs modifications. Il ne reçoit que des
**blocs chiffrés** : il ne connaît ni la clé du couple, ni le contenu. Il garde seulement
l'empreinte du jeton d'accès de l'espace (dérivé de la clé, jamais la clé elle-même).

L'offre gratuite de Cloudflare suffit largement (KV : 100 000 lectures et 1 000 écritures par jour ;
une synchro = une écriture au plus).

## Installation (une seule fois, depuis un ordinateur)

Il faut [Node.js](https://nodejs.org) (version 20 ou plus) et un compte Cloudflare gratuit.

```bash
cd worker
npx wrangler login                          # ouvre le navigateur pour se connecter à Cloudflare
npx wrangler kv namespace create RELAY      # crée l'espace de stockage, affiche un « id »
```

1. Dans `wrangler.toml`, remplacer `A_REMPLACER` par l'`id` affiché.
2. Vérifier `ALLOWED_ORIGIN` : l'adresse de l'appli, sans chemin (ex. `https://4lyoo.github.io`).
3. Déployer :

```bash
npx wrangler deploy
```

Wrangler affiche l'adresse du relais, par exemple `https://money-check-relais.<compte>.workers.dev`.

## Brancher l'appli sur le relais

Deux possibilités (la première évite de taper l'adresse sur les téléphones) :

- **Recommandé** : sur GitHub, *Settings → Secrets and variables → Actions → Variables →
  New repository variable*, nom `RELAY_URL`, valeur = l'adresse du relais. Puis relancer le
  déploiement (onglet *Actions → Déploiement GitHub Pages → Run workflow*). L'adresse est alors
  pré-remplie dans l'appli, et seule cette adresse est autorisée par la politique de sécurité.
- Sinon : saisir l'adresse dans *Réglages → Synchro chiffrée*. (Sans la variable, l'appli
  autorise n'importe quelle adresse `*.workers.dev`.)

## Appairer les deux iPhone

1. iPhone A : *Réglages → Synchro chiffrée → Créer l'espace du couple*.
2. Noter la **phrase de récupération** (24 mots) sur papier.
3. iPhone B (premier lancement) : *Rejoindre mon couple* et scanner le QR code affiché par A.
   Si B est déjà configuré : *Réglages → Synchro chiffrée → Rejoindre un espace existant*.

Un téléphone perdu ou remplacé : *Rejoindre mon couple → Phrase*, puis les 24 mots.

## Ce que voit le relais

| Clé KV | Contenu |
|---|---|
| `<espace>:auth` | empreinte SHA-256 du jeton d'accès |
| `<espace>:e:<date>:<id>` | un bloc chiffré (AES-GCM 256) de modifications |
| `<espace>:snapshot` | un instantané chiffré de tout l'état (compaction) |
| `<espace>:meta` | date jusqu'à laquelle le journal a été compacté |

L'identifiant d'espace est aléatoire (dérivé de la clé). Aucune adresse IP, aucun nom,
aucun montant n'est stocké.
