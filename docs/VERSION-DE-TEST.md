# Version de test en ligne (Render)

1. Créer un compte sur https://render.com en se connectant avec GitHub, et autoriser l'accès au dépôt `kheddar`.
2. Dans Render : **New** → **Blueprint** → choisir le dépôt `kheddar` (branche `main`).
3. Render demande `SEED_ADMIN_PHONE` : saisir ton numéro au format `+2126XXXXXXXX`. Ce numéro devient administrateur.
4. Cliquer **Deploy Blueprint**. Le premier déploiement prend 10 à 15 minutes.
5. Ouvrir :
   - `https://kheddar-web….onrender.com/fr` : site (dossiers et back-office `/fr/admin`) ;
   - `https://kheddar-mobile-preview….onrender.com` : aperçu de l'app mobile, à ouvrir sur le téléphone.

Connexion : saisir le numéro, le code s'affiche à l'écran (pas de SMS dans cette version).
Back-office : la première fois, scanner le lien de double authentification avec Google Authenticator ou Authy.

Limites de la version de test :
- services gratuits en veille après 15 min sans visite (premier chargement ~1 min) ;
- base gratuite supprimée après 30 jours (14 jours pour passer à une offre payante) ;
- pas d'envoi de fichiers (pas de stockage configuré) ni de SMS réels ;
- ne pas y mettre de vraies pièces d'identité ou données personnelles.
