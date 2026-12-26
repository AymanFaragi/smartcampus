resource "kubernetes_config_map_v1" "postgres_init" {
  metadata {
    name      = "postgres-init"
    namespace = kubernetes_namespace_v1.smartcampus.metadata[0].name
    labels    = local.labels
  }

  data = {
    # Sous Windows, le fichier peut avoir des fins de ligne que sh ne comprend pas
    "01-databases.sh" = replace(file("${path.module}/../../db/init/01-databases.sh"), "\r\n", "\n")
  }
}

resource "kubernetes_service_v1" "postgres" {
  metadata {
    name      = "postgres"
    namespace = kubernetes_namespace_v1.smartcampus.metadata[0].name
    labels    = merge(local.labels, { app = "postgres" })
  }

  spec {
    type     = "ClusterIP"
    selector = { app = "postgres" }

    port {
      port        = 5432
      target_port = 5432
    }
  }
}

resource "kubernetes_stateful_set_v1" "postgres" {
  metadata {
    name      = "postgres"
    namespace = kubernetes_namespace_v1.smartcampus.metadata[0].name
    labels    = merge(local.labels, { app = "postgres" })
  }

  spec {
    service_name = kubernetes_service_v1.postgres.metadata[0].name
    replicas     = 1

    selector {
      match_labels = { app = "postgres" }
    }

    template {
      metadata {
        labels = merge(local.labels, { app = "postgres" })
      }

      spec {
        container {
          name  = "postgres"
          image = "postgres:16-alpine"

          port {
            container_port = 5432
          }

          env {
            name  = "POSTGRES_USER"
            value = "postgres"
          }
          env {
            name  = "PGDATA"
            value = "/var/lib/postgresql/data/pgdata"
          }

          dynamic "env" {
            for_each = ["POSTGRES_PASSWORD", "SERVICES_DB_PASSWORD"]
            content {
              name = env.value
              value_from {
                secret_key_ref {
                  name = kubernetes_secret_v1.secret.metadata[0].name
                  key  = env.value
                }
              }
            }
          }

          volume_mount {
            name       = "data"
            mount_path = "/var/lib/postgresql/data"
          }
          volume_mount {
            name       = "init"
            mount_path = "/docker-entrypoint-initdb.d"
            read_only  = true
          }

          readiness_probe {
            exec {
              command = ["pg_isready", "-U", "postgres"]
            }
            timeout_seconds   = 5
            period_seconds    = 5
            failure_threshold = 10
          }

          resources {
            requests = { cpu = "100m", memory = "256Mi" }
            limits   = { memory = "512Mi" }
          }
        }

        volume {
          name = "init"
          config_map {
            name         = kubernetes_config_map_v1.postgres_init.metadata[0].name
            default_mode = "0755"
          }
        }
      }
    }

    volume_claim_template {
      metadata {
        name = "data"
      }
      spec {
        access_modes = ["ReadWriteOnce"]
        resources {
          requests = { storage = "1Gi" }
        }
      }
    }
  }
}
