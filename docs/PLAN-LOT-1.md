# Lot 1 : fondations et onboarding partenaires (~3 semaines)

Objectif : une base qui tourne de bout en bout, sur laquelle un commerçant et un livreur peuvent déposer un dossier et être approuvés.

## Déjà en place (squelette)
- Monorepo pnpm + Turborepo, Docker de dev (PostGIS, Redis, MinIO).
- API NestJS : santé, OTP SMS (fournisseur « console » en dev), dossiers partenaires avec transitions contrôlées.
- Statuts partagés commande et approbation (packages/shared), schéma Prisma initial.
- Web Next.js bilingue fr/ar avec RTL, page d'accueil des 4 espaces.
- Mobile Expo (écran d'accueil).

## À faire dans le lot 1
1. ✅ Persistance Prisma, migration initiale, données de démo.
2. ✅ Authentification OTP SMS + JWT + rôles, 2FA TOTP du back-office. ✅ Adaptateur SMS Orange. Reste : contrat et identifiants Orange Maroc.
3. ✅ API des dossiers (cycle, audit, activation). ✅ Pièces sur S3 par liens signés. ✅ Écrans web (dossier, pièces, back-office avec 2FA). ✅ App mobile (connexion, dossier, pièces).
4. Activation : dossier APPROVED => Merchant/Courier actif ; un commerçant peut inviter ses propres livreurs (flotte MERCHANT).
5. Socle i18n (fr/ar) commun web + mobile, mise en page responsive.
6. ✅ CI : build + tests (avec PostGIS) sur chaque pull request. Reste : lint.

## Lots suivants (aperçu)
- Lot 2 : catalogue, boutiques, recherche par zone, panier mono-commerçant, commande.
- Lot 3 : livraison (dispatch flotte commerçant puis KHEddAR, suivi temps réel), app livreur.
- Lot 4 : COD, ledger, remise d'espèces, facturation et reversements commerçants, tableau de bord commerçant.
- Lot 5 : staging, pilote.

## Décisions qui bloquent des lots
- Fournisseur SMS (lot 1), hébergement (lot 1 pour staging), liste des pièces exigées (lot 1).
- Commission et frais (lot 4), encaissement COD par les livreurs du commerçant (lot 3-4).
