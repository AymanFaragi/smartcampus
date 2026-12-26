# SmartCampus

SmartCampus aide les étudiants et les enseignants de l'ENSA Khouribga à trouver une salle libre, à la réserver et à signaler un problème. L'administration gère les salles, les réservations, les signalements et les comptes.

| Rôle | Ce qu'il peut faire |
|---|---|
| Étudiant | Chercher une salle, la réserver (3 réservations à venir au maximum), annuler, signaler un problème et suivre sa résolution |
| Enseignant | La même chose, sans limite de réservations |
| Administrateur | Gérer les salles, toutes les réservations, les signalements et les comptes, consulter le journal de sécurité |

## Architecture

```mermaid
flowchart LR
    N[Navigateur] --> F[frontend<br/>Angular + Nginx]
    F -->|/api| G[api-gateway]
    G --> A[auth-service]
    G --> R[room-service]
    G --> B[booking-service]
    G --> I[incident-service]
    B -->|état d'une salle| R
    I -->|état d'une salle| R
    A & R & B & I --> P[(PostgreSQL<br/>une base par service)]
    A & R & B & I <--> Q{{RabbitMQ}}
    Q --> G
```

| Dossier | Contenu |
|---|---|
| `frontend` | Application Angular 21, servie par Nginx |
| `api-gateway` | Point d'entrée unique : vérifie le jeton JWT et refuse les jetons révoqués |
| `auth-service` | Connexion, comptes, journal de sécurité |
| `room-service` | Salles et équipements |
| `booking-service` | Réservations |
| `incident-service` | Signalements |
| `common` | Code partagé par les services : sécurité, erreurs, événements |
| `k8s-microservices` | Fichiers Kubernetes de l'application |
| `infra/ansible` | Déploiement automatique sur Kubernetes |
| `infra/terraform` | Démonstration Terraform du TP6 |
| `postman`, `scripts` | Collection d'API et données de démonstration |

Les services échangent des événements par RabbitMQ. Par exemple, désactiver une salle annule ses réservations à venir, et se déconnecter révoque le jeton dans la gateway.

Technologies : Java 17, Spring Boot 3.5, Angular 21, PostgreSQL 16, RabbitMQ 3.13, Docker, Kubernetes, Jenkins.

## Lancer avec Docker Compose

Il faut Git, Docker avec Compose, un JDK 17 ou plus récent, Maven, et environ 4 Go de mémoire libre.

1. Récupérer le projet :

   ```bash
   git clone https://github.com/AymanFaragi/smartcampus.git
   cd smartcampus
   ```

2. Créer le fichier `.env`, puis remplacer les quatre valeurs `a-remplacer` :

   ```bash
   cp .env.example .env
   ```

   `JWT_SECRET` doit faire au moins 32 caractères. `openssl rand -hex 32` donne une valeur correcte.

3. Construire les services, puis tout démarrer :

   ```bash
   mvn -B clean package -DskipTests
   docker compose up -d --build --wait
   ```

   La première fois, le téléchargement des images prend plusieurs minutes. La commande se termine quand tous les conteneurs sont prêts.

4. Ouvrir <http://localhost:4200>.

| Adresse | Service |
|---|---|
| <http://localhost:4200> | Application |
| <http://localhost:8081> | Gateway (API) |
| <http://localhost:15672> | Console RabbitMQ (`smartcampus` et la valeur de `RABBITMQ_PASSWORD`) |

`docker compose logs -f auth-service` suit les logs d'un service. `docker compose down` arrête l'application et `docker compose down -v` efface aussi les données.

### Comptes de démonstration

Avec `SEED_DEMO_DATA=true`, l'application crée des salles et trois comptes. Ils servent seulement aux essais en local.

| Rôle | E-mail | Mot de passe |
|---|---|---|
| Étudiant | `etudiant@usms.ac.ma` | `Secret123` |
| Enseignant | `enseignant@usms.ac.ma` | `Campus2026` |
| Administrateur | `admin@usms.ac.ma` | `Admin2026` |

Pour une vraie installation, mettre `SEED_DEMO_DATA=false` avant le premier démarrage et choisir `ADMIN_EMAIL` (en `@usms.ac.ma`) et `ADMIN_PASSWORD`. Ce premier administrateur crée ensuite les autres comptes.

## Lancer avec Kubernetes

Il faut en plus Minikube, kubectl et environ 6 Go de mémoire libre.

1. Démarrer Minikube :

   ```bash
   minikube start --memory 6g --cpus 4
   ```

2. Construire les images et les charger dans Minikube :

   ```bash
   mvn -B clean package -DskipTests
   for service in auth-service room-service booking-service incident-service api-gateway; do
     docker build -t "smartcampus-$service:1.0" --build-arg SERVICE="$service" .
     minikube image load "smartcampus-$service:1.0"
   done
   docker build -t smartcampus-frontend:1.0 frontend
   minikube image load smartcampus-frontend:1.0
   ```

3. Créer le fichier des secrets, puis remplacer les valeurs `a-remplacer`. Git ignore ce fichier.

   ```bash
   cp k8s-microservices/01-secret.yaml.example k8s-microservices/01-secret.yaml
   ```

4. Déployer :

   ```bash
   kubectl apply -f k8s-microservices/
   kubectl -n smartcampus wait --for=condition=Available deployment --all --timeout=15m
   ```

   Le déploiement peut aussi se faire avec Ansible : voir [infra/ansible](infra/ansible/README.md).

5. Ouvrir l'accès, dans deux terminaux, puis aller sur <http://localhost:4200> :

   ```bash
   kubectl -n smartcampus port-forward service/frontend 4200:8080
   ```

   ```bash
   kubectl -n smartcampus port-forward service/api-gateway 8081:8080
   ```

   Le second terminal sert seulement à la collection Postman et au script de données. Garder le port 4200 pour l'application : la gateway refuse les autres origines.

## Lancer les tests

```bash
mvn -B verify                # backend, sans base ni RabbitMQ à installer
cd frontend
npm ci
npx ng test --watch=false    # frontend (Node 24)
```

Jenkins lance ces mêmes tests à chaque push : voir le [Jenkinsfile](Jenkinsfile).

## Démonstration

- [docs/demonstration.md](docs/demonstration.md) : préparation, déroulé et parcours à vérifier.
- `scripts/donnees-demo.mjs` : crée des réservations et des signalements aux dates de la présentation.
- `postman/` : importer les deux fichiers dans Postman, choisir l'environnement « SmartCampus », renseigner les trois mots de passe, puis lancer la collection.

## Équipe

| Membre | GitHub |
|---|---|
| Ayman Faragi | [@AymanFaragi](https://github.com/AymanFaragi) |
| Adil Qaba | [@qaba789](https://github.com/qaba789) |
| Oussama Ouadia | [@oussamahc](https://github.com/oussamahc) |

Projet réalisé à l'ENSA Khouribga.
