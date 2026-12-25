# Version de test en ligne (Vercel + Neon, gratuits, sans carte bancaire)

Trois projets Vercel à partir du même dépôt `kheddar` : l'API, le site (avec le back-office) et l'aperçu de l'app mobile. La base PostgreSQL (avec PostGIS) est chez Neon, créée depuis Vercel.

## 1. Compte
Créer un compte sur https://vercel.com avec **Continue with GitHub** (offre Hobby, gratuite) et autoriser l'accès au dépôt `kheddar`.

## 2. API
1. **Add New → Project** → importer `kheddar`.
2. **Project Name** : `kheddar-api`. **Root Directory** : `apps/api`. Ne rien changer d'autre.
3. **Environment Variables** : coller ce bloc (le formulaire accepte un collage de plusieurs lignes), en remplaçant les valeurs entre < > :
   ```
   APP_ENV=staging
   SMS_PROVIDER=console
   OTP_DEV_ECHO=true
   SEED_ADMIN_PHONE=<ton numéro, ex. +212612345678>
   JWT_SECRET=<une longue phrase secrète, 40 caractères ou plus>
   APP_ENCRYPTION_KEY=<une autre longue phrase secrète>
   ```
4. **Deploy**. Ce premier déploiement échoue normalement (pas encore de base), c'est attendu.
5. Dans le projet : **Storage → Create Database → Neon** (offre Free), région **Frankfurt**, puis **Connect** au projet `kheddar-api`.
6. **Deployments → … → Redeploy**. Ouvrir `https://<adresse de l'API>/v1/health` : doit afficher `"db":"ok"`. Noter cette adresse.

## 3. Site et back-office
1. **Add New → Project** → `kheddar` à nouveau. **Project Name** : `kheddar-web`. **Root Directory** : `apps/web`.
2. Variable : `NEXT_PUBLIC_API_URL` = l'adresse de l'API (ex. `https://kheddar-api.vercel.app`).
3. **Deploy**. Ouvrir l'adresse affichée, puis `/fr/admin` pour le back-office.

## 4. Aperçu de l'app mobile
1. **Add New → Project** → `kheddar`. **Project Name** : `kheddar-mobile`. **Root Directory** : `apps/mobile`.
2. Variable : `EXPO_PUBLIC_API_URL` = l'adresse de l'API.
3. **Deploy**, puis ouvrir l'adresse sur le téléphone.

## Utilisation
- Connexion : saisir le numéro ; le code s'affiche à l'écran (pas de SMS dans cette version).
- Back-office : se connecter avec le numéro `SEED_ADMIN_PHONE`, puis scanner le lien de double authentification avec Google Authenticator ou Authy.
- Boutique : choisir des produits, panier (un seul commerçant par commande), commande avec créneau, paiement à la livraison, suivi.
- Comptes de démonstration (créés automatiquement hors production, aussi listés sur la page de connexion) :
  - `0600000001` Marché Frais Témara, `0600000004` Boucherie Al Baraka, `0600000005` Épicerie Fine Salé (espace commerçant `/fr/marchand`)
  - `0600000002` opérateur du local de Témara (`/fr/local`) : réception des navettes, attribution au livreur, caisse
  - `0600000003` et `0600000006` livreurs KHEddAR (`/fr/livreur`)
  - client : n'importe quel autre numéro
- Parcours complet : client commande → commerçant accepte, prépare, remet à la navette → local réceptionne et confie au livreur → livreur livre et encaisse → local rapproche les espèces.
- Chaque fusion sur `main` redéploie automatiquement les trois projets.
- L'aperçu d'une PR ne lance ni les migrations ni les données de départ, pour ne pas modifier la base en ligne avant la fusion. Une PR qui change la base n'a donc une API d'aperçu utilisable que si les aperçus ont leur propre base : dans ce cas seulement, ajouter `PREVIEW_DB_ISOLATED=true` au projet API, **Preview uniquement**.

## Limites
- Neon Free : 1 Go, base en veille après 5 min sans activité (réveil en moins d'une seconde), pas d'expiration.
- Pas d'envoi de fichiers (pas de stockage configuré) ni de SMS réels.
- Ne pas y mettre de vraies pièces d'identité ni de données personnelles.

## En cas de problème
- **« API injoignable : http://localhost:3001… »** : la variable `NEXT_PUBLIC_API_URL` (site) ou `EXPO_PUBLIC_API_URL` (mobile) n'était pas définie au moment du build. La définir, puis **Redeploy** (elle est figée au build).
- **« API injoignable : https://kheddar-api-xxxx-….vercel.app… »** : c'est une adresse de déploiement, protégée par Vercel. Utiliser l'adresse de production du projet API (Settings → Domains, ex. `https://kheddar-api.vercel.app`), ou désactiver **Settings → Deployment Protection → Vercel Authentication** sur le projet API.
- **`/v1/health` ne répond pas ou affiche une erreur** : ouvrir le projet API → **Logs**, et envoyer le message d'erreur.
