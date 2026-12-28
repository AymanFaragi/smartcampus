output "namespace" {
  value = kubernetes_namespace_v1.smartcampus.metadata[0].name
}

output "postgres_host" {
  value = "${kubernetes_service_v1.postgres.metadata[0].name}:5432"
}

output "rabbitmq_host" {
  value = "${kubernetes_service_v1.rabbitmq.metadata[0].name}:5672"
}
