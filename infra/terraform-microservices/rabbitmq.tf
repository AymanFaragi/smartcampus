resource "kubernetes_service_v1" "rabbitmq" {
  metadata {
    name      = "rabbitmq"
    namespace = kubernetes_namespace_v1.smartcampus.metadata[0].name
    labels    = merge(local.labels, { app = "rabbitmq" })
  }

  spec {
    type     = "ClusterIP"
    selector = { app = "rabbitmq" }

    port {
      name        = "amqp"
      port        = 5672
      target_port = 5672
    }
    port {
      name        = "management"
      port        = 15672
      target_port = 15672
    }
  }
}

resource "kubernetes_stateful_set_v1" "rabbitmq" {
  metadata {
    name      = "rabbitmq"
    namespace = kubernetes_namespace_v1.smartcampus.metadata[0].name
    labels    = merge(local.labels, { app = "rabbitmq" })
  }

  spec {
    service_name = kubernetes_service_v1.rabbitmq.metadata[0].name
    replicas     = 1

    selector {
      match_labels = { app = "rabbitmq" }
    }

    template {
      metadata {
        labels = merge(local.labels, { app = "rabbitmq" })
      }

      spec {
        container {
          name  = "rabbitmq"
          image = "rabbitmq:3.13-management-alpine"

          port {
            container_port = 5672
          }
          port {
            container_port = 15672
          }

          env {
            name = "RABBITMQ_DEFAULT_USER"
            value_from {
              config_map_key_ref {
                name = kubernetes_config_map_v1.config.metadata[0].name
                key  = "RABBITMQ_USER"
              }
            }
          }
          env {
            name = "RABBITMQ_DEFAULT_PASS"
            value_from {
              secret_key_ref {
                name = kubernetes_secret_v1.secret.metadata[0].name
                key  = "RABBITMQ_PASSWORD"
              }
            }
          }

          volume_mount {
            name       = "data"
            mount_path = "/var/lib/rabbitmq"
          }

          readiness_probe {
            tcp_socket {
              port = 5672
            }
            initial_delay_seconds = 10
            timeout_seconds       = 5
            period_seconds        = 10
          }

          resources {
            requests = { cpu = "100m", memory = "256Mi" }
            limits   = { memory = "512Mi" }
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
