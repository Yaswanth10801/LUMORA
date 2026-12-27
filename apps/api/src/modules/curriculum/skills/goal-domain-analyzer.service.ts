import { Injectable } from '@nestjs/common'

import type { GeneratedRelationshipItem, GeneratedSkillItem } from './ai-skill-generator.service'

export type DomainCategory =
  | 'PROGRAMMING'
  | 'DATA_SQL'
  | 'ALGORITHMS_CS'
  | 'AI_MACHINE_LEARNING'
  | 'HEALTH_MEDICAL'
  | 'CREATIVE_ARTS'
  | 'BUSINESS_MARKETING'
  | 'CYBERSECURITY'
  | 'GENERAL_DOMAIN'

export interface DomainAnalysis {
  domain: string
  category: DomainCategory
  subject: string
  phases: [string, string, string, string]
  activityTone: 'CODING' | 'DATA' | 'CLINICAL' | 'CREATIVE' | 'BUSINESS' | 'SECURITY' | 'CONCEPTUAL'
}

@Injectable()
export class GoalDomainAnalyzerService {
  /**
   * Analyzes an arbitrary goal string and maps it to domain context,
   * category, pedagogical phases, and learning activity profiles.
   */
  analyzeGoal(goal: string, explicitDomain?: string): DomainAnalysis {
    const lower = goal.toLowerCase()

    // 1. Health, Medicine, Anatomy, Biology
    if (
      lower.includes('anatom') ||
      lower.includes('physiol') ||
      lower.includes('medic') ||
      lower.includes('nurs') ||
      lower.includes('biolog') ||
      lower.includes('pathol') ||
      lower.includes('pharm') ||
      lower.includes('human body') ||
      lower.includes('organ')
    ) {
      return {
        domain: explicitDomain ?? 'Medicine & Human Biology',
        category: 'HEALTH_MEDICAL',
        subject: goal,
        phases: [
          'Phase 1: Anatomical Foundations & Structural Organization',
          'Phase 2: Core Organ Systems, Tissues & Homeostasis',
          'Phase 3: Systemic Physiology, Regulation & Interconnections',
          'Phase 4: Clinical Correlates, Pathology & Diagnostic Case Studies',
        ],
        activityTone: 'CLINICAL',
      }
    }

    // 2. Creative Arts, Photography, Visual Design, Music, 3D
    if (
      lower.includes('photograph') ||
      lower.includes('camera') ||
      lower.includes('lightroom') ||
      lower.includes('blender') ||
      lower.includes('3d model') ||
      lower.includes('videograph') ||
      lower.includes('graphic design') ||
      lower.includes('cinematograph') ||
      lower.includes('music product') ||
      lower.includes('draw')
    ) {
      return {
        domain: explicitDomain ?? 'Creative Arts & Media',
        category: 'CREATIVE_ARTS',
        subject: goal,
        phases: [
          'Phase 1: Visual Mechanics, Gear & Foundational Controls',
          'Phase 2: Composition, Lighting Dynamics & Practical Capture',
          'Phase 3: Advanced Aesthetics, Creative Styles & Post-Production',
          'Phase 4: Professional Portfolio, Critique & Capstone Showcase',
        ],
        activityTone: 'CREATIVE',
      }
    }

    // 3. Digital Marketing, SEO, Business, Finance, Accounting
    if (
      lower.includes('marketing') ||
      lower.includes('seo') ||
      lower.includes('advertising') ||
      lower.includes('growth hack') ||
      lower.includes('content strateg') ||
      lower.includes('social media') ||
      lower.includes('financial account') ||
      lower.includes('ecommerce') ||
      lower.includes('business strategy') ||
      lower.includes('copywriting')
    ) {
      return {
        domain: explicitDomain ?? 'Business, Marketing & Growth',
        category: 'BUSINESS_MARKETING',
        subject: goal,
        phases: [
          'Phase 1: Market Fundamentals, Audience Research & Value Propositions',
          'Phase 2: Inbound Growth, Search Optimization & Content Channels',
          'Phase 3: Paid Acquisition, Funnel Mechanics & Conversion Analytics',
          'Phase 4: Multi-Channel Strategy, Execution & Campaign Synthesis',
        ],
        activityTone: 'BUSINESS',
      }
    }

    // 4. SQL, Databases, Data Analytics, BI, Data Warehousing
    if (
      lower.includes('sql') ||
      lower.includes('postgres') ||
      lower.includes('mysql') ||
      lower.includes('database') ||
      lower.includes('data analyst') ||
      lower.includes('database analyst') ||
      lower.includes('dbms') ||
      lower.includes('relational') ||
      lower.includes('data analysis') ||
      lower.includes('data analytics') ||
      lower.includes('business intelligence') ||
      lower.includes('data warehouse') ||
      lower.includes('snowflake') ||
      lower.includes('bigquery')
    ) {
      return {
        domain: explicitDomain ?? 'Database Systems & Data Analysis',
        category: 'DATA_SQL',
        subject: goal,
        phases: [
          'Phase 1: Relational Foundations & Fundamental SELECT Queries',
          'Phase 2: Data Filtering, Aggregation & Multi-Table Joins',
          'Phase 3: Subqueries, Common Table Expressions & Window Functions',
          'Phase 4: Advanced Analytical Queries, Optimization & Practical Datasets',
        ],
        activityTone: 'DATA',
      }
    }

    // 5. Data Structures & Algorithms, Competitive Programming, Computer Science Theory
    if (
      lower.includes('dsa') ||
      lower.includes('data structures') ||
      lower.includes('algorithm') ||
      lower.includes('leetcode') ||
      lower.includes('competitive programming') ||
      lower.includes('computer science') ||
      lower.includes('discrete math') ||
      lower.includes('operating systems')
    ) {
      return {
        domain: explicitDomain ?? 'Computer Science & Algorithmic Problem Solving',
        category: 'ALGORITHMS_CS',
        subject: goal,
        phases: [
          'Phase 1: Asymptotic Complexity & Linear Data Structures',
          'Phase 2: Hierarchical Trees, Heaps & Search Algorithms',
          'Phase 3: Dynamic Programming, Greedy Methods & Divide-and-Conquer',
          'Phase 4: Complex Graph Algorithms, Advanced Traversal & Problem Synthesis',
        ],
        activityTone: 'CODING',
      }
    }

    // 6. Neural Networks, Deep Learning, AI
    if (
      lower.includes('neural') ||
      lower.includes('deep learning') ||
      lower.includes('pytorch') ||
      lower.includes('tensorflow') ||
      lower.includes('transformer') ||
      lower.includes('machine learning') ||
      lower.includes('artificial intelligence')
    ) {
      return {
        domain: explicitDomain ?? 'Artificial Intelligence & Deep Learning',
        category: 'AI_MACHINE_LEARNING',
        subject: goal,
        phases: [
          'Phase 1: Mathematical Foundations & Artificial Neurons',
          'Phase 2: Multi-Layer Perceptrons & Forward/Backward Propagation',
          'Phase 3: Optimization, Regularization & Hyperparameter Tuning',
          'Phase 4: Modern Deep Architectures, Vision/NLP & Production Synthesis',
        ],
        activityTone: 'CODING',
      }
    }

    // 7. Mobile Software Development (Android, iOS, Flutter, React Native)
    if (
      lower.includes('android') ||
      lower.includes('ios') ||
      lower.includes('flutter') ||
      lower.includes('react native') ||
      lower.includes('mobile dev') ||
      lower.includes('mobile app')
    ) {
      const isAndroid = lower.includes('android')
      return {
        domain:
          explicitDomain ??
          (isAndroid ? 'Android & Mobile Software Development' : 'Mobile Software Development'),
        category: 'PROGRAMMING',
        subject: goal,
        phases: [
          'Phase 1: Kotlin Syntax, Object-Oriented Principles & Modern UI Frameworks',
          'Phase 2: Android Component Lifecycle, ViewModels & State Management',
          'Phase 3: Asynchronous Coroutines, REST APIs & Local Database Storage',
          'Phase 4: Testing, Performance Profiling & Google Play Production Deployment',
        ],
        activityTone: 'CODING',
      }
    }

    // 8. RAG (Retrieval-Augmented Generation), Generative AI & LLM Systems
    if (
      lower.includes('rag') ||
      lower.includes('retrieval augmented') ||
      lower.includes('vector db') ||
      lower.includes('vector database') ||
      lower.includes('langchain') ||
      lower.includes('llamaindex') ||
      lower.includes('llm') ||
      lower.includes('generative ai') ||
      lower.includes('agentic') ||
      lower.includes('ai engineer') ||
      lower.includes('embedding')
    ) {
      return {
        domain: explicitDomain ?? 'RAG & Generative AI Systems Engineering',
        category: 'PROGRAMMING',
        subject: goal,
        phases: [
          'Phase 1: Python AI Ecosystem, LLM APIs & Vector Embedding Mathematical Foundations',
          'Phase 2: Vector Databases, Document Parsing & Hybrid Retrieval Architectures',
          'Phase 3: Re-Ranking, Orchestration Frameworks (LangChain/LlamaIndex) & Agentic RAG',
          'Phase 4: Evaluation Metrics (Ragas), Hallucination Audits & Production Deployment',
        ],
        activityTone: 'CODING',
      }
    }

    // 9. Programming Languages (Java, C++, Rust, Go, Python, JavaScript, TypeScript, C#, Swift)
    if (
      lower.includes('java') ||
      lower.includes('python') ||
      lower.includes('c++') ||
      lower.includes('rust') ||
      lower.includes('golang') ||
      lower.includes('go lang') ||
      lower.includes('typescript') ||
      lower.includes('c#') ||
      lower.includes('swift') ||
      lower.includes('kotlin') ||
      lower.includes('ruby') ||
      lower.includes('developer') ||
      lower.includes('programming') ||
      lower.includes('coding') ||
      lower.includes('software engineer') ||
      lower.includes('web development')
    ) {
      return {
        domain: explicitDomain ?? 'Software Engineering & Programming',
        category: 'PROGRAMMING',
        subject: goal,
        phases: [
          'Phase 1: Language Fundamentals, Syntax & Control Flow',
          'Phase 2: Object-Oriented Principles, Modularity & Data Structures',
          'Phase 3: Advanced Language Idioms, Error Handling & Concurrency',
          'Phase 4: Testing, Performance & Production Software Project',
        ],
        activityTone: 'CODING',
      }
    }

    // 9. Cybersecurity, Ethical Hacking, Penetration Testing & Network Security
    if (
      lower.includes('hack') ||
      lower.includes('cyber') ||
      lower.includes('security') ||
      lower.includes('pentest') ||
      lower.includes('penetration test') ||
      lower.includes('infosec') ||
      lower.includes('soc analyst') ||
      lower.includes('malware') ||
      lower.includes('wireshark') ||
      lower.includes('metasploit') ||
      lower.includes('kali')
    ) {
      return {
        domain: explicitDomain ?? 'Cybersecurity & Ethical Hacking',
        category: 'CYBERSECURITY',
        subject: goal,
        phases: [
          'Phase 1: Security Foundations, Linux & Network Protocol Mechanics',
          'Phase 2: Network Reconnaissance, Vulnerability Assessment & Scanning',
          'Phase 3: Exploitation Techniques, Web App Pentesting & Privilege Escalation',
          'Phase 4: Active Directory Attacks, System Hardening & Capstone Report',
        ],
        activityTone: 'SECURITY',
      }
    }

    // 10. General / Novel / Unseen Domains (e.g. Public Speaking, Woodworking, Organic Chemistry, Philosophy)
    const cleanGoal = goal
      .replace(
        /^(learn|master|study|understand|become a pro at|how to become an|how to become a|become an|become a)\s+/i,
        '',
      )
      .trim()
    return {
      domain: explicitDomain ?? `${cleanGoal} Mastery`,
      category: 'GENERAL_DOMAIN',
      subject: goal,
      phases: [
        `Phase 1: ${cleanGoal} Foundations, Core Principles & Primary Concepts`,
        `Phase 2: Methodical Techniques, Essential Tools & Practical Execution`,
        `Phase 3: Advanced Competencies, Deep Analysis & Refinement`,
        `Phase 4: Integrated Mastery, Capstone Project & Portfolio Review`,
      ],
      activityTone: 'CONCEPTUAL',
    }
  }

  /**
   * Synthesizes a high-fidelity, domain-specific DAG of skills and relationships
   * tailored to the exact domain category, ensuring no software engineering jargon
   * leaks into non-software topics.
   */
  synthesizeDomainGraph(
    goal: string,
    domainInfo: DomainAnalysis,
    userLevel = 'INTERMEDIATE',
    hoursPerWeek = 10,
  ): { summary: string; skills: GeneratedSkillItem[]; relationships: GeneratedRelationshipItem[] } {
    const slugPrefix =
      goal
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '')
        .slice(0, 15) || 'skill'

    const levelDiff = userLevel === 'BEGINNER' ? 1 : userLevel === 'ADVANCED' ? 3 : 2
    const estMinutes = Math.max(40, Math.min(85, Math.round((hoursPerWeek / 5) * 35)))

    // Route to specialized knowledge builders based on identified domain category
    switch (domainInfo.category) {
      case 'HEALTH_MEDICAL':
        return this.buildAnatomyGraph(goal, domainInfo, slugPrefix, levelDiff, estMinutes)
      case 'CREATIVE_ARTS':
        return this.buildPhotographyGraph(goal, domainInfo, slugPrefix, levelDiff, estMinutes)
      case 'BUSINESS_MARKETING':
        return this.buildMarketingGraph(goal, domainInfo, slugPrefix, levelDiff, estMinutes)
      case 'DATA_SQL':
        return this.buildSqlGraph(goal, domainInfo, slugPrefix, levelDiff, estMinutes)
      case 'ALGORITHMS_CS':
        return this.buildDsaGraph(goal, domainInfo, slugPrefix, levelDiff, estMinutes)
      case 'AI_MACHINE_LEARNING':
        return this.buildAiGraph(goal, domainInfo, slugPrefix, levelDiff, estMinutes)
      case 'PROGRAMMING':
        return this.buildProgrammingGraph(goal, domainInfo, slugPrefix, levelDiff, estMinutes)
      case 'CYBERSECURITY':
        return this.buildCybersecurityGraph(goal, domainInfo, slugPrefix, levelDiff, estMinutes)
      case 'GENERAL_DOMAIN':
      default:
        return this.buildDynamicGeneralGraph(goal, domainInfo, slugPrefix, levelDiff, estMinutes)
    }
  }

  private buildSqlGraph(
    goal: string,
    info: DomainAnalysis,
    slugPrefix: string,
    diff: number,
    estMinutes: number,
  ) {
    const items = [
      {
        id: 'relational-models',
        name: 'Relational Database Concepts & Schema Design',
        diff,
        desc: 'Tables, primary keys, foreign keys, row normalization, and data integrity.',
        sub: ['Relational Concepts', 'Schema Design'],
      },
      {
        id: 'select-filtering',
        name: 'Basic Querying, SELECT & WHERE Filtering',
        diff,
        desc: 'SELECT statements, DISTINCT, column aliasing, and boolean WHERE conditions.',
        sub: ['SELECT Projections', 'WHERE Filtering', 'Logical Operators'],
      },
      {
        id: 'sorting-limiting',
        name: 'Sorting, Ordering & Result Limiting',
        diff: diff + 1,
        desc: 'ORDER BY ascending/descending, LIMIT, OFFSET, and handling NULL values in sorting.',
        sub: ['ORDER BY Mechanics', 'Pagination with LIMIT & OFFSET'],
      },
      {
        id: 'aggregations-grouping',
        name: 'Aggregate Functions & GROUP BY Queries',
        diff: diff + 1,
        desc: 'COUNT, SUM, AVG, MIN, MAX, grouping data, and filtering groups with HAVING.',
        sub: ['Standard Aggregations', 'GROUP BY Semantics', 'HAVING vs WHERE'],
      },
      {
        id: 'table-joins',
        name: 'Relational Table Joins (INNER, LEFT, RIGHT, FULL)',
        diff: diff + 1,
        desc: 'Relational joins, join conditions, Cartesian products, and multi-table queries.',
        sub: ['INNER JOIN Mechanics', 'LEFT & RIGHT OUTER Joins', 'Multi-table Joins'],
      },
      {
        id: 'subqueries-nested',
        name: 'Subqueries & Nested Query Logic',
        diff: diff + 2,
        desc: 'Scalar subqueries, IN, EXISTS, correlated subqueries, and execution mechanics.',
        sub: ['Scalar & List Subqueries', 'Correlated Subqueries', 'EXISTS Operator'],
      },
      {
        id: 'ctes-windowing',
        name: 'Common Table Expressions (CTEs) & Modular SQL',
        diff: diff + 2,
        desc: 'WITH clauses, recursive CTEs, query readability, and complex data pipeline decomposition.',
        sub: ['WITH Clause Syntax', 'Recursive CTE Pipelines'],
      },
      {
        id: 'window-functions',
        name: 'Analytical Window Functions & Partitioning',
        diff: diff + 2,
        desc: 'ROW_NUMBER, RANK, DENSE_RANK, OVER (PARTITION BY ... ORDER BY), LEAD, and LAG.',
        sub: ['Ranking Functions', 'Partitioning & Frames', 'Offset Functions (LEAD/LAG)'],
      },
      {
        id: 'data-cleaning-dates',
        name: 'String Manipulation, Date Functions & CASE Logic',
        diff: diff + 2,
        desc: 'String formatting, date arithmetic, intervals, and conditional CASE WHEN expressions.',
        sub: ['CASE WHEN Expressions', 'Date/Time Arithmetic', 'Text Cleansing Functions'],
      },
      {
        id: 'indexing-performance',
        name: 'Query Optimization & Indexing Strategies',
        diff: diff + 3,
        desc: 'EXPLAIN plans, B-Tree indexes, full table scans vs index seeks, and query tuning.',
        sub: ['EXPLAIN Plan Analysis', 'Indexing Strategies', 'SARGable Queries'],
      },
      {
        id: 'analytical-capstone',
        name: 'Comprehensive SQL Analytical Case Project',
        diff: diff + 3,
        desc: 'End-to-end analytical reporting on real-world datasets, synthesizing CTEs and windowing.',
        sub: ['Dataset Ingestion & Exploration', 'Business Metrics Reporting'],
      },
    ]

    return this.assembleGraph(goal, info, slugPrefix, items, estMinutes)
  }

  private buildProgrammingGraph(
    goal: string,
    info: DomainAnalysis,
    slugPrefix: string,
    diff: number,
    estMinutes: number,
  ) {
    if (goal.toLowerCase().includes('android')) {
      const androidItems = [
        {
          id: 'kotlin-fundamentals',
          name: 'Kotlin Syntax, Null Safety & Idiomatic Fundamentals',
          diff,
          desc: 'Variables, null safety, lambdas, data classes, extension functions, and collections in Kotlin.',
          sub: [
            'Kotlin Syntax & Null Safety',
            'Data Classes & Extension Functions',
            'Lambdas & Scope Functions',
          ],
        },
        {
          id: 'android-studio-compose',
          name: 'Android Studio, Gradle & Jetpack Compose UI',
          diff,
          desc: 'Project configuration, Gradle build scripts, declarative UI components, modifiers, and layouts with Compose.',
          sub: [
            'Android Studio & Gradle Build',
            'Composable Functions & Modifiers',
            'Material Design 3 Layouts',
          ],
        },
        {
          id: 'lifecycle-viewmodels',
          name: 'Activity Lifecycle, State Management & ViewModels',
          diff: diff + 1,
          desc: 'Lifecycle awareness, ViewModel architecture, StateFlow, LiveData, and surviving configuration changes.',
          sub: [
            'Activity & Component Lifecycle',
            'ViewModel State Holders',
            'StateFlow & MutableState',
          ],
        },
        {
          id: 'navigation-backstack',
          name: 'Jetpack Navigation & Screen Architecture',
          diff: diff + 1,
          desc: 'Navigation graph, type-safe arguments, backstack management, and multi-screen flow.',
          sub: ['Navigation Graph Setup', 'Type-Safe Route Arguments', 'Backstack Management'],
        },
        {
          id: 'local-persistence-room',
          name: 'Local Data Persistence with Room & DataStore',
          diff: diff + 1,
          desc: 'SQLite abstraction with Room, Entities, DAOs, asynchronous flow queries, and Proto DataStore.',
          sub: [
            'Room Entities & DAOs',
            'Database Migrations & Flow Queries',
            'Preferences & Proto DataStore',
          ],
        },
        {
          id: 'networking-retrofit',
          name: 'REST API Integration, Retrofit & Serialization',
          diff: diff + 2,
          desc: 'HTTP requests, Retrofit interfaces, OkHttp interceptors, and Kotlinx Serialization for REST endpoints.',
          sub: [
            'Retrofit Service Interfaces',
            'OkHttp Client & Interceptors',
            'JSON Serialization & Deserialization',
          ],
        },
        {
          id: 'coroutines-concurrency',
          name: 'Kotlin Coroutines, Dispatchers & Reactive Flows',
          diff: diff + 2,
          desc: 'Coroutine scopes, Dispatchers.IO, structured concurrency, StateFlow vs SharedFlow, and error propagation.',
          sub: [
            'Structured Concurrency & Scopes',
            'Dispatchers & Context Switching',
            'Reactive StateFlow Pipelines',
          ],
        },
        {
          id: 'dependency-injection-hilt',
          name: 'Dependency Injection with Dagger Hilt',
          diff: diff + 2,
          desc: 'Inversion of control, @HiltAndroidApp, @AndroidEntryPoint, modules, and injecting ViewModels.',
          sub: ['Hilt Architecture & Scopes', 'Module Providers & Bindings', 'ViewModel Injection'],
        },
        {
          id: 'background-workmanager',
          name: 'Background Processing with WorkManager',
          diff: diff + 2,
          desc: 'Worker classes, constraints, periodic tasks, system notifications, and battery optimization.',
          sub: [
            'OneTime & Periodic WorkRequests',
            'Execution Constraints & Backoff',
            'System Notifications & Channels',
          ],
        },
        {
          id: 'testing-quality',
          name: 'Unit Testing, MockK & Compose UI Testing',
          diff: diff + 3,
          desc: 'Unit testing ViewModels with MockK, coroutines test dispatchers, Compose UI tests, and clean architecture.',
          sub: [
            'ViewModel Unit Tests with MockK',
            'Coroutines Test Dispatcher',
            'Compose UI Testing & Assertions',
          ],
        },
        {
          id: 'playstore-production-capstone',
          name: 'Production Android App Architecture & Play Store Deployment',
          diff: diff + 3,
          desc: 'End-to-end architecture (Clean/MVI), ProGuard/R8 obfuscation, App Bundles (AAB), and Google Play release.',
          sub: [
            'Production Architecture Synthesis',
            'R8/ProGuard Optimization',
            'App Bundle Generation & Publishing',
          ],
        },
      ]
      return this.assembleGraph(goal, info, slugPrefix, androidItems, estMinutes)
    }

    const lower = goal.toLowerCase()
    if (
      lower.includes('rag') ||
      lower.includes('retrieval augmented') ||
      lower.includes('vector db') ||
      lower.includes('vector database') ||
      lower.includes('langchain') ||
      lower.includes('llamaindex') ||
      lower.includes('llm') ||
      lower.includes('generative ai') ||
      lower.includes('agentic') ||
      lower.includes('ai engineer')
    ) {
      const ragItems = [
        {
          id: 'python-ai-ecosystem',
          name: 'Python for AI Engineering, Typing & Async Pipelines',
          diff,
          desc: 'Pydantic v2 data models, AsyncIO event loop concurrency, and HTTPX streaming.',
          sub: [
            'Pydantic v2 Models',
            'AsyncIO Concurrency',
            'HTTPX Streaming & Client Architecture',
          ],
        },
        {
          id: 'llm-apis-prompting',
          name: 'LLM Foundations, Prompt Engineering & Structured Outputs',
          diff,
          desc: 'API SDKs, temperature dynamics, system prompts, few-shot prompting, JSON Mode, and function calling.',
          sub: [
            'LLM APIs & Model Parameters',
            'System Prompts & In-Context Learning',
            'Tool & Function Calling Semantics',
          ],
        },
        {
          id: 'vector-embeddings-math',
          name: 'Vector Embeddings & High-Dimensional Similarity Math',
          diff,
          desc: 'Dense vector representations, embedding models, cosine similarity, Euclidean distance, and tokenization.',
          sub: [
            'Dense Embeddings & Tokenization',
            'Cosine Similarity vs Dot Product Math',
            'Embedding Model Tradeoffs',
          ],
        },
        {
          id: 'vector-dbs-indexing',
          name: 'Vector Databases, Indexing Algorithms & pgvector',
          diff: diff + 1,
          desc: 'Vector databases (pgvector, Qdrant, Pinecone), HNSW graph indexing, IVFFlat, and metadata filtering.',
          sub: [
            'Vector DB Architecture (pgvector, Qdrant)',
            'HNSW Graph Indexing Algorithms',
            'Metadata Filtering & Scoping',
          ],
        },
        {
          id: 'document-parsing-chunking',
          name: 'Document Ingestion, Parsing & Semantic Chunking',
          diff: diff + 1,
          desc: 'Parsing PDFs/HTML, chunking strategies (fixed, recursive, semantic, sentence-window), and chunk overlap.',
          sub: [
            'Document Ingestion (PyPDF, LlamaParse)',
            'Recursive Character vs Semantic Chunking',
            'Chunk Overlap & Token Boundaries',
          ],
        },
        {
          id: 'advanced-retrieval-query',
          name: 'Advanced Retrieval, Multi-Query & HyDE Strategies',
          diff: diff + 2,
          desc: 'Query expansion, HyDE (Hypothetical Document Embeddings), sub-query decomposition, and step-back prompting.',
          sub: [
            'HyDE Query Transformations',
            'Multi-Query Expansion & Decomposition',
            'Query Routing & Classification',
          ],
        },
        {
          id: 'reranking-hybrid-search',
          name: 'Re-Ranking Models & Hybrid Search (Dense + BM25)',
          diff: diff + 2,
          desc: 'Hybrid search combining BM25 keyword matching with dense vectors, Reciprocal Rank Fusion, and Cross-Encoders.',
          sub: [
            'Hybrid Search (BM25 + Dense Vectors)',
            'Reciprocal Rank Fusion (RRF)',
            'Cross-Encoder Re-Ranking',
          ],
        },
        {
          id: 'rag-frameworks-orchestration',
          name: 'RAG Orchestration Frameworks (LangChain & LlamaIndex)',
          diff: diff + 2,
          desc: 'Building scalable retrieval pipelines with LangChain LCEL and LlamaIndex Query Engines.',
          sub: [
            'LangChain Expression Language (LCEL)',
            'LlamaIndex Query Engines & Retrievers',
            'Context Window Assembly',
          ],
        },
        {
          id: 'agentic-rag-tools',
          name: 'Agentic RAG, Tool Calling & Self-Corrective Retrieval',
          diff: diff + 2,
          desc: 'ReAct agent loops, multi-document routing, SQL/API tool execution, Corrective RAG (CRAG), and self-reflection.',
          sub: [
            'ReAct Agent Loops & Tool Execution',
            'Corrective RAG (CRAG) Relevance Gating',
            'Self-RAG Iterative Refinement',
          ],
        },
        {
          id: 'rag-eval-observability',
          name: 'RAG Evaluation, Hallucination Auditing & Tracing',
          diff: diff + 3,
          desc: 'Quantitative evaluation with Ragas (Faithfulness, Answer Relevance, Context Recall), TruLens, and LangSmith.',
          sub: [
            'Ragas Metrics & Evaluation Suites',
            'Hallucination Auditing & Groundedness',
            'Observability & Tracing with LangSmith',
          ],
        },
        {
          id: 'production-rag-deployment',
          name: 'Production RAG Deployment, Semantic Caching & Streaming',
          diff: diff + 3,
          desc: 'FastAPI microservices, SSE streaming, Redis semantic caching, Docker containerization, and production deployment.',
          sub: [
            'FastAPI SSE Streaming Architecture',
            'Redis Semantic Vector Caching',
            'Dockerization, Cloud CI/CD & Guardrails',
          ],
        },
      ]
      return this.assembleGraph(goal, info, slugPrefix, ragItems, estMinutes)
    }

    const isJava = goal.toLowerCase().includes('java') && !goal.toLowerCase().includes('javascript')
    const lang = isJava ? 'Java' : goal.replace(/^(learn|master)\s+/i, '')

    const items = [
      {
        id: 'syntax-primitives',
        name: `${lang} Syntax, Data Types & Variables`,
        diff,
        desc: `Core syntax, variable declaration, primitive types, operators, and console I/O in ${lang}.`,
        sub: ['Primitive Data Types', 'Variables & Scope', 'Type Casting & Operators'],
      },
      {
        id: 'control-flow',
        name: `${lang} Control Flow & Iteration Structures`,
        diff,
        desc: `Conditional branching (if/else, switch) and loop mechanics (for, while, do-while).`,
        sub: ['Conditional Branching', 'Loop Constructs', 'Break & Continue Mechanics'],
      },
      {
        id: 'methods-functions',
        name: `${lang} Methods, Parameters & Scope`,
        diff: diff + 1,
        desc: `Method declaration, argument passing, return types, method overloading, and recursion.`,
        sub: ['Method Signatures', 'Pass-by-Value Semantics', 'Overloading Primitives'],
      },
      {
        id: 'oop-fundamentals',
        name: `Object-Oriented Programming: Classes & Objects in ${lang}`,
        diff: diff + 1,
        desc: `Class structures, instantiation, constructors, encapsulation, getters/setters, and this reference.`,
        sub: [
          'Class Design & Instantiation',
          'Encapsulation & Access Modifiers',
          'Constructors & Lifecycle',
        ],
      },
      {
        id: 'oop-inheritance-polymorphism',
        name: `Inheritance, Interfaces & Polymorphism in ${lang}`,
        diff: diff + 1,
        desc: `Superclasses, method overriding, abstract classes, interface contracts, and dynamic dispatch.`,
        sub: ['Inheritance Hierarchies', 'Interface Contracts', 'Polymorphic Dispatch'],
      },
      {
        id: 'collections-data-structures',
        name: `${lang} Collections Framework & Generics`,
        diff: diff + 2,
        desc: `Lists, Sets, Maps, type parameterization with generics, and iterator traversal patterns.`,
        sub: ['Lists, Sets & Maps', 'Generic Type Parameters', 'Iterable Traversal & Comparators'],
      },
      {
        id: 'exception-handling',
        name: `Exception Handling & Fault Resilience in ${lang}`,
        diff: diff + 2,
        desc: `Checked vs unchecked exceptions, try-catch-finally blocks, custom exceptions, and resource cleanup.`,
        sub: ['Try-Catch-Finally Semantics', 'Checked vs Runtime Exceptions', 'Try-with-Resources'],
      },
      {
        id: 'streams-modern-idioms',
        name: `${lang} Functional Programming & Streams API`,
        diff: diff + 2,
        desc: `Lambda expressions, functional interfaces, stream filter/map/reduce operations, and immutability.`,
        sub: [
          'Lambda Expressions',
          'Stream Pipelines (Map/Filter/Reduce)',
          'Collectors & Aggregations',
        ],
      },
      {
        id: 'concurrency-threads',
        name: `Multithreading & Concurrency in ${lang}`,
        diff: diff + 3,
        desc: `Thread lifecycle, synchronization, volatile variables, executors, and concurrency utilities.`,
        sub: ['Thread Lifecycle & Runnables', 'Synchronization & Locks', 'Executor Framework'],
      },
      {
        id: 'testing-build-tools',
        name: `Unit Testing, Build Tools & Best Practices`,
        diff: diff + 2,
        desc: `Unit testing with industry frameworks (e.g. JUnit), build systems, and idiomatic clean code.`,
        sub: ['Unit Test Structure', 'Test Assertions & Fixtures', 'Build & Dependency Management'],
      },
      {
        id: 'production-capstone',
        name: `Production-Ready ${lang} Capstone Application`,
        diff: diff + 3,
        desc: `Full-scale practical application synthesizing OOP design, collections, I/O, error handling, and testing.`,
        sub: ['Architecture & Domain Design', 'End-to-End Implementation & Verification'],
      },
    ]

    return this.assembleGraph(goal, info, slugPrefix, items, estMinutes)
  }

  private buildDsaGraph(
    goal: string,
    info: DomainAnalysis,
    slugPrefix: string,
    diff: number,
    estMinutes: number,
  ) {
    const items = [
      {
        id: 'complexity-analysis',
        name: 'Asymptotic Analysis & Big-O Notation',
        diff,
        desc: 'Time complexity, space complexity, Big-O, Big-Omega, Big-Theta, and recurrences.',
        sub: ['Big-O Notation', 'Time vs Space Tradeoffs', 'Analyzing Code Loops'],
      },
      {
        id: 'arrays-strings',
        name: 'Arrays, Strings & Two-Pointer Techniques',
        diff,
        desc: 'Memory representation, dynamic arrays, two-pointer strategies, and sliding window paradigms.',
        sub: ['Dynamic Array Internals', 'Two-Pointer Technique', 'Sliding Window Mechanics'],
      },
      {
        id: 'linked-lists',
        name: 'Singly & Doubly Linked Lists',
        diff: diff + 1,
        desc: 'Node pointers, insertion, deletion, cycle detection (Floyd algorithm), and reversal.',
        sub: [
          'Singly Linked List Mutations',
          'Fast & Slow Pointer Cycle Detection',
          'In-Place List Reversal',
        ],
      },
      {
        id: 'stacks-queues',
        name: 'Stacks, Queues & Monotonic Structures',
        diff: diff + 1,
        desc: 'LIFO and FIFO mechanics, queue implementations, monotonic stacks, and parentheses matching.',
        sub: [
          'Stack & Queue Implementations',
          'Monotonic Stack Patterns',
          'Deque & Circular Queues',
        ],
      },
      {
        id: 'hash-tables',
        name: 'Hash Maps, Hash Sets & Collision Resolution',
        diff: diff + 1,
        desc: 'Hashing functions, separate chaining, open addressing, amortized O(1) operations.',
        sub: [
          'Hash Table Internals',
          'Collision Resolution Strategies',
          'Frequency Counting Patterns',
        ],
      },
      {
        id: 'recursion-backtracking',
        name: 'Recursion Mechanics & Backtracking Algorithms',
        diff: diff + 2,
        desc: 'Call stack frames, base cases, permutations, subsets, and N-Queens constraint solving.',
        sub: [
          'Recursive Call Stacks',
          'Decision Trees & Pruning',
          'Subsets & Permutations Generation',
        ],
      },
      {
        id: 'trees-bst',
        name: 'Binary Trees & Binary Search Trees (BST)',
        diff: diff + 2,
        desc: 'Tree traversals (In-order, Pre-order, Post-order, Level-order), BST invariants, and balance.',
        sub: [
          'Tree Traversal Algorithms (DFS/BFS)',
          'BST Search & Insertion',
          'Lowest Common Ancestor',
        ],
      },
      {
        id: 'heaps-priority-queues',
        name: 'Binary Heaps & Priority Queues',
        diff: diff + 2,
        desc: 'Min-heaps, max-heaps, heapify in O(n), priority queues, and Top-K element algorithms.',
        sub: [
          'Heap Data Structure & Heapify',
          'Priority Queue Operations',
          'Top-K Elements Pattern',
        ],
      },
      {
        id: 'graph-traversals',
        name: 'Graph Representations & Traversals (BFS, DFS)',
        diff: diff + 2,
        desc: 'Adjacency lists/matrices, Breadth-First Search, Depth-First Search, and topological sorting.',
        sub: ['Graph Representations', 'BFS Shortest Path', 'DFS & Topological Sorting'],
      },
      {
        id: 'dynamic-programming',
        name: 'Dynamic Programming & Memoization',
        diff: diff + 3,
        desc: 'Optimal substructure, overlapping subproblems, top-down memoization, and bottom-up tabulation.',
        sub: [
          'Memoization vs Tabulation',
          '1D DP (Fibonacci, House Robber)',
          '2D DP (Knapsack, Grid Paths)',
        ],
      },
      {
        id: 'advanced-problem-solving',
        name: 'Advanced Problem Solving & Competitive Coding Capstone',
        diff: diff + 3,
        desc: 'Comprehensive algorithmic synthesis applying multi-paradigm solutions to difficult challenges.',
        sub: ['Pattern Recognition & Approach Selection', 'Optimization & Edge-Case Verification'],
      },
    ]

    return this.assembleGraph(goal, info, slugPrefix, items, estMinutes)
  }

  private buildAnatomyGraph(
    goal: string,
    info: DomainAnalysis,
    slugPrefix: string,
    diff: number,
    estMinutes: number,
  ) {
    const items = [
      {
        id: 'anatomical-terminology',
        name: 'Anatomical Directional Terminology & Body Planes',
        diff,
        desc: 'Superior/inferior, anterior/posterior, medial/lateral, sagittal/coronal/transverse body planes.',
        sub: [
          'Directional Terminology',
          'Anatomical Planes & Sections',
          'Body Cavities & Membranes',
        ],
      },
      {
        id: 'cellular-histology',
        name: 'Cellular Biology & Fundamental Tissue Types',
        diff,
        desc: 'Epithelial, connective, muscle, and nervous tissues: histology, functions, and locations.',
        sub: [
          'Epithelial Tissue Classification',
          'Connective Tissue Matrix',
          'Muscle & Nervous Tissue Histology',
        ],
      },
      {
        id: 'integumentary-system',
        name: 'The Integumentary System (Skin & Appendages)',
        diff,
        desc: 'Epidermis layers, dermis, hypodermis, thermoregulation, sensory reception, and wound healing.',
        sub: [
          'Epidermal Strata Mechanics',
          'Dermal Appendages (Glands & Hair)',
          'Thermoregulation & Barrier Functions',
        ],
      },
      {
        id: 'skeletal-system',
        name: 'The Skeletal System: Axial & Appendicular Skeleton',
        diff: diff + 1,
        desc: 'Bone histology, osteogenesis, axial skeleton (skull, vertebrae), and appendicular bones and joints.',
        sub: [
          'Bone Remodeling & Histology',
          'Axial Skeleton Anatomy',
          'Appendicular Skeleton & Articulations',
        ],
      },
      {
        id: 'muscular-system',
        name: 'The Muscular System & Biomechanical Movement',
        diff: diff + 1,
        desc: 'Skeletal muscle physiology, sliding filament theory, neuromuscular junctions, and major muscle groups.',
        sub: [
          'Sliding Filament Contraction Mechanism',
          'Neuromuscular Junction',
          'Major Superficial & Deep Muscle Groups',
        ],
      },
      {
        id: 'nervous-system-cns',
        name: 'Central Nervous System: Brain & Spinal Cord Anatomy',
        diff: diff + 2,
        desc: 'Cerebrum, cerebellum, brainstem, meninges, cerebrospinal fluid flow, and spinal cord pathways.',
        sub: [
          'Cerebral Lobes & Functional Areas',
          'Brainstem & Cerebellar Anatomy',
          'Spinal Cord Tracts & Meninges',
        ],
      },
      {
        id: 'peripheral-autonomic-nervous',
        name: 'Peripheral & Autonomic Nervous Systems',
        diff: diff + 2,
        desc: 'Cranial nerves (I-XII), spinal nerves, sympathetic vs parasympathetic divisions, and reflex arcs.',
        sub: [
          '12 Cranial Nerves Functions',
          'Autonomic Sympathetic vs Parasympathetic',
          'Reflex Arc Neuroanatomy',
        ],
      },
      {
        id: 'cardiovascular-system',
        name: 'Cardiovascular Anatomy: Heart & Circulatory Pathways',
        diff: diff + 2,
        desc: 'Heart chambers, valves, conduction system, coronary circulation, and systemic vs pulmonary loops.',
        sub: [
          'Cardiac Chambers & Valvular Mechanics',
          'Intrinsic Conduction System',
          'Systemic & Pulmonary Vasculature',
        ],
      },
      {
        id: 'respiratory-system',
        name: 'The Respiratory System & Pulmonary Mechanics',
        diff: diff + 2,
        desc: 'Upper vs lower respiratory tracts, bronchial tree, alveolar gas exchange, and thoracic mechanics.',
        sub: [
          'Upper & Lower Airway Structures',
          'Alveolar-Capillary Gas Exchange',
          'Ventilation Mechanics & Diaphragm',
        ],
      },
      {
        id: 'digestive-renal-systems',
        name: 'Digestive & Renal/Urinary Anatomy',
        diff: diff + 2,
        desc: 'Alimentary canal, accessory digestive organs, nephron microanatomy, and renal filtration pathways.',
        sub: [
          'Gastrointestinal Tract Histology',
          'Hepatic & Pancreatic Anatomy',
          'Nephron Microanatomy & Urinary Tract',
        ],
      },
      {
        id: 'clinical-correlation-synthesis',
        name: 'Systemic Anatomical Integration & Clinical Case Studies',
        diff: diff + 3,
        desc: 'Integrating multi-organ relationships, anatomical radiological correlates, and diagnostic case analysis.',
        sub: ['Cross-Sectional Imaging Anatomy', 'Clinical Pathology & Trauma Correlates'],
      },
    ]

    return this.assembleGraph(goal, info, slugPrefix, items, estMinutes)
  }

  private buildPhotographyGraph(
    goal: string,
    info: DomainAnalysis,
    slugPrefix: string,
    diff: number,
    estMinutes: number,
  ) {
    const items = [
      {
        id: 'camera-optics-sensors',
        name: 'Camera Systems, Sensors & Optical Fundamentals',
        diff,
        desc: 'DSLR vs Mirrorless, full frame vs crop sensor, focal length, field of view, and lens optics.',
        sub: [
          'Sensor Sizes & Crop Factor',
          'Focal Lengths & Lens Types',
          'Camera Bodies & Menu Architecture',
        ],
      },
      {
        id: 'exposure-triangle',
        name: 'The Exposure Triangle: Aperture, Shutter Speed & ISO',
        diff,
        desc: 'Balancing light: depth of field (aperture), motion blur/freeze (shutter speed), and noise (ISO).',
        sub: [
          'Aperture & Depth of Field (f-stops)',
          'Shutter Speed & Motion Dynamics',
          'ISO Sensitivity & Dynamic Range',
        ],
      },
      {
        id: 'metering-focus-modes',
        name: 'Metering Modes, Histograms & Autofocus Systems',
        diff: diff + 1,
        desc: 'Evaluative, spot, and center-weighted metering, reading RGB histograms, and AF-S vs AF-C tracking.',
        sub: [
          'Metering Modes & Exposure Compensation',
          'Reading & Exposing with Histograms',
          'Autofocus Points & Tracking Modes',
        ],
      },
      {
        id: 'compositional-principles',
        name: 'Visual Composition, Framing & Perspective',
        diff: diff + 1,
        desc: 'Rule of thirds, leading lines, framing, negative space, golden ratio, and point-of-view storytelling.',
        sub: [
          'Rule of Thirds & Golden Ratio',
          'Leading Lines & Vanishing Points',
          'Foreground Framing & Negative Space',
        ],
      },
      {
        id: 'natural-ambient-light',
        name: 'Natural Light, Golden Hour & Directional Illumination',
        diff: diff + 1,
        desc: 'Quality of light (hard vs soft), golden hour, blue hour, backlight, fill light, and window lighting.',
        sub: [
          'Hard vs Soft Light Qualities',
          'Golden Hour & Blue Hour Shooting',
          'Directional & Backlight Control',
        ],
      },
      {
        id: 'artificial-lighting-flash',
        name: 'Artificial Lighting, Speedlights & Modifiers',
        diff: diff + 2,
        desc: 'On-camera and off-camera flash, softboxes, umbrellas, reflectors, and multi-light setups.',
        sub: [
          'Flash Sync Speed & TTL vs Manual',
          'Off-Camera Light Positioning',
          'Diffusers, Grids & Reflectors',
        ],
      },
      {
        id: 'portrait-subject-posing',
        name: 'Portraiture, Environmental Storytelling & Posing',
        diff: diff + 2,
        desc: 'Working with subjects, catchlights, lens compression (85mm/70-200mm), and natural posing cues.',
        sub: [
          'Subject Direction & Natural Posing',
          'Eye Catchlights & Facial Lighting Patterns',
          'Lens Compression for Portraits',
        ],
      },
      {
        id: 'landscape-street-genres',
        name: 'Landscape, Urban & Street Photography Techniques',
        diff: diff + 2,
        desc: 'Hyperfocal distance, long exposure with ND filters, street candid timing, and hyper-focal sharpness.',
        sub: [
          'Hyperfocal Distance & Sharpness',
          'Neutral Density (ND) Long Exposures',
          'Street Photography Decisive Moments',
        ],
      },
      {
        id: 'raw-workflow-lightroom',
        name: 'RAW Image Processing & Digital Darkroom Workflow',
        diff: diff + 2,
        desc: 'RAW vs JPEG, non-destructive editing in Lightroom/Capture One, tone curves, and color grading.',
        sub: [
          'RAW Sensor Data & Non-Destructive Editing',
          'Tone Curves & Dynamic Range Recovery',
          'Color Grading & HSL Adjustments',
        ],
      },
      {
        id: 'curation-portfolio-critique',
        name: 'Curating a Photographic Body of Work & Print Output',
        diff: diff + 3,
        desc: 'Visual sequencing, culling, color calibration for print, and building a professional portfolio.',
        sub: [
          'Culling & Visual Story Sequencing',
          'Color Space (sRGB vs Adobe RGB) & Print',
          'Portfolio Presentation & Critique',
        ],
      },
    ]

    return this.assembleGraph(goal, info, slugPrefix, items, estMinutes)
  }

  private buildMarketingGraph(
    goal: string,
    info: DomainAnalysis,
    slugPrefix: string,
    diff: number,
    estMinutes: number,
  ) {
    const items = [
      {
        id: 'marketing-foundations',
        name: 'Digital Marketing Fundamentals & Buyer Personas',
        diff,
        desc: 'Marketing funnels (AIDA), customer journey mapping, ideal customer profiles, and positioning.',
        sub: [
          'Inbound vs Outbound Marketing',
          'Buyer Persona & Customer Journey Mapping',
          'Unique Value Propositions',
        ],
      },
      {
        id: 'content-strategy',
        name: 'Content Marketing Strategy & Brand Storytelling',
        diff,
        desc: 'Editorial calendars, pillar-and-cluster content frameworks, lead magnets, and narrative architecture.',
        sub: [
          'Content Pillar & Cluster Models',
          'High-Converting Lead Magnets',
          'Brand Voice & Storytelling',
        ],
      },
      {
        id: 'seo-on-page-technical',
        name: 'Search Engine Optimization (SEO): On-Page & Technical',
        diff: diff + 1,
        desc: 'Keyword research, intent matching, title tags, schema markup, site architecture, and Core Web Vitals.',
        sub: [
          'Keyword Research & Search Intent',
          'On-Page Optimization & Meta Architecture',
          'Technical SEO & Crawlability',
        ],
      },
      {
        id: 'seo-off-page-authority',
        name: 'Off-Page SEO, Backlink Architecture & Digital PR',
        diff: diff + 1,
        desc: 'Domain authority, backlink acquisition outreach, digital PR, unlinked brand mentions, and internal linking.',
        sub: [
          'Authority Metrics & Link Profiles',
          'Outreach & Digital PR Campaigns',
          'Strategic Internal Linking',
        ],
      },
      {
        id: 'email-marketing-automation',
        name: 'Email Marketing, Lead Nurturing & Automated Workflows',
        diff: diff + 2,
        desc: 'List segmentation, welcome sequences, drip nurture campaigns, subject line A/B testing, and deliverability.',
        sub: [
          'Subscriber Segmentation & Tagging',
          'Automated Drip Sequences',
          'Deliverability & Open Rate Optimization',
        ],
      },
      {
        id: 'social-media-organic',
        name: 'Organic Social Media Strategy & Community Growth',
        diff: diff + 1,
        desc: 'Platform-specific algorithms (LinkedIn, YouTube, X, Instagram), viral hooks, engagement loops, and distribution.',
        sub: [
          'Platform Algorithm Mechanics',
          'Hook-to-Retain Content Structures',
          'Community Management & Engagement',
        ],
      },
      {
        id: 'paid-search-google-ads',
        name: 'Paid Search Advertising (Google Ads & PPC)',
        diff: diff + 2,
        desc: 'Campaign structures, keyword match types, quality score optimization, bidding strategies, and ad copy.',
        sub: [
          'Google Ads Account Hierarchy',
          'Keyword Match Types & Negative Keywords',
          'Bidding Strategies (Target CPA/ROAS)',
        ],
      },
      {
        id: 'paid-social-meta-ads',
        name: 'Paid Social Campaigns (Meta, TikTok & LinkedIn Ads)',
        diff: diff + 2,
        desc: 'Pixel tracking, custom & lookalike audiences, creative ad testing, retargeting funnels, and scaling.',
        sub: [
          'Conversion Pixel Setup & Event Tracking',
          'Custom & Lookalike Audiences',
          'Creative Fatigue & Ad Testing Frameworks',
        ],
      },
      {
        id: 'conversion-rate-optimization',
        name: 'Conversion Rate Optimization (CRO) & Landing Pages',
        diff: diff + 2,
        desc: 'Landing page anatomy, call-to-action optimization, heatmaps, user session recordings, and A/B split testing.',
        sub: [
          'High-Converting Landing Page Frameworks',
          'Heatmap & Session Recording Diagnostics',
          'Hypothesis-Driven A/B Testing',
        ],
      },
      {
        id: 'analytics-attribution',
        name: 'Marketing Analytics, Tracking & Attribution Models',
        diff: diff + 3,
        desc: 'Google Analytics 4 (GA4), UTM parameters, multi-touch attribution, CAC/LTV economics, and ROAS reporting.',
        sub: [
          'GA4 Events & Custom Dimensions Setup',
          'Multi-Touch Attribution Modeling',
          'CAC, LTV, ROAS & Unit Economics',
        ],
      },
      {
        id: 'growth-campaign-capstone',
        name: 'Integrated Multi-Channel Growth Campaign Launch',
        diff: diff + 3,
        desc: 'Synthesizing SEO, paid acquisition, email nurture, and analytics into an end-to-end measurable launch.',
        sub: [
          'Comprehensive Campaign Plan & Budgeting',
          'Execution, Optimization & Post-Mortem Analysis',
        ],
      },
    ]

    return this.assembleGraph(goal, info, slugPrefix, items, estMinutes)
  }

  private buildAiGraph(
    goal: string,
    info: DomainAnalysis,
    slugPrefix: string,
    diff: number,
    estMinutes: number,
  ) {
    const items = [
      {
        id: 'math-foundations',
        name: 'Mathematical Foundations for Neural Networks',
        diff,
        desc: 'Linear algebra, vectors, matrix multiplication, dot products, and calculus gradients.',
        sub: ['Matrix Transformations & Dot Products', 'Partial Derivatives & Gradient Vectors'],
      },
      {
        id: 'neuron-fundamentals',
        name: 'Artificial Neurons & Perceptron Architecture',
        diff,
        desc: 'Biological analogy, inputs, weights, bias term, weighted sums, and linear decision boundaries.',
        sub: ['Weights, Biases & Weighted Sums', 'Linear Decision Boundaries & XOR Limit'],
      },
      {
        id: 'activation-functions',
        name: 'Activation Functions & Non-Linearity',
        diff: diff + 1,
        desc: 'Sigmoid, Tanh, ReLU, Leaky ReLU, Softmax, and mitigating vanishing gradients.',
        sub: ['Hidden vs Output Activations', 'Vanishing & Exploding Gradient Mechanics'],
      },
      {
        id: 'forward-propagation',
        name: 'Multi-Layer Perceptrons & Forward Propagation',
        diff: diff + 1,
        desc: 'Hidden layer transformations, batch tensor operations, and forward pass computation graph.',
        sub: ['Batch Matrix Tensor Operations', 'Forward Computation Graph'],
      },
      {
        id: 'loss-functions',
        name: 'Loss & Objective Functions',
        diff: diff + 1,
        desc: 'Mean Squared Error, Binary Cross-Entropy, Categorical Cross-Entropy, and cost surfaces.',
        sub: ['Regression vs Classification Objectives', 'Cross-Entropy Information Loss'],
      },
      {
        id: 'gradient-descent',
        name: 'Gradient Descent Optimization',
        diff: diff + 1,
        desc: 'Batch Gradient Descent, Stochastic Gradient Descent (SGD), Mini-batching, and learning rates.',
        sub: ['Stochastic vs Mini-Batch Updates', 'Learning Rate Schedules & Divergence'],
      },
      {
        id: 'backpropagation',
        name: 'Backpropagation & Computational Graphs',
        diff: diff + 2,
        desc: 'Algorithmic backpropagation, chain rule decomposition, calculating weight gradients, and delta updates.',
        sub: ['Chain Rule Decomposition', 'Computing Weight & Bias Gradients'],
      },
      {
        id: 'optimization-algorithms',
        name: 'Advanced Optimization Algorithms (Adam, RMSprop)',
        diff: diff + 2,
        desc: 'Momentum, Nesterov, AdaGrad, RMSprop, Adam optimizer, and adaptive learning rates.',
        sub: ['Momentum & Velocity Updates', 'Adam Adaptive Moment Estimation'],
      },
      {
        id: 'regularization-overfitting',
        name: 'Regularization & Overfitting Prevention',
        diff: diff + 2,
        desc: 'L1/L2 weight decay, Dropout layers, Early Stopping, and Data Augmentation strategies.',
        sub: ['Dropout Inverted Scaling', 'L2 Weight Decay & Early Stopping'],
      },
      {
        id: 'modern-architectures',
        name: 'Convolutional & Sequence Model Architectures',
        diff: diff + 3,
        desc: 'Convolutional filters, pooling, self-attention mechanics, and transformer blocks.',
        sub: ['Convolutional Feature Maps & Pooling', 'Self-Attention & Transformer Blocks'],
      },
      {
        id: 'deep-learning-capstone',
        name: 'End-to-End Deep Learning Training Capstone',
        diff: diff + 3,
        desc: 'Training, validating, tuning, and evaluating a complete neural network pipeline from scratch.',
        sub: ['Dataset Pipeline & Data Loader', 'Model Training, Validation & Evaluation'],
      },
    ]

    return this.assembleGraph(goal, info, slugPrefix, items, estMinutes)
  }

  private buildCybersecurityGraph(
    goal: string,
    info: DomainAnalysis,
    slugPrefix: string,
    diff: number,
    estMinutes: number,
  ) {
    const items = [
      {
        id: 'linux-security-foundations',
        name: 'Linux Operating System & Security Architecture',
        diff,
        desc: 'Linux filesystem hierarchy, user privileges, file permissions, Bash scripting, and security tooling setup.',
        sub: [
          'Linux Filesystem & File Permissions',
          'Bash Scripting for Automation',
          'Process Management & Daemons',
        ],
      },
      {
        id: 'tcpip-packet-analysis',
        name: 'TCP/IP Network Protocols & Packet Analysis with Wireshark',
        diff,
        desc: 'OSI 7-layer model, TCP 3-way handshakes, UDP, IP addressing, subnetting, ARP, DNS, and packet sniffing with Wireshark.',
        sub: [
          'TCP/IP Handshake & Protocol Headers',
          'Subnetting & Routing Fundamentals',
          'Wireshark Packet Capture & Protocol Decoding',
        ],
      },
      {
        id: 'network-recon-nmap',
        name: 'Network Reconnaissance, Port Scanning & Nmap Tooling',
        diff: diff + 1,
        desc: 'Active vs passive reconnaissance, OS fingerprinting, port scanning strategies (-sS, -sT, -sV, -sC, -p-), and NSE scripts.',
        sub: [
          'Passive OSINT & Footprinting',
          'Nmap SYN, TCP & UDP Scanning',
          'Nmap Scripting Engine (NSE) Automation',
        ],
      },
      {
        id: 'vuln-assessment-scanning',
        name: 'Vulnerability Assessment, CVE Analysis & Threat Modeling',
        diff: diff + 1,
        desc: 'Common Vulnerabilities and Exposures (CVE), CVSS scoring, Nessus/OpenVAS scanning, and threat modeling frameworks.',
        sub: [
          'CVE Database & CVSS Metric Severity',
          'Automated Vulnerability Scanners',
          'Threat Modeling & Attack Surface Mapping',
        ],
      },
      {
        id: 'web-app-pentesting-owasp',
        name: 'Web Application Security & OWASP Top 10 Exploitation',
        diff: diff + 1,
        desc: 'SQL injection (SQLi), Cross-Site Scripting (XSS), CSRF, IDOR, SSRF, authentication bypass, and Burp Suite interception proxy.',
        sub: [
          'Burp Suite Proxy Configuration & Repeater',
          'SQL Injection & Authentication Bypass',
          'Cross-Site Scripting (Reflected & Stored XSS)',
        ],
      },
      {
        id: 'network-exploitation-metasploit',
        name: 'Network Exploitation & Metasploit Framework Mechanics',
        diff: diff + 2,
        desc: 'Exploit payloads, Meterpreter sessions, msfconsole workflow, multi-handlers, and payload encoding with msfvenom.',
        sub: [
          'Msfconsole Architecture & Exploits',
          'Meterpreter Staged Payloads',
          'Msfvenom Payload Generation',
        ],
      },
      {
        id: 'privilege-escalation',
        name: 'Privilege Escalation Techniques (Linux & Windows)',
        diff: diff + 2,
        desc: 'Linux SUID binaries, sudo misconfigurations, cron jobs, Windows token impersonation, unquoted service paths, and kernel exploits.',
        sub: [
          'Linux SUID & Sudo Rights Abuse',
          'Automated Enum Scripts (LinPEAS/WinPEAS)',
          'Windows Token Impersonation & Unquoted Paths',
        ],
      },
      {
        id: 'active-directory-lateral-movement',
        name: 'Active Directory Attacks, Kerberos & Lateral Movement',
        diff: diff + 2,
        desc: 'AD domain architecture, Kerberoasting, AS-REP roasting, BloodHound graph analysis, Pass-the-Hash, and lateral movement.',
        sub: [
          'Kerberos Authentication & Kerberoasting',
          'BloodHound Domain Graph Mapping',
          'Lateral Movement & Pass-the-Hash',
        ],
      },
      {
        id: 'defense-siem-hardening',
        name: 'Defensive Security, SIEM Monitoring & System Hardening',
        diff: diff + 3,
        desc: 'Blue team defense, SIEM log analysis (Splunk/Elastic), EDR detection rules, firewall configuration, and vulnerability remediation.',
        sub: [
          'SIEM Log Triage & Event Correlation',
          'Host-Based Intrusion Detection (HIDS)',
          'Hardening Benchmarks (CIS Controls)',
        ],
      },
      {
        id: 'pentest-capstone',
        name: 'Comprehensive Penetration Testing Capstone & Report',
        diff: diff + 3,
        desc: 'Simulated capture-the-flag (CTF) assessment, complete vulnerability exploitation lifecycle, executive reporting, and remediation roadmap.',
        sub: [
          'End-to-End Penetration Test Execution',
          'Executive Summary & Technical Reporting',
          'Remediation Verification & Debrief',
        ],
      },
    ]

    return this.assembleGraph(goal, info, slugPrefix, items, estMinutes)
  }

  private buildDynamicGeneralGraph(
    goal: string,
    info: DomainAnalysis,
    slugPrefix: string,
    diff: number,
    estMinutes: number,
  ) {
    const clean = goal.replace(/^(learn|master|study|become a pro at)\s+/i, '').trim()
    const items = [
      {
        id: 'foundations',
        name: `${clean} Foundations & Core Terminology`,
        diff,
        desc: `Essential mental models, primary definitions, historical context, and introductory principles of ${clean}.`,
        sub: [`Core Concepts of ${clean}`, `Foundational Terminology`],
      },
      {
        id: 'primary-tools',
        name: `${clean} Tools, Environments & Setup`,
        diff,
        desc: `Standard instruments, methodologies, recommended materials, and environment preparation for ${clean}.`,
        sub: [`Essential Equipment & Tools`, `Workspace & Environment Setup`],
      },
      {
        id: 'fundamental-mechanics',
        name: `${clean} Core Mechanics & Baseline Techniques`,
        diff: diff + 1,
        desc: `First-principles techniques, operational rules, fundamental workflows, and foundational drills.`,
        sub: [`Step-by-Step Execution Mechanics`, `Core Drills & Initial Practice`],
      },
      {
        id: 'structural-patterns',
        name: `${clean} Structuring Principles & Methodologies`,
        diff: diff + 1,
        desc: `Frameworks, organization conventions, standard operating procedures, and pattern analysis.`,
        sub: [`Systematic Frameworks`, `Organizing Principles & Patterns`],
      },
      {
        id: 'intermediate-practice',
        name: `${clean} Intermediate Practical Execution`,
        diff: diff + 1,
        desc: `Applying foundational methods to realistic scenarios, developing procedural fluency, and troubleshooting.`,
        sub: [`Practical Scenarios & Applications`, `Common Pitfalls & Troubleshooting`],
      },
      {
        id: 'deep-dive-analysis',
        name: `${clean} Deep Analysis & Advanced Mechanics`,
        diff: diff + 2,
        desc: `Examining intricate nuances, underlying dynamics, edge cases, and high-precision techniques in ${clean}.`,
        sub: [`Advanced Nuances & Mechanics`, `Complex Case Analysis`],
      },
      {
        id: 'quality-evaluation',
        name: `${clean} Quality Standards & Diagnostic Evaluation`,
        diff: diff + 2,
        desc: `Assessing results, quality benchmarks, diagnostic criteria, and continuous improvement methods.`,
        sub: [`Quality Assessment Metrics`, `Diagnostic Review & Refinement`],
      },
      {
        id: 'optimization-specialization',
        name: `${clean} Specialized Strategies & Efficiency Optimization`,
        diff: diff + 2,
        desc: `Advanced specialization, workflow speed, precision optimization, and creative innovation.`,
        sub: [`Efficiency & Workflow Streamlining`, `Specialized Domain Niches`],
      },
      {
        id: 'synthesis-capstone',
        name: `Comprehensive Practical Capstone in ${clean}`,
        diff: diff + 3,
        desc: `End-to-end milestone project integrating all principles, execution, evaluation, and final review.`,
        sub: [`Capstone Project Architecture`, `Execution, Review & Portfolio Presentation`],
      },
    ]

    return this.assembleGraph(goal, info, slugPrefix, items, estMinutes)
  }

  private assembleGraph(
    goal: string,
    info: DomainAnalysis,
    slugPrefix: string,
    items: { id: string; name: string; diff: number; desc: string; sub: string[] }[],
    estMinutes: number,
  ) {
    const skills: GeneratedSkillItem[] = items.map((item) => ({
      slug: `${slugPrefix}-${item.id}`,
      name: item.name,
      description: item.desc,
      domain: info.domain,
      subject: info.subject,
      difficulty: Math.max(1, Math.min(5, item.diff)),
      estimatedMinutes: estMinutes,
      learningObjectives: item.sub.map(
        (s) => `Master theoretical and practical capabilities for ${s}`,
      ),
    }))

    const relationships: GeneratedRelationshipItem[] = []
    for (let i = 0; i < skills.length - 1; i++) {
      const source = skills[i]
      const target = skills[i + 1]
      if (!source || !target) continue
      relationships.push({
        sourceSlug: source.slug,
        targetSlug: target.slug,
        type: 'PREREQUISITE',
        strength: 1.0,
      })
    }

    return {
      summary: `Granular ${String(skills.length)}-competency curriculum path tailored to ${goal} (${info.domain}).`,
      skills,
      relationships,
    }
  }
}
