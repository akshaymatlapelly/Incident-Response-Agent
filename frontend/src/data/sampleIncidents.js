export const SAMPLE_INCIDENTS = [
  {
    id: 'db-pool',
    label: 'Database Connection Pool Exhaustion',
    severity: 'Critical',
    title: 'Production API High Latency and 504 Timeouts',
    description:
      'Checkout and order endpoints are timing out with HTTP 504 during peak traffic.',
    logs: [
      '2026-12-16T10:01:02Z ERROR db.pool: TimeoutError: QueuePool limit of size 20 overflow 10 reached, connection timed out, timeout 30.00',
      '2026-12-16T10:01:03Z ERROR api.gateway: Upstream request to /api/v1/orders failed with 504 Gateway Timeout',
      '2026-12-16T10:01:05Z WARN db.health: Active connections=30, waiting_requests=48',
      '2026-12-16T10:01:08Z ERROR api.checkout: SQLAlchemy OperationalError: unable to acquire connection within 30s',
    ].join('\n'),
  },
  {
    id: 'gateway-timeout',
    label: 'API Gateway Timeout',
    severity: 'High',
    title: 'API Gateway Upstream 504 on Payment Webhook',
    description:
      'Ingress gateway returning 504 errors for payment callback routes after upstream deploy.',
    logs: [
      '2026-12-16T11:20:11Z WARN envoy.router: upstream_reset_before_response_started{remote_connection_failure}',
      '2026-12-16T11:20:15Z ERROR api.gateway: POST /webhooks/stripe timed out after 15000ms (upstream=payments-svc:8080)',
      '2026-12-16T11:20:18Z ERROR payments.worker: Request queue depth=412, p99_latency=16420ms',
    ].join('\n'),
  },
  {
    id: 'redis-failure',
    label: 'Redis Cache Connection Failure',
    severity: 'High',
    title: 'Redis Session Store Connection Refused',
    description:
      'Users are unable to log in after deployment; auth service logs show Redis connection errors.',
    logs: [
      '2026-12-16T11:14:20Z ERROR auth.session: redis.exceptions.ConnectionError: Error 111 connecting to redis-prod.internal:6379. Connection refused.',
      '2026-12-16T11:14:21Z ERROR api.auth: POST /login failed with HTTP 500 - session store unavailable',
      '2026-12-16T11:14:22Z INFO auth.retry: Retrying Redis connection (attempt 3/3)',
      '2026-12-16T11:14:25Z CRITICAL auth.health: Session cache healthcheck failed consecutively (5/5)',
    ].join('\n'),
  },
  {
    id: 'high-cpu',
    label: 'High CPU Utilization',
    severity: 'Medium',
    title: 'Search Worker Pods Throttled at 99% CPU',
    description:
      'Search indexing workers are experiencing CPU throttling and delayed event processing.',
    logs: [
      '2026-12-16T12:05:01Z WARN kubelet: Container search-worker cpu_cfs_throttled_periods_total spiked by 420%',
      '2026-12-16T12:05:04Z ERROR search.indexer: Regex backtracking timeout in document tokenizer for doc_id=98421',
      '2026-12-16T12:05:09Z WARN kafka.consumer: Consumer lag on topic search-events reached 18,450 messages',
    ].join('\n'),
  },
  {
    id: 'auth-failure',
    label: 'Authentication Service Failure',
    severity: 'Critical',
    title: 'JWT Signature Verification Failing Across Microservices',
    description:
      'All authenticated API requests are returning HTTP 401 after key rotation.',
    logs: [
      '2026-12-16T13:40:00Z ERROR auth.jwks: InvalidSignatureError: kid="key-2026-12" not found in cached JWKS',
      '2026-12-16T13:40:01Z ERROR api.orders: 401 Unauthorized - bearer token rejected by auth middleware',
      '2026-12-16T13:40:03Z WARN auth.cache: JWKS cache TTL remaining=3120s, manual refresh not triggered',
    ].join('\n'),
  },
]
