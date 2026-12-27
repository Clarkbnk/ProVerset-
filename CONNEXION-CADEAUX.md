# Pro Versets+ · Connexion et cadeaux

## Dans l’application web

À la première ouverture, le lecteur peut choisir un fournisseur, son pseudo, un nouveau compte ou le mode invité. Après déconnexion, l’arène présente le dernier pseudo de cet appareil. Le bouton « Utiliser un autre pseudo » permet de changer de joueur. Une session déjà active conserve l’accès direct à Focus. Un lien vers un cadeau ouvre en priorité sa carte.

Pour garder un compte existant, se connecter par pseudo, puis ouvrir **Mon compte → Associer Google** ou **Associer Apple**. Lors d’une première connexion sociale sans association, choisir un pseudo libre. Conserver le code de récupération hors de l’application. Il permet de créer un mot de passe depuis « Mot de passe oublié ». L’association utilise l’identité que Supabase a vérifiée. La passerelle ignore les identifiants de fournisseur transmis directement par le navigateur.

## Offrir, contrôler et recevoir

- **Profil → Offrir un abonnement** ouvre Pro à 2 $ US ou Pro+ à 5 $ US pour 15 mois par personne. Choisir 1 à 60 personnes, un décor et un texte. Pour une seule carte, le prénom est décoratif. La réservation à un pseudo existant est facultative.
- **Créer la commande** donne sa référence et prépare un message WhatsApp au +237 699 742 342. L’acheteur décide de l’envoyer. Le règlement reste manuel.
- **Gestionnaire → Offrir un abonnement → Vérifier un règlement** attend la référence de la commande. Comparer le pseudo, le pass, le montant reçu et la quantité avant de confirmer. Le gestionnaire ne peut pas confirmer son propre achat.
- **Offrir gratuitement** est réservé aux comptes autorisés à émettre les pass. Le serveur enregistre le motif interne et l’auteur. Un rôle de superviseur de groupe seul ne permet pas d’émettre ces cartes.
- **Mes cadeaux** permet de retrouver les commandes, de les actualiser, d’annuler un achat en attente et de partager un lien par destinataire. Le statut « Partagée » signale le retour du partage système. Il ne garantit pas la livraison. Une copie seule ne change pas ce statut. Si nécessaire, le lien peut être remplacé avant activation.
- **Bénéficiaire** ouvre la carte, vérifie son compte et les dates, puis confirme. Le lien sans réservation appartient au premier compte admissible qui confirme. Un cadeau ne peut être activé par son auteur. Après activation, le destinataire peut laisser un merci privé. Le prix et le motif interne restent absents de sa carte.
- Pro et Pro+ déjà activés gardent leurs dates. Le cadeau commence après la dernière période réservée. Une période offerte ne crée pas de crédit monétaire pour un changement d’offre. Dans le profil, les périodes futures sont indiquées dans « Gérer mon abonnement ».

## Recevoir un lien depuis la version 2.50

- Le pass personnel s’active dès l’ouverture du lien par son destinataire connecté. La carte cadeau attend « Accepter mon cadeau ». Un second clic retrouve les dates de la même activation. Le partage et l’aperçu du lien ne consomment aucun cadeau.
- Les nouveaux liens utilisent `/recevoir#/activation/…` et `/recevoir#/cadeau/…`. Garder le fragment privé et ne jamais le demander au destinataire dans une capture d’écran. Les anciens liens restent valides.
- À la première visite sans compte reconnu, la page propose la boutique adaptée et l’accès par navigateur. Après installation, rouvrir le message et toucher le même lien. Si nécessaire, se connecter au compte bénéficiaire. L’application mobile distingue l’ancien compte mobile du compte en ligne. Le changement se fait depuis « Mon compte ».
- Une nouvelle version signée de l’application est nécessaire pour recevoir les liens HTTPS directement. Avant sa diffusion, vérifier le fichier Apple sur les quatre domaines, publier le fichier Android `/.well-known/assetlinks.json` issu de Play Console avec le certificat de signature de la version distribuée, puis tester sur appareils physiques depuis un message reçu.

## Mise en service après validation

1. Sur le projet Supabase ProVersets Plus, appliquer `backend/subscriptions.sql` après les migrations de base et d’accès, puis `backend/identity.sql` et `backend/gifts.sql`. Déployer ensuite `backend/index.ts` pour la fonction existante `proversets` et publier le dossier web `app`. Le client utilise la clé publiable du projet. Les secrets restent côté serveur.
2. Confirmer le pseudo et l’identité du gestionnaire avant toute attribution de rôle. L’autorisation se trouve dans `proversets.access_issuers`. Elle permet aussi les dons gratuits. Aucun compte n’est promu par ces migrations.
3. Dans [les fournisseurs du projet](https://supabase.com/dashboard/project/jdqresncfotjhupvpiud/auth/providers), renseigner les identifiants de [Google](https://supabase.com/docs/guides/auth/social-login/auth-google) et d’[Apple](https://supabase.com/docs/guides/auth/social-login/auth-apple). Réserver les secrets aux consoles concernées. Le retour des deux fournisseurs vers Supabase est `https://jdqresncfotjhupvpiud.supabase.co/auth/v1/callback`.
4. Dans [la configuration des URL](https://supabase.com/dashboard/project/jdqresncfotjhupvpiud/auth/url-configuration), autoriser les adresses de retour exactes du site, notamment `https://pro-versets-plus-chi.vercel.app/` et `https://pro-versets-plus-chi.vercel.app/index.html` pour le démarrage installé. N’ajouter les autres domaines que s’ils sont utilisés. Les liens privés restent dans le fragment de l’adresse et ne sont pas transmis aux fournisseurs.
5. Faire une recette avec deux vrais comptes et un téléphone. Vérifier le retour après refus et après acceptation, l’association à un pseudo existant, le partage WhatsApp, puis la confirmation volontaire du cadeau. Le paiement hors ligne et les connexions réelles ne sont pas couverts par les tests simulés. L’application native iOS garde son parcours existant.

## Vérifications locales

Les commandes `node app/tools/test.mjs` et `node app/tools/test-subscriptions.mjs` couvrent la logique de l’application. Exécuter `node backend/test-identity-gateway.mjs` avec Node 24 pour la passerelle avec fournisseurs simulés. Les tests `node backend/test-subscriptions.mjs` et `node backend/test-gifts.mjs` utilisent PGlite sur une base éphémère avec fonctions de test. Installer `@electric-sql/pglite` dans l’environnement de test ou pointer `PGLITE_MODULE` vers son module. Ces fonctions de test ne sont jamais appliquées en production.
