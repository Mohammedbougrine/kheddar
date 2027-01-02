# KHEddAR

Marketplace multi-commerçants avec livraison à domicile (Témara, Rabat, Salé, Kénitra). MAD, français/arabe, paiement à la livraison.

## Structure

```
apps/
  api/      NestJS (monolithe modulaire, REST + OpenAPI sur /docs)
  web/      Next.js + Tailwind : site client, espace commerçant, back-office (responsive PC/téléphone, RTL)
  mobile/   Expo (React Native) : boutique client (catalogue, panier, commande COD, suivi) + dossiers partenaires
packages/
  shared/   statuts, transitions, rôles, zones, montants (centimes MAD)
  db/       schéma Prisma (PostgreSQL + PostGIS)
infra/      docker-compose de dev (PostGIS, Redis, MinIO)
docs/       plan des lots
```

## Démarrer

```bash
cp .env.example .env
pnpm install
pnpm db:up            # PostGIS, Redis, MinIO
pnpm --filter @kheddar/shared build && pnpm --filter @kheddar/db build
pnpm db:migrate
pnpm --filter @kheddar/db seed   # admin (SEED_ADMIN_PHONE) + catégories
pnpm --filter @kheddar/api dev    # http://localhost:3001/v1/health, /docs
pnpm --filter @kheddar/web dev    # http://localhost:3000/fr ou /ar
pnpm --filter @kheddar/mobile dev   # QR code à scanner avec Expo Go ; EXPO_PUBLIC_API_URL=http://IP-DU-PC:3001
```

## Authentification

- `POST /v1/auth/otp/request {phone}` puis `POST /v1/auth/otp/verify {phone, code}` : renvoie un JWT. Le compte client est créé à la première connexion.
- En dev, le code OTP s'affiche dans les logs de l'API (`SMS_PROVIDER=console`, interdit en production).
- En staging/production : `SMS_PROVIDER=orange` avec `ORANGE_SMS_AUTH_HEADER`, `ORANGE_SMS_SENDER`, `ORANGE_SMS_SENDER_NAME` (et `ORANGE_SMS_BASE_URL` si Orange Maroc fournit une autre adresse). Format d'API : OneAPI Orange (jeton OAuth2 puis `/smsmessaging/v1/outbound/.../requests`).
- `POST /v1/auth/refresh` : nouveau jeton avec les rôles à jour (après approbation d'un dossier).

## Back-office : double authentification

Toute action admin exige le rôle ADMIN **et** un jeton validé par TOTP (Google Authenticator, Authy…) :
`POST /v1/auth/totp/setup` (secret + lien otpauth) → `POST /v1/auth/totp/enable {code}` la première fois, puis `POST /v1/auth/totp/verify {code}` à chaque connexion. Sinon l'API répond 403 `MFA_REQUIRED`. Le secret est chiffré en base (`APP_ENCRYPTION_KEY`) et un code ne peut servir qu'une fois.

## Dossiers commerçant / livreur

`POST /v1/partner-applications` (DRAFT) → `PATCH` pour compléter → transition `SUBMITTED` → back-office (rôle ADMIN) : `UNDER_REVIEW`, `APPROVED`, `NEEDS_CORRECTION` (motif), `REJECTED` (motif), `SUSPENDED` (motif). Pièces justificatives (PDF, JPEG, PNG, 10 Mo max) : `POST …/documents/upload-url` → envoi du fichier en PUT sur le lien signé → `POST …/documents` pour confirmer (l'API vérifie le fichier dans le stockage). Lecture par lien signé de 2 min (demandeur ou admin). Le bucket doit être privé avec chiffrement par défaut activé. L'approbation crée le commerçant (avec sa boutique) ou le livreur et ajoute le rôle. Chaque changement est journalisé.

## Comptes entreprise (clients professionnels)

Un client inscrit son entreprise (nom, ICE, siège, RC et IF facultatifs) sur `/entreprise` ou dans l'onglet Compte de l'app : `GET` et `PUT /v1/companies/mine`. Une entreprise par compte. KHEddAR la vérifie dans `/admin/entreprises` (2FA) : `GET /v1/admin/companies`, `POST /v1/admin/companies/:id/review {status: VERIFIED | NEEDS_CORRECTION, updatedAt, note}`. Toute modification par le client relance la vérification. La vérification ne bloque pas les commandes. L'ICE doit avoir 15 chiffres ; une clé de contrôle fausse ou un ICE déjà déclaré par un autre compte est signalé, sans blocage. `Company` désigne toujours un acheteur ; le vendeur est `Merchant`.

## Prix

Le commerçant modifie ses prix dans `/marchand?tab=prices` (un par un ou en pourcentage sur plusieurs produits) ; KHEddAR gère ceux de tous les commerçants dans `/admin/prix` (2FA et motif obligatoires). Chaque changement est journalisé dans `ProductPriceChange`, sauf écriture directe en base : toujours passer par `CatalogService`. Une commande passée garde son prix (`OrderItem.unitPriceCents`). À la commande, envoyer `items[].unitPriceCents` (prix affiché au client) : s'il a changé, l'API répond 409 `PRICE_CHANGED` avec les nouveaux prix. Le seed, relancé à chaque déploiement, ne réécrit pas les prix existants.

## Produits

Le commerçant gère les siens dans `/marchand?tab=products` ; KHEddAR gère ceux de tous les commerçants dans `/admin/produits` (2FA). API : `POST /v1/admin/products`, `PATCH /v1/admin/products/:id` (envoyer seulement les champs modifiés ; `note` obligatoire si le prix change). Un produit indisponible disparaît des rayons, de la recherche et de la boutique ; sa fiche reste lisible mais n'est plus commandable, et l'API refuse la commande (`PRODUCT_UNAVAILABLE`). Il n'y a pas de suppression : les commandes passées y font référence. Le seed ne remplit que les boutiques de démonstration vides.

## Gestion des utilisateurs

Back-office `/fr/admin/utilisateurs`, API `/v1/admin/users` (ADMIN + TOTP) : recherche (téléphone, nom, boutique), filtres par rôle et par état, `POST …/:id/roles {role, granted}`, `POST …/:id/suspend {reason}`, `POST …/:id/reactivate`. Chaque changement est écrit dans `UserEvent`.

- Rôles et suspension sont relus en base à chaque appel : l'effet est immédiat, même avec un jeton encore valide.
- HUB et ADMIN se donnent librement à un compte existant (la personne se connecte une première fois). MERCHANT et COURIER exigent un dossier approuvé ; ils peuvent être retirés puis rendus.
- Un commerçant dont aucun gérant n'est actif est masqué du catalogue ; un livreur suspendu n'est plus proposé au local.
- Un administrateur ne peut ni se suspendre ni se retirer le rôle ADMIN : il en reste toujours au moins un.

## Tests

`pnpm --filter @kheddar/api test` : tests unitaires, plus un parcours complet si `DATABASE_URL` pointe vers une base migrée.

## Version de test en ligne

Vercel (API, site, aperçu mobile) + Neon (base), gratuits et sans carte bancaire : voir `docs/VERSION-DE-TEST.md`.

## Sauvegarde de la base

Copie chiffrée une fois par jour (PostgreSQL, SQL, Excel), page « Sauvegardes » du back-office et procédure de restauration : voir `docs/SAUVEGARDE-BASE.md`.
