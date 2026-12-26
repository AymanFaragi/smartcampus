# Déploiement avec Ansible

Le playbook `site.yml` déploie les quatre services, la gateway et le frontend dans le cluster Kubernetes courant. Il applique les fichiers de `k8s-microservices`, attend que tous les pods soient prêts, puis vérifie que l'application répond.

## Installer

Ansible fonctionne sous Linux, macOS ou WSL. Depuis ce dossier :

```bash
python3 -m venv .venv
. .venv/bin/activate
pip install -r requirements.txt
ansible-galaxy collection install -r requirements.yml
```

## Préparer la base

Le playbook attend une base déjà en place : le namespace, la configuration, les secrets, PostgreSQL et RabbitMQ. C'est le rôle de Terraform (SC-44). Sans Terraform, depuis la racine du dépôt :

```bash
cp k8s-microservices/01-secret.yaml.example k8s-microservices/01-secret.yaml   # puis remplacer les valeurs
kubectl apply -f k8s-microservices/00-namespace.yaml
kubectl apply -f k8s-microservices/01-secret.yaml -f k8s-microservices/02-configmap.yaml \
  -f k8s-microservices/03-postgres.yaml -f k8s-microservices/04-rabbitmq.yaml
```

Les secrets restent dans Kubernetes : Ansible vérifie qu'ils existent, sans les afficher ni les enregistrer.

## Déployer

```bash
ansible-playbook site.yml
```

Une seconde exécution affiche `changed=0`.

Par défaut, le playbook utilise les images `smartcampus-*:1.0` chargées dans Minikube. Pour les images de Docker Hub :

```bash
ansible-playbook site.yml -e microservices_image_prefix=<compte>/ -e microservices_image_tag=<version>
```
