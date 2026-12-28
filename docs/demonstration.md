# Démonstration de SmartCampus

Durée : environ 12 minutes. L'application est déployée (voir le [README](../README.md)) et répond sur <http://localhost:4200>, la gateway sur <http://localhost:8081>.

## La veille et le jour même

1. Créer les données aux dates de la présentation. Le script demande Node 20 ou plus récent, et les mots de passe des trois comptes de démonstration (voir le README) :

   ```bash
   export MOT_DE_PASSE_ETUDIANT=... MOT_DE_PASSE_ENSEIGNANT=... MOT_DE_PASSE_ADMIN=...
   node scripts/donnees-demo.mjs --date 2027-01-15
   ```

   Sans `--date`, il prépare la journée en cours. Un créneau déjà passé est refusé : lancer le script avant 10 h, ou la veille.

2. Ouvrir deux fenêtres de navigateur, dont une privée : une pour l'étudiant, une pour l'administrateur.
3. Importer la collection Postman et renseigner les mots de passe dans l'environnement « SmartCampus ».
4. Vérifier que tout est prêt : `docker compose ps`, ou `kubectl -n smartcampus get pods`.

Entre deux répétitions, `node scripts/donnees-demo.mjs --reinitialiser` annule les réservations à venir de l'étudiant et de l'enseignant, puis recrée celles de la démonstration. Réactiver aussi la salle C-011 si elle a été désactivée.

## Déroulé

| # | Qui | Action | Ce qu'il faut montrer |
|---|---|---|---|
| 1 | Étudiant | Se connecter avec un mauvais mot de passe, puis avec le bon | Le message ne dit pas si le compte existe |
| 2 | Étudiant | Tableau de bord | Prochaine réservation, quota de 2 sur 3 |
| 3 | Étudiant | Salles : filtrer les salles de cours de 35 places, ouvrir A-101 | Équipements et problème en cours sur la salle |
| 4 | Étudiant | Réserver une salle libre le lendemain | Confirmation immédiate, quota de 3 sur 3 |
| 5 | Étudiant | Tenter une quatrième réservation | Refusée : 3 réservations à venir au maximum |
| 6 | Étudiant | Signaler un problème dans B-204 | Numéro du signalement, puis suivi dans « Signalements » |
| 7 | Administrateur | Signalements : prendre en charge, puis résoudre avec une réponse | L'étudiant voit la réponse ; le compteur de la salle redescend (RabbitMQ) |
| 8 | Administrateur | Salles : désactiver C-011 | La réservation de l'enseignant est annulée, motif « salle désactivée » (RabbitMQ) |
| 9 | Administrateur | Comptes et journal de sécurité | Création d'un compte ; l'échec de l'étape 1 est dans le journal |
| 10 | Postman | Lancer toute la collection | 401, 403, conflit de réservation, puis jeton refusé après la déconnexion |
| 11 | Terminal | `ansible-playbook site.yml` depuis `infra/ansible` | Déploiement vérifié, `changed=0` |
| 12 | Jenkins | Dernier build de `main` | Tests backend et frontend verts |

Avant l'étape 10, l'étudiant doit avoir au plus 2 réservations à venir : annuler celle de l'étape 4 depuis « Mes réservations ». C'est aussi l'occasion de montrer l'annulation.

Pour finir, réactiver C-011.

## Parcours à vérifier avant la présentation

À refaire dans l'application déployée. Une anomalie est corrigée ou enregistrée dans Jira.

**Étudiant**

- [ ] Connexion, tableau de bord, profil, déconnexion
- [ ] Recherche et filtres des salles, page d'une salle
- [ ] Réservation, conflit de créneau, quota de 3, annulation
- [ ] Signalement, doublon refusé, suivi
- [ ] `/admin/salles` affiche « Accès refusé »

**Enseignant**

- [ ] Plus de 3 réservations à venir
- [ ] Une réservation annulée par l'administration affiche son motif
- [ ] Signalement et suivi

**Administrateur**

- [ ] Création, modification et désactivation d'une salle
- [ ] Liste de toutes les réservations, annulation d'une réservation à venir
- [ ] Signalement pris en charge, résolu, puis un autre rejeté avec une raison
- [ ] Création, désactivation et déverrouillage d'un compte
- [ ] Journal de sécurité

## En cas de problème

| Symptôme | Solution |
|---|---|
| Connexion refusée avec le bon mot de passe | Trois échecs verrouillent le compte : le déverrouiller dans Administration > Comptes |
| Erreur 403 à la connexion | Ouvrir l'application par `http://localhost:4200` : la gateway refuse les autres origines |
| Un service ne démarre pas | `docker compose logs <service>` ou `kubectl -n smartcampus logs deployment/<service>` |
| Postman : la réservation échoue (409) | L'étudiant a déjà 3 réservations à venir : en annuler une |
