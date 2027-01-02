# Versions de KHEddAR

Ce journal explique, version par version, ce que l'application apporte à ceux qui l'utilisent. La plus récente est en haut. Les numéros entre parenthèses renvoient aux pull requests du dépôt.

Toutes ces versions sont des **versions de test** : il n'y a pas encore eu de lancement public.

| Version | Date | En une phrase |
| --- | --- | --- |
| [0.5](#05--28-décembre-2026) | 28 décembre 2026 | Les sauvegardes se pilotent depuis le back-office |
| [0.4](#04--25-décembre-2026) | 25 décembre 2026 | KHEddAR gère prix, produits et utilisateurs ; la boutique arrive dans l'app mobile |
| [0.3](#03--16-décembre-2026) | 16 décembre 2026 | On peut commander, livrer et encaisser |
| [0.2](#02--15-décembre-2026) | 15 décembre 2026 | L'application prend ses couleurs et se teste en ligne |
| [0.1](#01--14-décembre-2026) | 14 décembre 2026 | Les commerçants et les livreurs déposent leur dossier |

## 0.5 — 28 décembre 2026

**Back-office**
- Nouvelle page « Sauvegardes » : voir les copies de la base, en lancer une, et les télécharger en PostgreSQL, SQL ou Excel. Le fichier est déchiffré dans le navigateur, la phrase secrète n'est jamais envoyée au serveur (#29).
- Double authentification plus claire : chaque clé ajoutée au téléphone porte sa date et son heure, et un code refusé est accompagné d'une explication (#27).

**Corrigé**
- La vérification des sauvegardes échouait sur la base en ligne. Les copies déjà faites redeviennent utilisables (#28).

**À savoir** : la page « Sauvegardes » a besoin d'une clé GitHub à ajouter dans Vercel. Les étapes sont dans [SAUVEGARDE-BASE.md](SAUVEGARDE-BASE.md).

## 0.4 — 25 décembre 2026

**Clients**
- La boutique est dans l'app mobile : rayons, recherche, panier, commande et suivi, en français et en arabe (#23), avec de vraies photos (#24).
- Si un prix change pendant que le produit est au panier, le client voit le nouveau total et confirme à nouveau. Avant, le nouveau prix était facturé sans prévenir (#21).
- Un produit indisponible ne peut plus être ajouté au panier depuis le site (#25).

**Commerçants**
- Prix modifiables un par un ou en pourcentage sur plusieurs produits, avec un historique (#21).

**Back-office**
- Page « Prix » : mêmes actions pour tous les commerçants, avec un motif obligatoire que le commerçant peut lire (#21).
- Page « Utilisateurs » : chercher un compte, donner ou retirer un rôle, suspendre et réactiver (#22).
- Page « Produits » : ajouter, modifier ou rendre indisponible un produit de n'importe quel commerçant (#25).
- QR code à scanner pour activer la double authentification (#26).

**Sécurité des données**
- Copie chiffrée de la base chaque jour, avec un essai de restauration à chaque fois (#20).

**À savoir** : l'app mobile a été vérifiée dans son aperçu web, pas encore sur un vrai téléphone. Les espaces commerçant, local et livreur restent sur le site.

## 0.3 — 16 décembre 2026

**Clients**
- Boutique en ligne sur le site : rayons, recherche, fiches produits, panier d'un seul commerçant, choix du créneau et paiement à la livraison (#15).
- Suivi de la commande étape par étape, et annulation tant que le commerçant n'a pas accepté (#15).
- Vraies photos pour les produits et les rayons (#17).

**Commerçants, local et livreurs**
- Espace commerçant : tableau de bord, commandes et produits (#15).
- Espace du local de Témara : réception des commandes, attribution à un livreur et caisse des espèces (#15).
- Espace livreur : livraisons du jour, itinéraire et montant à encaisser (#15).

**Corrigé**
- Le local voit toutes les commandes, y compris celles encore chez le commerçant. Le commerçant voit le nom de sa boutique (#16).
- Messages clairs quand le compte connecté n'a pas accès à une page (#18) ou que la session est fermée (#19).

**À savoir** : les frais de livraison (15 DH à Témara et Rabat, 20 DH à Salé, 30 DH à Kénitra), la livraison offerte dès 350 DH, le minimum de 50 DH et le plafond de 1 500 DH sont des valeurs proposées, à confirmer.

## 0.2 — 15 décembre 2026

- Interface aux couleurs de KHEddAR, vert profond et jaune, avec le logo, sur le site et l'app mobile (#8).
- Première app mobile : connexion et dossier de commerçant ou de livreur (#6).
- Version de test en ligne, gratuite et sans carte bancaire (#7, remplacée par #9), puis corrections de la mise en ligne (#10 à #14).
- Envoi des codes de connexion par SMS Orange préparé (#5).

**À savoir** : aucun SMS réel ne part encore, il faut un contrat avec Orange Maroc. Dans la version de test, le code s'affiche à l'écran.

## 0.1 — 14 décembre 2026

- Base du projet : site, app mobile, serveur et base de données (#1).
- Connexion par code reçu sur le téléphone (#2).
- Dossier pour devenir commerçant ou livreur, en français et en arabe, sur PC et téléphone (#2, #4), avec pièces justificatives (#3).
- Back-office : examiner un dossier, l'approuver, demander une correction ou le refuser, derrière une double authentification (#3, #4).

---

## Tenir ce journal à jour

- Chaque pull request visible par un utilisateur ajoute une ligne sous « Prochaine version », en haut du journal (créer cette section si elle n'existe pas).
- À la mise en ligne, remplacer « Prochaine version » par le numéro suivant et la date, puis compléter le tableau.
- Écrire ce que la personne peut faire, pas comme c'est codé. Signaler sous « À savoir » ce qui n'est pas vérifié ou pas encore actif.
- Le dépôt est public : aucun secret ni donnée personnelle ici.
- Les numéros ont été attribués après coup, par journée de mise en ligne (dates de fusion GitHub, heure UTC). Les fichiers `package.json` et `app.json` indiquent toujours 0.1.0.
