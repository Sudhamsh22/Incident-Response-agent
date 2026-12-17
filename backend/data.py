"""Original synthetic fixtures. No customer data or real outage claims."""
from datetime import datetime, timedelta, timezone

SERVICES = ["payments-api", "auth-service", "checkout-worker", "api-gateway", "notifications"]

FAMILIES = {
    "pool": {
        "title": "Database connection pool exhausted",
        "cause": "Connection pool exhaustion caused by unreleased database connections after request timeouts.",
        "symptom": "Database connection timeouts and elevated request latency",
        "logs": "ERROR HikariPool-1 - Connection is not available, request timed out after 30000ms.\nWARN pool stats: total=20 active=20 idle=0 waiting=87\nERROR upstream request failed: SQLTransientConnectionException\nMETRIC http_request_duration_p99=12.4s error_rate=23.8%",
        "worked": "Fix the connection leak and configure connectionTimeout and maxLifetime",
        "detail": "Inspect long-running transactions, release leaked connections with try/finally, and set a bounded connection lifetime. Validate active connections and p99 latency before and after the change.",
        "failed": "Restart all application pods",
        "failure_reason": "The restart briefly cleared connections, but the leak exhausted the pool again within 12 minutes. A simultaneous restart also caused a reconnection surge.",
        "command": "SELECT state, count(*) FROM pg_stat_activity GROUP BY state;",
        "keywords": ["pool", "hikaripool", "connection", "sqltransientconnectionexception", "idle=0", "waiting", "database", "transaction"],
    },
    "certificate": {
        "title": "Expired upstream TLS certificate",
        "cause": "An expired upstream TLS certificate caused the service-to-service handshake to fail.",
        "symptom": "TLS handshake failures and upstream authentication errors",
        "logs": "ERROR TLS handshake failed: x509: certificate has expired or is not yet valid\nWARN upstream connect error: CERT_HAS_EXPIRED\nERROR gateway returned 502 for /v1/token\nMETRIC tls_handshake_errors=342 error_rate=18.2%",
        "worked": "Renew the upstream certificate and reload the TLS configuration",
        "detail": "Confirm the certificate expiry and issuer chain. Renew the affected certificate, reload the service configuration, and validate the handshake from a client in the same network.",
        "failed": "Disable TLS certificate verification",
        "failure_reason": "Bypassing verification concealed the expired certificate and introduced an insecure connection. It did not repair the certificate chain.",
        "command": "openssl x509 -in /path/to/certificate.pem -noout -dates -issuer",
        "keywords": ["tls", "certificate", "cert_has_expired", "x509", "handshake", "ssl", "issuer"],
    },
    "deployment": {
        "title": "Incompatible configuration after deployment",
        "cause": "A recent deployment introduced an incompatible configuration value and repeated container crashes.",
        "symptom": "CrashLoopBackOff following a deployment and configuration errors",
        "logs": "ERROR startup failed: ConfigValidationError: unknown property DB_POOL_MODE\nWARN pod restart count=12 reason=CrashLoopBackOff\nINFO deployment release=v2.18.0 previous=v2.17.4\nMETRIC ready_replicas=0 desired_replicas=4",
        "worked": "Roll back the release and validate the configuration schema",
        "detail": "Compare the failing release with the last healthy configuration. Review a rollback with the incident commander, then validate the environment variables against the expected schema before redeploying.",
        "failed": "Increase the container memory limit",
        "failure_reason": "The container failed during configuration validation rather than memory allocation. Raising the limit left every replica in a crash loop.",
        "command": "kubectl rollout history deployment/<service> -n <namespace>",
        "keywords": ["deploy", "deployment", "crashloopbackoff", "configvalidationerror", "configuration", "release", "replicas", "startup"],
    },
    "queue": {
        "title": "Consumer lag from a poison message",
        "cause": "A malformed message retried indefinitely, blocking the consumer partition and building a backlog.",
        "symptom": "Growing consumer lag and repeated deserialization errors",
        "logs": "ERROR consumer deserialization failed at partition=3 offset=9281\nWARN retry attempt=104 for message_id=msg_8af2\nMETRIC consumer_lag=24800 queue_depth=24812\nINFO healthy partitions=7 blocked_partitions=1",
        "worked": "Quarantine the poison message and enforce a bounded retry policy",
        "detail": "Inspect the failing offset and preserve the original payload. Route the malformed message to a dead-letter queue after review, then apply bounded retries and verify that consumer lag recovers.",
        "failed": "Scale out additional consumers without isolating the message",
        "failure_reason": "Additional consumers repeatedly received the same malformed message. The affected partition stayed blocked and processing costs increased.",
        "command": "kafka-consumer-groups --bootstrap-server <broker> --group <group> --describe",
        "keywords": ["consumer", "lag", "queue", "deserialization", "poison", "partition", "offset", "backlog", "retry"],
    },
}


def seed_incidents():
    items = []
    base = datetime(2026, 12, 16, 9, 0, tzinfo=timezone.utc)
    index = 0
    for service in SERVICES:
        for family, spec in FAMILIES.items():
            for occurrence in range(2):
                index += 1
                created = base - timedelta(days=index * 2 + occurrence)
                items.append({
                    "id": f"INC-{1000 + index}", "title": spec["title"] if occurrence == 0 else {
                        "pool": "Connection leak after request timeouts",
                        "certificate": "Certificate renewal missed on upstream",
                        "deployment": "Worker crash loop after configuration change",
                        "queue": "Retry storm blocked a consumer partition",
                    }[family], "service": service,
                    "severity": "critical" if family == "pool" else "high", "status": "resolved",
                    "logs": spec["logs"], "family": family, "root_cause": spec["cause"],
                    "fixes": [{"fix": spec["failed"], "outcome": "failed", "notes": spec["failure_reason"]},
                              {"fix": spec["worked"], "outcome": "worked", "notes": spec["detail"]}],
                    "created_at": created.isoformat(), "resolved_at": (created + timedelta(minutes=18 + index % 23)).isoformat(),
                    "synthetic": True, "learned": False,
                })
    for index, (service, family, title) in enumerate([
        ("payments-api", "pool", "Elevated payment failures & latency"),
        ("auth-service", "certificate", "Authentication handshake failures"),
        ("checkout-worker", "deployment", "Checkout workers failing after deploy"),
    ], 41):
        spec = FAMILIES[family]
        items.append({"id": f"INC-{1000 + index}", "title": title, "service": service,
                      "severity": "critical" if family == "pool" else "high", "status": "investigating",
                      "logs": spec["logs"], "family": None, "root_cause": "", "fixes": [],
                      "created_at": (base + timedelta(hours=16, minutes=index - 41)).isoformat(),
                      "resolved_at": None, "synthetic": True, "learned": False})
    return items


# These alerts are not stored in the memory corpus. They use separately written logs.
HOLDOUTS = [
    {"service": service, "family": family, "title": title, "logs": logs}
    for service, family, title, logs in [
        ("payments-api", "pool", "Payments timing out", "Database connection unavailable; HikariPool waiting=102 idle=0. Transactions never release their connection."),
        ("auth-service", "certificate", "Token upstream unavailable", "TLS handshake rejected: x509 certificate expired. The issuer chain has an expired certificate."),
        ("checkout-worker", "deployment", "Workers crash after release", "New deployment enters CrashLoopBackOff. ConfigValidationError reports a configuration property missing at startup."),
        ("api-gateway", "queue", "Events stopped flowing", "Consumer partition stuck at offset 731; deserialization error repeats while queue backlog and consumer lag grow."),
        ("notifications", "pool", "Notification database timeout", "Connection acquire timeout. Database pool is fully active; idle=0 and waiting requests increase."),
        ("payments-api", "certificate", "Provider connection rejected", "SSL handshake fails with CERT_HAS_EXPIRED on the upstream certificate. TLS issuer checks fail."),
        ("auth-service", "deployment", "Auth release unhealthy", "Deployment release has zero ready replicas. Startup configuration rejected with ConfigValidationError."),
        ("checkout-worker", "queue", "Checkout backlog growing", "Queue consumer retry count=200; deserialization failed on one offset. Partition lag is increasing."),
        ("api-gateway", "pool", "Gateway requests hang", "HikariPool reports database connection exhaustion; idle=0 and transaction sessions remain open."),
        ("notifications", "certificate", "Notification delivery unavailable", "TLS handshake blocked: certificate expired. x509 validation and SSL negotiation failed."),
    ]
]
