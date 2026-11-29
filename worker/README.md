# Relais de synchro (Cloudflare Worker)

Le relais permet aux deux iPhone d'échanger leurs modifications. Il ne reçoit que des
**blocs chiffrés** : il ne connaît ni la clé du couple, ni le contenu. Il garde seulement
l'empreinte du jeton d'accès de l'espace (dérivé de la clé, jamais la clé elle-même).

L'offre gratuite de Cloudflare suffit largement (KV : 100 000 lectures et 1 000 écritures par jour ;
une synchro = une écriture au plus).

## Installation depuis le site de Cloudflare (sans ordinateur, recommandé)

Tout se fait dans un navigateur, sur ordinateur ou sur téléphone, avec un compte Cloudflare gratuit.
Les intitulés exacts du site de Cloudflare peuvent varier légèrement.

1. **Créer l'espace de stockage** : *Storage & Databases → KV → Create* (créer), nom :
   `money-check-relais`.
2. **Créer le Worker** : *Compute (Workers) → Workers & Pages → Create → Create Worker*
   (« Hello World »), nom : `money-check-relais`, puis *Deploy*.
3. **Coller le code** : ouvrir le Worker → *Edit code* (modifier le code), tout effacer, coller le
   contenu de [`relais-cloudflare.js`](relais-cloudflare.js), puis *Deploy*.
4. **Brancher le stockage** : Worker → *Settings → Bindings → Add → KV namespace*.
   Nom de la variable : `RELAY` (en majuscules, exactement), espace : `money-check-relais`.
5. **Autoriser l'appli** : Worker → *Settings → Variables and Secrets → Add* :
   nom `ALLOWED_ORIGIN`, valeur `https://4lyoo.github.io` (sans barre finale), type *Text*.
   Puis *Deploy* si demandé.
6. **Noter l'adresse** du Worker, affichée en haut : `https://money-check-relais.<compte>.workers.dev`.

Vérification : ouvrir cette adresse suivie de `/v1/spaces/test/events` doit répondre
`{"error":"espace invalide"}` (c'est normal : le relais fonctionne et refuse un faux espace).

## Installation en ligne de commande (alternative, depuis un ordinateur)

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
