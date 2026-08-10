export interface SeedSkill {
  slug: string
  name: string
  description: string
  domain: string
  difficulty: number
  estimatedMinutes: number
  prerequisiteSlugs: string[]
}

export const BACKEND_ENGINEERING_SKILLS: SeedSkill[] = [
  // ── Foundations (1-20) ──────────────────────────────────────────────────
  {
    slug: 'cs-basics-binary-hex',
    name: 'Binary and Hexadecimal Representations',
    description:
      'Understand bits, bytes, binary arithmetic, and hexadecimal notation used in memory.',
    domain: 'Foundations',
    difficulty: 1,
    estimatedMinutes: 25,
    prerequisiteSlugs: [],
  },
  {
    slug: 'cs-basics-char-encoding',
    name: 'Character Encodings (ASCII & UTF-8)',
    description: 'Learn how text characters are encoded as byte sequences in memory and strings.',
    domain: 'Foundations',
    difficulty: 1,
    estimatedMinutes: 30,
    prerequisiteSlugs: ['cs-basics-binary-hex'],
  },
  {
    slug: 'cs-basics-os-processes',
    name: 'Operating System Processes & Threads',
    description:
      'Understand process boundaries, virtual memory, thread execution, and context switches.',
    domain: 'Foundations',
    difficulty: 2,
    estimatedMinutes: 45,
    prerequisiteSlugs: ['cs-basics-binary-hex'],
  },
  {
    slug: 'cs-basics-concurrency-primitives',
    name: 'Concurrency Primitives (Mutex, Lock, Semaphore)',
    description: 'Learn thread synchronization mechanisms, race conditions, and deadlocks.',
    domain: 'Foundations',
    difficulty: 3,
    estimatedMinutes: 50,
    prerequisiteSlugs: ['cs-basics-os-processes'],
  },
  {
    slug: 'cs-basics-io-models',
    name: 'I/O Models (Blocking, Non-Blocking, Event-Driven)',
    description:
      'Understand synchronous vs asynchronous I/O and multiplexing syscalls (epoll/kqueue).',
    domain: 'Foundations',
    difficulty: 3,
    estimatedMinutes: 55,
    prerequisiteSlugs: ['cs-basics-os-processes'],
  },

  // ── Networking (21-40) ──────────────────────────────────────────────────
  {
    slug: 'net-osi-model',
    name: 'OSI & TCP/IP Layered Network Models',
    description: 'Learn the 7 OSI layers and 4 TCP/IP layers from physical medium to application.',
    domain: 'Networking',
    difficulty: 1,
    estimatedMinutes: 30,
    prerequisiteSlugs: ['cs-basics-binary-hex'],
  },
  {
    slug: 'net-tcp-ip-handshake',
    name: 'TCP 3-Way Handshake & Connection State',
    description:
      'Understand SYN, SYN-ACK, ACK, sequence numbers, window sizing, and FIN teardowns.',
    domain: 'Networking',
    difficulty: 2,
    estimatedMinutes: 40,
    prerequisiteSlugs: ['net-osi-model'],
  },
  {
    slug: 'net-udp-protocol',
    name: 'UDP Protocol & Datagram Networking',
    description:
      'Learn connectionless networking, datagram packet headers, and real-time streaming tradeoffs.',
    domain: 'Networking',
    difficulty: 2,
    estimatedMinutes: 35,
    prerequisiteSlugs: ['net-osi-model'],
  },
  {
    slug: 'net-dns-resolution',
    name: 'DNS Domain Resolution & Record Types',
    description:
      'Understand recursive resolvers, root servers, A, AAAA, CNAME, MX, and TXT records.',
    domain: 'Networking',
    difficulty: 2,
    estimatedMinutes: 35,
    prerequisiteSlugs: ['net-osi-model'],
  },
  {
    slug: 'net-tls-handshake',
    name: 'TLS 1.3 Encryption & Handshake',
    description:
      'Learn public key cryptography, certificate authorities, Diffie-Hellman key exchanges, and TLS 1.3.',
    domain: 'Networking',
    difficulty: 3,
    estimatedMinutes: 50,
    prerequisiteSlugs: ['net-tcp-ip-handshake', 'net-dns-resolution'],
  },
  {
    slug: 'net-http-1-1-methods-headers',
    name: 'HTTP/1.1 Protocol Methods & Headers',
    description:
      'Understand GET, POST, PUT, DELETE, PATCH, OPTIONS, status codes, and request/response headers.',
    domain: 'Networking',
    difficulty: 2,
    estimatedMinutes: 40,
    prerequisiteSlugs: ['net-tcp-ip-handshake'],
  },
  {
    slug: 'net-http-2-multiplexing',
    name: 'HTTP/2 Binary Framing & Multiplexing',
    description:
      'Learn multiplexed streams, HPACK header compression, and server push over single TCP connection.',
    domain: 'Networking',
    difficulty: 3,
    estimatedMinutes: 45,
    prerequisiteSlugs: ['net-http-1-1-methods-headers', 'net-tls-handshake'],
  },
  {
    slug: 'net-http-3-quic',
    name: 'HTTP/3 & QUIC Transport Protocol',
    description:
      'Understand UDP-based transport, head-of-line blocking elimination, and connection migration.',
    domain: 'Networking',
    difficulty: 4,
    estimatedMinutes: 45,
    prerequisiteSlugs: ['net-http-2-multiplexing', 'net-udp-protocol'],
  },
  {
    slug: 'net-websockets-duplex',
    name: 'WebSocket Protocol & Full-Duplex Framing',
    description:
      'Learn HTTP upgrade handshake, WebSocket frame masking, heartbeats, and full-duplex communication.',
    domain: 'Networking',
    difficulty: 3,
    estimatedMinutes: 40,
    prerequisiteSlugs: ['net-http-1-1-methods-headers'],
  },
  {
    slug: 'net-grpc-protobuf',
    name: 'gRPC & Protocol Buffers Serialization',
    description:
      'Understand binary serialization schemas, code generation, RPC stubs, and gRPC streaming.',
    domain: 'Networking',
    difficulty: 3,
    estimatedMinutes: 50,
    prerequisiteSlugs: ['net-http-2-multiplexing'],
  },

  // ── Database & Storage (41-70) ─────────────────────────────────────────
  {
    slug: 'db-relational-modeling-1nf-3nf',
    name: 'Relational Data Modeling & Normalization',
    description:
      'Learn entity-relationship design, primary keys, foreign keys, 1NF, 2NF, and 3NF rules.',
    domain: 'Databases',
    difficulty: 2,
    estimatedMinutes: 45,
    prerequisiteSlugs: [],
  },
  {
    slug: 'db-sql-queries-joins',
    name: 'SQL Querying, Aggregates & Multi-Table Joins',
    description: 'Master SELECT, INNER JOIN, LEFT JOIN, GROUP BY, HAVING, subqueries, and CTEs.',
    domain: 'Databases',
    difficulty: 2,
    estimatedMinutes: 50,
    prerequisiteSlugs: ['db-relational-modeling-1nf-3nf'],
  },
  {
    slug: 'db-acid-transactions',
    name: 'ACID Properties & Transaction Control',
    description:
      'Understand Atomicity, Consistency, Isolation, Durability, and BEGIN/COMMIT/ROLLBACK.',
    domain: 'Databases',
    difficulty: 3,
    estimatedMinutes: 45,
    prerequisiteSlugs: ['db-sql-queries-joins'],
  },
  {
    slug: 'db-isolation-levels-mvcc',
    name: 'Transaction Isolation Levels & MVCC',
    description:
      'Learn Read Committed, Repeatable Read, Serializable, dirty reads, phantom reads, and MVCC.',
    domain: 'Databases',
    difficulty: 4,
    estimatedMinutes: 60,
    prerequisiteSlugs: ['db-acid-transactions'],
  },
  {
    slug: 'db-b-tree-indexing',
    name: 'B-Tree & Hash Database Indexing',
    description:
      'Understand B-Tree structure, composite indexes, index cardinality, and EXPLAIN query plans.',
    domain: 'Databases',
    difficulty: 3,
    estimatedMinutes: 50,
    prerequisiteSlugs: ['db-sql-queries-joins'],
  },
  {
    slug: 'db-postgres-jsonb-gin',
    name: 'PostgreSQL JSONB & GIN/GiST Indexing',
    description:
      'Learn unstructured JSONB column querying, containment operators, and GIN/GiST index creation.',
    domain: 'Databases',
    difficulty: 3,
    estimatedMinutes: 45,
    prerequisiteSlugs: ['db-b-tree-indexing'],
  },
  {
    slug: 'db-postgres-vector-embeddings',
    name: 'pgvector Extension & Similarity Search',
    description:
      'Understand L2, Cosine, and Inner Product vector metrics, IVFFlat, and HNSW indexes.',
    domain: 'Databases',
    difficulty: 4,
    estimatedMinutes: 55,
    prerequisiteSlugs: ['db-postgres-jsonb-gin'],
  },
  {
    slug: 'db-redis-data-structures',
    name: 'Redis In-Memory Key-Value & Data Structures',
    description:
      'Learn Strings, Hashes, Lists, Sets, Sorted Sets, pub/sub, TTL eviction policies, and Redis persistence.',
    domain: 'Databases',
    difficulty: 2,
    estimatedMinutes: 40,
    prerequisiteSlugs: ['cs-basics-binary-hex'],
  },

  // ── Architecture & Distributed Systems (71-100) ───────────────────────
  {
    slug: 'arch-restful-api-design',
    name: 'RESTful API Architecture & Resource Design',
    description:
      'Learn URL resource naming, HTTP verb semantics, status code standards, and pagination.',
    domain: 'Architecture',
    difficulty: 2,
    estimatedMinutes: 40,
    prerequisiteSlugs: ['net-http-1-1-methods-headers'],
  },
  {
    slug: 'arch-authentication-jwt-oauth2',
    name: 'JWT Authentication & OAuth2 Authorization Flows',
    description:
      'Understand HMAC/RSA signatures, access/refresh token rotation, PKCE authorization code grant.',
    domain: 'Architecture',
    difficulty: 3,
    estimatedMinutes: 55,
    prerequisiteSlugs: ['arch-restful-api-design', 'net-tls-handshake'],
  },
  {
    slug: 'arch-rate-limiting-algorithms',
    name: 'Rate Limiting Algorithms (Sliding Window & Token Bucket)',
    description:
      'Learn Fixed Window, Leaky Bucket, Token Bucket, and Redis-backed Sliding Window Log algorithms.',
    domain: 'Architecture',
    difficulty: 3,
    estimatedMinutes: 45,
    prerequisiteSlugs: ['db-redis-data-structures', 'arch-restful-api-design'],
  },
  {
    slug: 'arch-message-queues-rabbitmq-kafka',
    name: 'Asynchronous Queuing & Event Streams',
    description:
      'Understand producer/consumer queues, publish/subscribe, dead-letter exchanges, and Kafka topics.',
    domain: 'Architecture',
    difficulty: 3,
    estimatedMinutes: 55,
    prerequisiteSlugs: ['cs-basics-io-models'],
  },
  {
    slug: 'arch-load-balancing-algorithms',
    name: 'Load Balancing & Reverse Proxies (NGINX/Envoy)',
    description:
      'Learn Round Robin, Least Connections, Consistent Hashing, layer 4 vs layer 7 proxying.',
    domain: 'Architecture',
    difficulty: 3,
    estimatedMinutes: 45,
    prerequisiteSlugs: ['net-tcp-ip-handshake', 'net-http-1-1-methods-headers'],
  },
  {
    slug: 'arch-cap-theorem-consistency',
    name: 'CAP Theorem & Eventual Consistency Models',
    description:
      'Understand Consistency vs Availability vs Partition Tolerance, PACELC, and quorum consensus.',
    domain: 'Architecture',
    difficulty: 4,
    estimatedMinutes: 50,
    prerequisiteSlugs: ['db-acid-transactions'],
  },

  // ── DevOps, Security & Cloud (101-125) ────────────────────────────────
  {
    slug: 'devops-docker-containerization',
    name: 'Docker Containerization & Image Layering',
    description:
      'Learn Dockerfile directives, multi-stage builds, layer caching, bridge networks, and container security.',
    domain: 'DevOps',
    difficulty: 2,
    estimatedMinutes: 45,
    prerequisiteSlugs: ['cs-basics-os-processes'],
  },
  {
    slug: 'devops-ci-cd-pipelines',
    name: 'CI/CD Automation Pipelines',
    description:
      'Understand continuous integration workflows, automated testing, linting, and zero-downtime deployment.',
    domain: 'DevOps',
    difficulty: 2,
    estimatedMinutes: 40,
    prerequisiteSlugs: ['devops-docker-containerization'],
  },
  {
    slug: 'devops-kubernetes-orchestration',
    name: 'Kubernetes Container Orchestration',
    description:
      'Learn Pods, Deployments, Services, Ingress controllers, ConfigMaps, Secrets, and HPA autoscaling.',
    domain: 'DevOps',
    difficulty: 4,
    estimatedMinutes: 60,
    prerequisiteSlugs: ['devops-docker-containerization', 'arch-load-balancing-algorithms'],
  },
  {
    slug: 'sec-owasp-top-10',
    name: 'OWASP Top 10 Security Vulnerabilities',
    description:
      'Understand SQL injection, XSS, CSRF, SSRF, broken access control, and secure headers.',
    domain: 'Security',
    difficulty: 3,
    estimatedMinutes: 50,
    prerequisiteSlugs: ['arch-restful-api-design', 'arch-authentication-jwt-oauth2'],
  },
]
