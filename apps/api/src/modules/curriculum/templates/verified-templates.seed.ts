export interface SeedTemplateModule {
  title: string
  description: string
  orderIndex: number
  skillSlugs: string[]
}

export interface SeedCurriculumTemplate {
  slug: string
  version: number
  title: string
  domain: string
  level: string
  status: 'PUBLISHED' | 'DRAFT' | 'REVIEW' | 'ARCHIVED'
  sources: { name: string; url: string }[]
  modules: SeedTemplateModule[]
}

export const VERIFIED_CURRICULUM_TEMPLATES: SeedCurriculumTemplate[] = [
  {
    slug: 'backend-engineer-2026',
    version: 1,
    title: 'Backend Engineer 2026',
    domain: 'Backend Engineering',
    level: 'BEGINNER',
    status: 'PUBLISHED',
    sources: [
      { name: 'roadmap.sh/backend', url: 'https://roadmap.sh/backend' },
      { name: 'MDN Web Docs', url: 'https://developer.mozilla.org' },
      { name: 'PostgreSQL Documentation', url: 'https://www.postgresql.org/docs/' },
      { name: 'Node.js Documentation', url: 'https://nodejs.org/docs/' },
    ],
    modules: [
      {
        title: 'Computer Science & Operating System Fundamentals',
        description: 'Understand binary, encodings, processes, threads, and I/O models.',
        orderIndex: 1,
        skillSlugs: [
          'cs-basics-binary-hex',
          'cs-basics-char-encoding',
          'cs-basics-os-processes',
          'cs-basics-concurrency-primitives',
          'cs-basics-io-models',
        ],
      },
      {
        title: 'Networking & Application Protocols',
        description: 'Master OSI models, TCP handshakes, TLS 1.3, HTTP/1.1, HTTP/2, and HTTP/3.',
        orderIndex: 2,
        skillSlugs: [
          'net-osi-model',
          'net-tcp-ip-handshake',
          'net-udp-protocol',
          'net-dns-resolution',
          'net-tls-handshake',
          'net-http-1-1-methods-headers',
          'net-http-2-multiplexing',
          'net-http-3-quic',
        ],
      },
      {
        title: 'Real-time & Binary RPC Protocols',
        description: 'Explore WebSockets full-duplex communication and gRPC with Protocol Buffers.',
        orderIndex: 3,
        skillSlugs: ['net-websockets-duplex', 'net-grpc-protobuf'],
      },
      {
        title: 'Relational Database Design & SQL Querying',
        description:
          'Design normalized tables, write complex multi-table JOIN queries, and manage transactions.',
        orderIndex: 4,
        skillSlugs: [
          'db-relational-modeling-1nf-3nf',
          'db-sql-queries-joins',
          'db-acid-transactions',
          'db-isolation-levels-mvcc',
        ],
      },
      {
        title: 'Database Indexing & Advanced Storage',
        description:
          'Master B-Trees, PostgreSQL JSONB GIN indexes, pgvector similarity search, and Redis caching.',
        orderIndex: 5,
        skillSlugs: [
          'db-b-tree-indexing',
          'db-postgres-jsonb-gin',
          'db-postgres-vector-embeddings',
          'db-redis-data-structures',
        ],
      },
      {
        title: 'API Architecture & Security',
        description:
          'Design RESTful APIs, implement OAuth2/JWT authentication, rate limiting, and OWASP security.',
        orderIndex: 6,
        skillSlugs: [
          'arch-restful-api-design',
          'arch-authentication-jwt-oauth2',
          'arch-rate-limiting-algorithms',
          'sec-owasp-top-10',
        ],
      },
      {
        title: 'Distributed Systems & Microservices',
        description:
          'Build event-driven architectures with RabbitMQ/Kafka, load balancers, and CAP theorem consistency.',
        orderIndex: 7,
        skillSlugs: [
          'arch-message-queues-rabbitmq-kafka',
          'arch-load-balancing-algorithms',
          'arch-cap-theorem-consistency',
        ],
      },
      {
        title: 'DevOps, Containers & Cloud Deployment',
        description:
          'Containerize with Docker, automate CI/CD pipelines, and deploy to Kubernetes.',
        orderIndex: 8,
        skillSlugs: [
          'devops-docker-containerization',
          'devops-ci-cd-pipelines',
          'devops-kubernetes-orchestration',
        ],
      },
    ],
  },
  {
    slug: 'frontend-engineer-2026',
    version: 1,
    title: 'Frontend Engineer 2026',
    domain: 'Frontend Engineering',
    level: 'BEGINNER',
    status: 'PUBLISHED',
    sources: [
      { name: 'roadmap.sh/frontend', url: 'https://roadmap.sh/frontend' },
      { name: 'MDN Web Docs', url: 'https://developer.mozilla.org' },
      { name: 'React Documentation', url: 'https://react.dev' },
      { name: 'web.dev', url: 'https://web.dev' },
    ],
    modules: [
      {
        title: 'HTML5 Semantic Structure & Accessibility (a11y)',
        description:
          'Master modern semantic HTML tags, ARIA attributes, keyboard navigation, and contrast.',
        orderIndex: 1,
        skillSlugs: ['cs-basics-char-encoding', 'net-http-1-1-methods-headers'],
      },
      {
        title: 'CSS Modern Architecture & Layout Systems',
        description:
          'Learn Flexbox, CSS Grid, container queries, CSS variables, and responsive design.',
        orderIndex: 2,
        skillSlugs: ['cs-basics-binary-hex'],
      },
      {
        title: 'Modern JavaScript (ES2024+) & Async Execution',
        description:
          'Understand Promises, async/await, event loop, DOM manipulation, and ES modules.',
        orderIndex: 3,
        skillSlugs: ['cs-basics-io-models', 'net-http-1-1-methods-headers'],
      },
      {
        title: 'React 19 Core Hooks & State Management',
        description:
          'Master useState, useEffect, useMemo, Context API, and state immutability patterns.',
        orderIndex: 4,
        skillSlugs: ['arch-restful-api-design'],
      },
    ],
  },
  {
    slug: 'python-data-ai-2026',
    version: 1,
    title: 'Python for Data & AI 2026',
    domain: 'Data Science & AI',
    level: 'BEGINNER',
    status: 'PUBLISHED',
    sources: [
      { name: 'Python Official Documentation', url: 'https://docs.python.org/3/' },
      { name: 'NumPy Documentation', url: 'https://numpy.org/doc/' },
      { name: 'Pandas Documentation', url: 'https://pandas.pydata.org' },
      { name: 'fast.ai Course', url: 'https://www.fast.ai' },
    ],
    modules: [
      {
        title: 'Python Language Fundamentals & Control Flow',
        description:
          'Master Python syntax, data types, functions, list comprehensions, and generators.',
        orderIndex: 1,
        skillSlugs: ['cs-basics-binary-hex'],
      },
      {
        title: 'Data Analysis with NumPy & Pandas',
        description:
          'Vectorized arrays, DataFrames, data cleaning, aggregation, and time-series analysis.',
        orderIndex: 2,
        skillSlugs: ['db-relational-modeling-1nf-3nf'],
      },
      {
        title: 'Machine Learning Foundations & Vector Embeddings',
        description:
          'Supervised/unsupervised learning, scikit-learn models, matrix operations, and vector embeddings.',
        orderIndex: 3,
        skillSlugs: ['db-postgres-vector-embeddings'],
      },
    ],
  },
]
