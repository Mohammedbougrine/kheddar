# Sauvegarde de la base de données

Une fois par jour, la base est copiée, chiffrée (AES-256) et rangée dans le dépôt GitHub **privé** `kheddar-sauvegardes`. La copie est ensuite restaurée dans une base jetable pour vérifier qu'elle fonctionne. En cas d'échec, GitHub envoie un e-mail. Tout est gratuit et sans carte bancaire.

| Sauvegarde | Conservée |
|---|---|
| Chaque jour | 30 jours |
| Celle du dimanche | 90 jours |

Pourquoi un dépôt séparé : `kheddar` est public, et les fichiers produits par ses workflows seraient téléchargeables par n'importe quel compte GitHub. Neon Free, de son côté, ne permet de revenir en arrière que de 6 heures.

## Mise en place (une seule fois)

1. Créer le dépôt **privé** `kheddar-sauvegardes` et y copier le contenu de `infra/sauvegarde/depot-prive/`, dossier `.github` compris.
2. Dans ce dépôt : **Settings → Secrets and variables → Actions → New repository secret**, créer :
   - `DATABASE_URL` : l'adresse de la base (Neon → **Connect** → copier la chaîne de connexion) ;
   - `BACKUP_PASSPHRASE` : une phrase secrète d'au moins 20 caractères.
3. **Conserver la phrase secrète dans un gestionnaire de mots de passe.** Sans elle, les sauvegardes sont définitivement illisibles, et GitHub ne la réaffiche jamais.
4. **Actions → Sauvegarde → Run workflow** pour lancer la première sauvegarde. Elle doit finir en vert.

## Page « Sauvegardes » du back-office

Réservée aux administrateurs avec double authentification. Elle affiche les sauvegardes et leur état, permet d'en lancer une et de télécharger chaque copie dans trois formats :

| Format | Usage |
|---|---|
| Excel (`.xlsx`) | Consulter les données, une feuille par table. Sans les codes de connexion ni les secrets de double authentification |
| SQL (`.sql`) | Copie complète en texte |
| PostgreSQL (`.dump`) | Copie complète, avec `pg_restore` |

Les sauvegardes faites avant l'ajout de cette page n'existent qu'au format PostgreSQL.

La phrase secrète est demandée à chaque téléchargement. Le fichier est déchiffré dans le navigateur : la phrase n'est jamais envoyée au serveur. Chaque lancement et chaque téléchargement est inscrit au journal, avec son auteur. La page ne permet pas de restaurer : elle renvoie vers la procédure ci-dessous.

### Ajouter la clé GitHub

1. GitHub → **Settings → Developer settings → Personal access tokens → Fine-grained tokens → Generate new token**.
2. **Repository access → Only select repositories** : `kheddar-sauvegardes`, et lui seul.
3. **Permissions → Repository permissions → Actions : Read and write**. Rien d'autre.
4. **Expiration** : un an au plus. À l'échéance, la page affiche que la clé est expirée ; refaire ces étapes.
5. Vercel → projet `kheddar-api` → **Settings → Environment Variables** : ajouter `BACKUP_GITHUB_TOKEN`, pour **Production** seulement, puis **Redeploy**.

La clé ne doit figurer ni dans le code, ni dans une conversation.

## Restaurer

Une restauration se fait toujours dans une base **neuve et vide**. Le script refuse une base qui contient déjà des tables : la base actuelle n'est jamais écrasée.

1. Dans Neon, créer une nouvelle base (**Databases → Add database**) dans le même projet, et copier sa chaîne de connexion.
2. Dans `kheddar-sauvegardes`, créer ou mettre à jour le secret `RESTORE_DATABASE_URL` avec cette chaîne.
3. **Actions → Restauration → Run workflow**. Laisser le champ vide pour la sauvegarde la plus récente, ou indiquer un nom, visible en bas de chaque exécution de « Sauvegarde ».
4. Vérifier le nombre de lignes affiché dans le résumé de l'exécution.
5. Pour basculer l'application : dans le projet Vercel `kheddar-api`, remplacer `DATABASE_URL` et `DATABASE_URL_UNPOOLED` par l'adresse de la nouvelle base, puis **Redeploy**. Mettre aussi à jour le secret `DATABASE_URL` de `kheddar-sauvegardes`.

Sur un ordinateur (Linux, macOS ou WSL, avec `psql`, `pg_restore` et `gpg`) :

```bash
DATABASE_URL='<base vide>' BACKUP_PASSPHRASE='<phrase secrète>' infra/sauvegarde/restaurer.sh kheddar-….dump.gpg
```

## Ce que la sauvegarde ne contient pas

- Les variables de Vercel. Garder `APP_ENCRYPTION_KEY` avec la phrase secrète : sans elle, la double authentification des administrateurs est à refaire après une restauration.
- Les pièces justificatives (stockage S3), qui ne sont pas dans la base.
- Les codes de connexion par SMS, qui expirent en quelques minutes.

## Limites

- L’heure n’est pas garantie : elle est demandée pour 2 h 17 GMT, mais GitHub la lance souvent plusieurs heures plus tard. On peut donc perdre un peu plus de 24 heures de données. Avant le lancement réel, il faudra une offre avec retour en arrière continu.
- GitHub Free offre 500 Mo de stockage pour les fichiers d'un dépôt privé, soit environ 12 Mo par sauvegarde (les trois formats réunis) avec cette conservation. Au-delà, réduire la conservation ou changer de stockage.
- Si `kheddar` devient privé, il faudra donner au dépôt des sauvegardes l'accès à ses workflows et à son code.
