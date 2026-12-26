locals {
  k8s_dir = "${path.module}/../../k8s-microservices"
  labels  = { "app.kubernetes.io/part-of" = "smartcampus" }
}

resource "kubernetes_namespace_v1" "smartcampus" {
  metadata {
    name = var.namespace
  }
}

# Les valeurs viennent du fichier Kubernetes du dépôt, pour ne pas les écrire deux fois
resource "kubernetes_config_map_v1" "config" {
  metadata {
    name      = "smartcampus-config"
    namespace = kubernetes_namespace_v1.smartcampus.metadata[0].name
    labels    = local.labels
  }

  data = yamldecode(file("${local.k8s_dir}/02-configmap.yaml")).data
}

resource "kubernetes_secret_v1" "secret" {
  metadata {
    name      = "smartcampus-secret"
    namespace = kubernetes_namespace_v1.smartcampus.metadata[0].name
    labels    = local.labels
  }

  data = {
    POSTGRES_PASSWORD    = var.postgres_password
    SERVICES_DB_PASSWORD = var.services_db_password
    RABBITMQ_PASSWORD    = var.rabbitmq_password
    JWT_SECRET           = var.jwt_secret
    ADMIN_EMAIL          = var.admin_email
    ADMIN_PASSWORD       = var.admin_password
  }
}
