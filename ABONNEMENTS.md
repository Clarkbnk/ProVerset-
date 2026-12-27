# Pro Versets+ · Abonnements 2.48.0

## Publication

1. Sur la base qui héberge les comptes, appliquer `backend/subscriptions.sql` après les schémas existants `schema.sql` et `access.sql`. La migration est rejouable et conserve les anciens liens.
2. Déployer `backend/index.ts` sur le service ProVersets. Conserver le routage existant de `pv_dispatch_v2`. Vérifier que le compte du gestionnaire figure déjà dans `proversets.access_issuers`. Aucun gestionnaire n’est ajouté automatiquement.
3. Vérifier avec deux comptes distincts le statut, la commande, le contrôle du montant et l’activation. Publier ensuite le dossier `app`. Le cache hors ligne passe à 2.48.0.
4. Tester sur un téléphone le passage vers WhatsApp et le retour dans le navigateur par le lien d’activation. Le profil dans l’application iOS native garde son parcours sans achat externe.

## Règlement

Depuis **Profil → Gérer mon abonnement**, sélectionner Pro à 2 USD ou Pro+ à 5 USD pour 15 mois. Le serveur calcule le montant. Le devis est valable 24 h au maximum et expire au plus tard à la fin du pass actuel. Le client envoie lui-même la demande sur WhatsApp au +237 699 742 342. Aucun prélèvement automatique.

Dans **Mon compte → Vérifier un règlement**, le gestionnaire recherche le numéro de commande, contrôle le pseudo et vérifie la réception du montant avant de confirmer. Il transmet le lien en privé. Le bénéficiaire connecté vérifie l’échéance et clique sur **Activer mon pass**. Remplacer un lien invalide le précédent. Une activation répétée ne prolonge pas deux fois un pass.

Pour garder la même date, la différence de 3 USD est calculée au prorata des jours restants de chaque période Pro payée. Pour une nouvelle période de 15 mois, le crédit disponible est déduit de 5 USD. Le calcul est fait en jours UTC et arrondi au centime. Exemple avec 304 jours sur 456, le crédit est de 1,33 USD, le complément de 2 USD ou le nouveau pass de 3,67 USD. Une mise à niveau à échéance conservée doit être activée avant cette échéance. En cas de dépassement après paiement, le gestionnaire doit traiter le règlement avec le bénéficiaire à partir du reçu.

## Accès et limites

- Les trois compteurs gratuits sont locaux au navigateur et au compte actif. Ils repartent à zéro à minuit local. Une reprise dans les 30 minutes conserve l’ouverture de lecture. Une même invitation déjà comptée ne consomme pas une deuxième partie dans la journée. Changer d’appareil ou effacer les données locales réinitialise les compteurs.
- Les commandes, les liens, les groupes et les droits d’organisation à distance sont contrôlés sur le serveur. Les activités hors ligne s’appuient sur le dernier état connu du pass jusqu’à expiration. Les anciens cadeaux et accès restent indépendants du crédit monétaire.
- Un responsable Pro+ peut proposer un plan commun par groupe, ajuster les dates et les chapitres, suivre les lectures déclarées depuis l’adhésion et imprimer le bilan en PDF via la boîte d’impression du navigateur. Chaque membre choisit de l’ajouter à son calendrier personnel. Les notes et prières ne sont pas partagées.

## Tests locaux

- `node app/tools/test.mjs` pour la suite existante et `node app/tools/test-subscriptions.mjs` pour les compteurs.
- `node backend/test-subscriptions.mjs` avec le module `@electric-sql/pglite` disponible ou un chemin vers le module dans `PGLITE_MODULE`. La base est temporaire. Aucune opération sur les données de production.
