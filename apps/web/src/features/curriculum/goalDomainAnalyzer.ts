export type DomainCategory =
  | 'PROGRAMMING'
  | 'DATA_SQL'
  | 'ALGORITHMS_CS'
  | 'AI_MACHINE_LEARNING'
  | 'HEALTH_MEDICAL'
  | 'CREATIVE_ARTS'
  | 'BUSINESS_MARKETING'
  | 'GENERAL_DOMAIN'

export interface DomainAnalysis {
  domain: string
  category: DomainCategory
  subject: string
  phases: [string, string, string, string]
  activityTone: 'CODING' | 'DATA' | 'CLINICAL' | 'CREATIVE' | 'BUSINESS' | 'CONCEPTUAL'
  sampleModules: { title: string; desc: string; topics: string[] }[]
}

export function analyzeGoalDomain(goal: string): DomainAnalysis {
  const lower = goal.toLowerCase()

  // 0. Database Analytics, SQL & Business Intelligence
  if (
    lower.includes('database') ||
    lower.includes('data analyst') ||
    lower.includes('sql') ||
    lower.includes('postgres') ||
    lower.includes('data analytics') ||
    lower.includes('business intelligence') ||
    lower.includes('bi analyst')
  ) {
    return {
      domain: 'Database Analytics & SQL Engineering',
      category: 'DATA_SQL',
      subject: goal,
      phases: [
        'Phase 1: Relational Data Modeling, Schemas & Fundamentals',
        'Phase 2: SQL Querying, Multi-Table Joins & Aggregations',
        'Phase 3: Analytical Window Functions, CTEs & Performance Tuning',
        'Phase 4: Data Warehousing, BI Reporting & Portfolio Capstone',
      ],
      activityTone: 'DATA',
      sampleModules: [
        {
          title: 'Relational Database Concepts, Entities & Data Modeling',
          desc: 'Entity-relationship diagrams (ERDs), relational keys (PK/FK), 1NF/2NF/3NF normalization, and schema constraints.',
          topics: [
            'Relational Concepts & Keys',
            'Normalization & Constraints',
            'ERD Design & Table Modeling',
          ],
        },
        {
          title: 'SQL Query Fundamentals: Filtering, Sorting & Aggregations',
          desc: 'SELECT queries, WHERE predicates, NULL handling, ORDER BY, GROUP BY, and aggregate math functions.',
          topics: [
            'SELECT & Predicate Filtering',
            'GROUP BY & Aggregations',
            'HAVING Clauses & Sorting',
          ],
        },
        {
          title: 'Advanced Multi-Table Joins & Set Operations',
          desc: 'INNER, LEFT, RIGHT, FULL OUTER, CROSS joins, self-joins, UNION, and INTERSECT mechanics.',
          topics: [
            'Inner & Outer Joins',
            'Self-Joins & Hierarchies',
            'Set Operations & Compound Queries',
          ],
        },
        {
          title: 'Subqueries, Common Table Expressions (CTEs) & Temp Tables',
          desc: 'Correlated subqueries, inline views, WITH clauses, recursive CTEs, and temporary tables for modular analytics.',
          topics: [
            'Correlated & Nested Subqueries',
            'Common Table Expressions (CTEs)',
            'Recursive CTEs & Temporary Tables',
          ],
        },
        {
          title: 'Analytical SQL Window Functions & Partitioning',
          desc: 'OVER, PARTITION BY, ROW_NUMBER, RANK, DENSE_RANK, LAG, LEAD, and running balance aggregations.',
          topics: [
            'Ranking Window Functions',
            'Navigation Functions (LAG/LEAD)',
            'Running Totals & Rolling Windows',
          ],
        },
        {
          title: 'Database Indexing, B-Trees & Query Optimization',
          desc: 'Clustered vs non-clustered indexes, execution plans (EXPLAIN ANALYZE), index selectivity, and SARGable queries.',
          topics: [
            'B-Tree Index Architectures',
            'Query Plans & EXPLAIN ANALYZE',
            'SARGability & Performance Tuning',
          ],
        },
        {
          title: 'Database Transactions, ACID Guarantees & Concurrency',
          desc: 'Atomicity, Consistency, Isolation, Durability, transaction rollback, savepoints, deadlocks, and isolation levels.',
          topics: [
            'ACID Principles & Transactions',
            'Concurrency & Locking Isolation',
            'Stored Procedures & Triggers',
          ],
        },
        {
          title: 'Data Warehousing, Star Schemas & Dimensional Modeling',
          desc: 'OLTP vs OLAP, Fact vs Dimension tables, Star and Snowflake schemas, and slowly changing dimensions (SCD).',
          topics: [
            'OLTP vs OLAP Architecture',
            'Star & Snowflake Schemas',
            'Fact & Dimension Modeling',
          ],
        },
        {
          title: 'Business Intelligence Dashboards & Analytical Reporting',
          desc: 'Transforming SQL query results into actionable KPIs, Power BI/Tableau models, and stakeholder presentations.',
          topics: [
            'Analytical KPI Formulation',
            'BI Semantic Data Modeling',
            'Interactive Dashboard Reporting',
          ],
        },
        {
          title: 'Capstone: End-to-End Enterprise Analytics Pipeline',
          desc: 'Design, populate, optimize, and present a complete relational data warehouse and analytical BI report.',
          topics: [
            'Schema Engineering & Data Loading',
            'Complex Analytical SQL Workload',
            'Final Executive Presentation & Portfolio',
          ],
        },
      ],
    }
  }

  // 1. Health & Anatomy
  if (
    lower.includes('anatom') ||
    lower.includes('physiol') ||
    lower.includes('medic') ||
    lower.includes('nurs') ||
    lower.includes('biolog') ||
    lower.includes('pathol') ||
    lower.includes('human body')
  ) {
    return {
      domain: 'Medicine & Human Biology',
      category: 'HEALTH_MEDICAL',
      subject: goal,
      phases: [
        'Phase 1: Anatomical Foundations & Structural Organization',
        'Phase 2: Core Organ Systems, Tissues & Homeostasis',
        'Phase 3: Systemic Physiology, Regulation & Interconnections',
        'Phase 4: Clinical Correlates, Pathology & Diagnostic Case Studies',
      ],
      activityTone: 'CLINICAL',
      sampleModules: [
        {
          title: 'Anatomical Terminology, Body Planes & Cell Histology',
          desc: 'Directional terms, cavities, body planes, and fundamental epithelial, connective, muscle and nervous tissues.',
          topics: [
            'Directional Terminology & Body Cavities',
            'Epithelial & Connective Tissues',
            'Histology & Cellular Organization',
          ],
        },
        {
          title: 'Integumentary & Skeletal Systems',
          desc: 'Epidermis and dermis anatomy, bone osteogenesis, axial skeleton, and appendicular articulations.',
          topics: [
            'Skin Architecture & Thermoregulation',
            'Axial Skeleton & Vertebral Column',
            'Appendicular Bones & Joint Articulations',
          ],
        },
        {
          title: 'The Muscular System & Biomechanical Movement',
          desc: 'Sliding filament mechanics, motor unit innervation, and major superficial and deep muscle groups.',
          topics: [
            'Sarcomere Microanatomy & Contraction',
            'Head, Neck & Trunk Musculature',
            'Upper & Lower Extremity Muscle Groups',
          ],
        },
        {
          title: 'Cardiovascular & Respiratory Systems',
          desc: 'Heart chambers, intrinsic conduction system, systemic vasculature, and pulmonary alveolar gas exchange.',
          topics: [
            'Cardiac Chambers, Valves & Circulation',
            'Coronary & Systemic Vasculature',
            'Pulmonary Mechanics & Alveolar Gas Exchange',
          ],
        },
        {
          title: 'Central & Peripheral Nervous Systems',
          desc: 'Cerebral lobes, brainstem, spinal cord tracts, 12 cranial nerves, and autonomic divisions.',
          topics: [
            'Brain Lobes & Cerebrospinal Fluid Flow',
            'Spinal Cord Pathways & Reflex Arcs',
            'Autonomic Nervous System Regulation',
          ],
        },
        {
          title: 'Systemic Anatomical Integration & Clinical Case Studies',
          desc: 'Cross-sectional radiological imaging, traumatic injury correlates, and multi-organ diagnostic synthesis.',
          topics: [
            'Diagnostic Imaging & Radiological Anatomy',
            'Trauma & Pathological Clinical Correlates',
            'Comprehensive Diagnostic Case Analysis',
          ],
        },
      ],
    }
  }

  // 2. Photography & Creative Arts
  if (
    lower.includes('photograph') ||
    lower.includes('camera') ||
    lower.includes('lightroom') ||
    lower.includes('blender') ||
    lower.includes('videograph') ||
    lower.includes('drawing')
  ) {
    return {
      domain: 'Creative Arts & Photography',
      category: 'CREATIVE_ARTS',
      subject: goal,
      phases: [
        'Phase 1: Visual Mechanics, Gear & Foundational Controls',
        'Phase 2: Composition, Lighting Dynamics & Practical Capture',
        'Phase 3: Advanced Aesthetics, Creative Styles & Post-Production',
        'Phase 4: Professional Portfolio, Critique & Capstone Showcase',
      ],
      activityTone: 'CREATIVE',
      sampleModules: [
        {
          title: 'Camera Optics, Sensors & System Architecture',
          desc: 'DSLR vs Mirrorless bodies, sensor sizes (Full-frame vs APS-C), and optical lens characteristics.',
          topics: [
            'Camera Sensor Types & Crop Factors',
            'Lens Focal Lengths & Prime vs Zoom Optics',
            'Camera Controls & Setup Configurations',
          ],
        },
        {
          title: 'The Exposure Triangle: Aperture, Shutter & ISO',
          desc: 'Balancing exposure, managing depth of field, motion freeze or blur, and sensor noise.',
          topics: [
            'Aperture Dynamics & Depth of Field (f-stops)',
            'Shutter Speed & Motion Capture',
            'ISO Sensitivity & Dynamic Range Control',
          ],
        },
        {
          title: 'Composition, Visual Framing & Perspective',
          desc: 'Rule of thirds, leading lines, framing, negative space, and visual point-of-view storytelling.',
          topics: [
            'Rule of Thirds & Geometric Balance',
            'Leading Lines & Perspective Vanishing Points',
            'Negative Space & Foreground Framing',
          ],
        },
        {
          title: 'Light Quality: Natural, Ambient & Artificial Flash',
          desc: 'Hard vs soft light, golden hour shooting, directionality, speedlights, and light modifiers.',
          topics: [
            'Natural Light & Golden Hour Dynamics',
            'Directional Lighting & Shadows',
            'Off-Camera Flash & Diffusion Modifiers',
          ],
        },
        {
          title: 'Genre Techniques: Portrait, Street & Landscape',
          desc: 'Subject direction, eye catchlights, hyperfocal landscape focus, and street candid timing.',
          topics: [
            'Portrait Posing & Facial Lighting Patterns',
            'Landscape Hyperfocal Distance & Filters',
            'Street Candid Timing & Decisive Moments',
          ],
        },
        {
          title: 'RAW Processing in Lightroom & Portfolio Curation',
          desc: 'Non-destructive RAW sensor data processing, tone curve grading, color spaces, and portfolio curation.',
          topics: [
            'RAW Development & Dynamic Range Recovery',
            'Tone Curve & Color Grading Techniques',
            'Visual Sequencing & Portfolio Curation',
          ],
        },
      ],
    }
  }

  // 3. Digital Marketing & Business
  if (
    lower.includes('marketing') ||
    lower.includes('seo') ||
    lower.includes('growth hack') ||
    lower.includes('social media') ||
    lower.includes('google ads')
  ) {
    return {
      domain: 'Digital Marketing & Growth Strategy',
      category: 'BUSINESS_MARKETING',
      subject: goal,
      phases: [
        'Phase 1: Market Fundamentals, Audience Research & Value Propositions',
        'Phase 2: Inbound Growth, Search Optimization & Content Channels',
        'Phase 3: Paid Acquisition, Funnel Mechanics & Conversion Analytics',
        'Phase 4: Multi-Channel Strategy, Execution & Campaign Synthesis',
      ],
      activityTone: 'BUSINESS',
      sampleModules: [
        {
          title: 'Marketing Fundamentals, Personas & Customer Journeys',
          desc: 'Inbound vs outbound models, customer journey stages (AIDA), and value proposition design.',
          topics: [
            'Inbound vs Outbound Marketing Strategy',
            'Buyer Persona & Customer Journey Mapping',
            'Unique Value Propositions & Brand Identity',
          ],
        },
        {
          title: 'Search Engine Optimization (SEO): On-Page & Technical',
          desc: 'Keyword intent research, title tags, schema metadata, internal linking, and search indexing.',
          topics: [
            'Keyword Research & Search Intent',
            'On-Page Optimization & Meta Architecture',
            'Technical SEO & Crawlability Audits',
          ],
        },
        {
          title: 'Content Marketing Strategy & Brand Storytelling',
          desc: 'Content pillars, cluster models, editorial calendars, lead magnets, and narrative architecture.',
          topics: [
            'Pillar-and-Cluster Content Frameworks',
            'Lead Magnets & Content Upgrades',
            'Editorial Planning & Brand Voice',
          ],
        },
        {
          title: 'Paid Acquisition: Google Ads (PPC) & Search Campaigns',
          desc: 'Account hierarchies, keyword match types, quality score optimization, and bidding strategies.',
          topics: [
            'Google Ads Account Hierarchy & Structure',
            'Keyword Match Types & Quality Score Tuning',
            'Search Ad Copy & Target CPA Bidding',
          ],
        },
        {
          title: 'Paid Social Campaigns (Meta/LinkedIn) & CRO',
          desc: 'Pixel tracking, custom & lookalike audiences, creative ad testing, and landing page conversion rate optimization.',
          topics: [
            'Conversion Pixel Tracking & Custom Audiences',
            'Creative Fatigue & Ad Testing Frameworks',
            'Landing Page Conversion Rate Optimization',
          ],
        },
        {
          title: 'Marketing Analytics (GA4) & Multi-Channel Campaign Launch',
          desc: 'Google Analytics 4 setup, UTM parameters, multi-touch attribution, CAC/LTV economics, and campaign execution.',
          topics: [
            'GA4 Events & Conversion Tracking',
            'Attribution Modeling, CAC, LTV & ROAS',
            'Comprehensive Growth Campaign Launch Plan',
          ],
        },
      ],
    }
  }

  // 4. SQL & Relational Databases
  if (
    lower.includes('sql') ||
    lower.includes('postgres') ||
    lower.includes('database query') ||
    lower.includes('mysql') ||
    lower.includes('relational database')
  ) {
    return {
      domain: 'Database Systems & Data Analysis',
      category: 'DATA_SQL',
      subject: goal,
      phases: [
        'Phase 1: Relational Foundations & Fundamental SELECT Queries',
        'Phase 2: Data Filtering, Aggregation & Multi-Table Joins',
        'Phase 3: Subqueries, Common Table Expressions & Window Functions',
        'Phase 4: Advanced Analytical Queries, Optimization & Practical Datasets',
      ],
      activityTone: 'DATA',
      sampleModules: [
        {
          title: 'Relational Database Foundations & SELECT Projections',
          desc: 'Tables, primary and foreign keys, row normalization, and foundational SELECT statements with aliasing.',
          topics: [
            'Relational Concepts & Schema Design',
            'SELECT Queries, Columns & Aliasing',
            'Data Types & Handling NULL Values',
          ],
        },
        {
          title: 'Filtering, Sorting & Pattern Matching',
          desc: 'WHERE clauses, comparison operators, LIKE pattern matching, IN/BETWEEN, and ORDER BY sorting.',
          topics: [
            'WHERE Filtering & Boolean Logic',
            'Pattern Matching with LIKE & Regex',
            'ORDER BY Sorting & LIMIT Pagination',
          ],
        },
        {
          title: 'Aggregations, Grouping & Multi-Table Joins',
          desc: 'COUNT, SUM, AVG, GROUP BY grouping, HAVING filters, and INNER/LEFT/RIGHT table joins.',
          topics: [
            'Aggregate Functions (COUNT, SUM, AVG)',
            'GROUP BY Mechanics & HAVING Clauses',
            'INNER, LEFT & RIGHT Table Joins',
          ],
        },
        {
          title: 'Nested Subqueries & Common Table Expressions (CTEs)',
          desc: 'Correlated subqueries, EXISTS operators, modular WITH clauses, and recursive CTE pipelines.',
          topics: [
            'Scalar & Correlated Subqueries',
            'Common Table Expressions (WITH Clauses)',
            'Recursive CTEs & Query Modularity',
          ],
        },
        {
          title: 'Analytical Window Functions & Partitioning',
          desc: 'ROW_NUMBER, RANK, DENSE_RANK, OVER (PARTITION BY ... ORDER BY), and running metrics with LEAD/LAG.',
          topics: [
            'Ranking Functions (ROW_NUMBER, RANK)',
            'PARTITION BY Framing & Moving Averages',
            'Offset Analysis with LEAD & LAG',
          ],
        },
        {
          title: 'Query Optimization, Indexing & End-to-End Analytics Capstone',
          desc: 'EXPLAIN execution plans, B-Tree indexes, SARGable query design, and comprehensive portfolio reporting.',
          topics: [
            'EXPLAIN Plans & Query Optimization',
            'Indexing Strategies (B-Tree vs Hash)',
            'Real-World Analytical Dataset Case Study',
          ],
        },
      ],
    }
  }

  // 5. Data Structures & Algorithms
  if (
    lower.includes('dsa') ||
    lower.includes('data structures') ||
    lower.includes('algorithm') ||
    lower.includes('leetcode')
  ) {
    return {
      domain: 'Computer Science & Algorithmic Problem Solving',
      category: 'ALGORITHMS_CS',
      subject: goal,
      phases: [
        'Phase 1: Asymptotic Complexity & Linear Data Structures',
        'Phase 2: Hierarchical Trees, Heaps & Search Algorithms',
        'Phase 3: Dynamic Programming, Greedy Methods & Divide-and-Conquer',
        'Phase 4: Complex Graph Algorithms, Advanced Traversal & Problem Synthesis',
      ],
      activityTone: 'CODING',
      sampleModules: [
        {
          title: 'Asymptotic Analysis, Arrays & Two-Pointer Strategies',
          desc: 'Big-O notation, time and space complexity, dynamic arrays, and two-pointer traversal paradigms.',
          topics: [
            'Big-O Asymptotic Complexity',
            'Dynamic Array Internals & Slicing',
            'Two-Pointer & Sliding Window Techniques',
          ],
        },
        {
          title: 'Linked Lists, Stacks & Queues',
          desc: 'Node pointer manipulation, cycle detection (Floyd algorithm), LIFO stacks, and monotonic queues.',
          topics: [
            'Singly & Doubly Linked List Mutations',
            'Fast & Slow Pointer Cycle Detection',
            'Stacks, Monotonic Queues & Deques',
          ],
        },
        {
          title: 'Hash Tables, Recursion & Backtracking',
          desc: 'Hash map collisions, call stack frames, base cases, and combinatorial search trees.',
          topics: [
            'Hash Map Internals & Collision Resolution',
            'Recursive Call Stacks & Base Cases',
            'Backtracking: Subsets & Permutations',
          ],
        },
        {
          title: 'Binary Trees, BSTs & Binary Heaps',
          desc: 'Tree traversals (DFS/BFS), BST search invariants, min/max heaps, and Priority Queue operations.',
          topics: [
            'Binary Tree Traversal (In/Pre/Post/Level)',
            'Binary Search Tree (BST) Invariants',
            'Heaps, Heapify & Priority Queues',
          ],
        },
        {
          title: 'Graph Algorithms & Traversal Techniques',
          desc: 'Adjacency lists, Breadth-First Search (BFS), Depth-First Search (DFS), and topological sorting.',
          topics: [
            'Graph Representations & BFS Traversal',
            'DFS & Cycle Detection in Graphs',
            'Topological Sort & Dijkstra Shortest Path',
          ],
        },
        {
          title: 'Dynamic Programming & Advanced Coding Capstone',
          desc: 'Overlapping subproblems, 1D/2D memoization vs tabulation, and interview-grade problem solving.',
          topics: [
            'Memoization vs Tabulation Paradigms',
            '1D DP (Fibonacci, House Robber)',
            '2D DP (Knapsack, Grid Paths) & Synthesis',
          ],
        },
      ],
    }
  }

  // 6. Android & Mobile Software Development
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
      domain: isAndroid ? 'Android & Mobile Software Development' : 'Mobile Software Development',
      category: 'PROGRAMMING',
      subject: goal,
      phases: [
        'Phase 1: Kotlin Syntax, Object-Oriented Principles & Modern UI Frameworks',
        'Phase 2: Android Component Lifecycle, ViewModels & State Management',
        'Phase 3: Asynchronous Coroutines, REST APIs & Local Database Storage',
        'Phase 4: Testing, Performance Profiling & Google Play Production Deployment',
      ],
      activityTone: 'CODING',
      sampleModules: [
        {
          title: 'Kotlin Fundamentals, Null Safety & Idiomatic Syntax',
          desc: 'Variables, null-safe operators, lambdas, data classes, extension functions, and collections in Kotlin.',
          topics: [
            'Kotlin Syntax & Null Safety Operators',
            'Data Classes & Extension Functions',
            'Lambdas, Higher-Order & Scope Functions',
          ],
        },
        {
          title: 'Android Studio, Gradle & Jetpack Compose Fundamentals',
          desc: 'IDE tooling, Gradle build scripts, declarative UI architecture, Composable functions, and modifiers.',
          topics: [
            'Android Studio IDE & Gradle Build System',
            'Declarative Composables & UI Modifiers',
            'Material Design 3 Layouts & Theming',
          ],
        },
        {
          title: 'Component Lifecycle, ViewModels & StateFlow Management',
          desc: 'Activity lifecycle states, ViewModel state holders, mutable state observation, and surviving configuration changes.',
          topics: [
            'Activity & Fragment Lifecycle Events',
            'ViewModel Architecture & State Holders',
            'StateFlow, SharedFlow & UI State Hoisting',
          ],
        },
        {
          title: 'Jetpack Navigation, Backstack & Screen Transitions',
          desc: 'Single-activity navigation architecture, type-safe arguments, nested navigation graphs, and deep links.',
          topics: [
            'Navigation Graph Setup & NavHost',
            'Type-Safe Route Arguments',
            'Backstack Management & Custom Transitions',
          ],
        },
        {
          title: 'Local Data Persistence with Room Database & DataStore',
          desc: 'SQLite abstraction with Room, Entities, DAOs, asynchronous flow queries, database migrations, and DataStore.',
          topics: [
            'Room Entities, DAOs & TypeConverters',
            'Reactive Flow Database Queries & Migrations',
            'Proto & Preferences DataStore',
          ],
        },
        {
          title: 'REST API Integration, Retrofit & Serialization',
          desc: 'HTTP client architecture, Retrofit service interfaces, OkHttp interceptors, error handling, and JSON serialization.',
          topics: [
            'Retrofit Service Interfaces & HTTP Operations',
            'OkHttp Client & Network Interceptors',
            'Kotlinx Serialization & Error Handling',
          ],
        },
        {
          title: 'Kotlin Coroutines, Dispatchers & Structured Concurrency',
          desc: 'Coroutine scopes, Dispatchers.IO vs Main, async/await, structured cancellation, and reactive Flow transformations.',
          topics: [
            'Coroutine Builders & Dispatchers Switching',
            'Structured Concurrency & Job Cancellation',
            'Reactive Flow Operators (map, filter, combine)',
          ],
        },
        {
          title: 'Dependency Injection with Dagger Hilt',
          desc: 'Inversion of control, @HiltAndroidApp, dependency modules, providing singleton services, and ViewModel injection.',
          topics: [
            'Hilt Architecture & Component Lifecycles',
            'Hilt Modules, Providers & Bindings',
            'ViewModel & Repository Injection',
          ],
        },
        {
          title: 'Background Work Processing with WorkManager',
          desc: 'Asynchronous workers, device battery constraints, periodic tasks, system notifications, and foreground services.',
          topics: [
            'OneTime & Periodic WorkRequests',
            'Execution Constraints & Exponential Backoff',
            'System Notification Channels & Deep Links',
          ],
        },
        {
          title: 'Unit Testing, MockK & Compose UI Testing',
          desc: 'Unit testing ViewModels, mocking repositories with MockK, coroutines TestDispatcher, and Compose UI tests.',
          topics: [
            'ViewModel Unit Testing with MockK',
            'Testing Coroutines with TestDispatcher',
            'Compose UI Testing & Interaction Assertions',
          ],
        },
        {
          title: 'Production Architecture, Security & Play Store Release',
          desc: 'Clean Architecture with MVI/MVVM, ProGuard/R8 code shrinking, App Bundles (AAB), and Google Play Console release.',
          topics: [
            'Clean Architecture & Multi-Module Patterns',
            'R8/ProGuard Obfuscation & Security Best Practices',
            'App Bundle Generation & Google Play Deployment',
          ],
        },
      ],
    }
  }

  // 7. Java Programming
  if (lower.includes('java') && !lower.includes('javascript')) {
    return {
      domain: 'Java Software Engineering',
      category: 'PROGRAMMING',
      subject: goal,
      phases: [
        'Phase 1: Java Syntax, Primitives & Control Flow',
        'Phase 2: Object-Oriented Design, Inheritance & Interfaces',
        'Phase 3: Collections Framework, Generics & Streams API',
        'Phase 4: Exception Handling, Concurrency & Enterprise Project',
      ],
      activityTone: 'CODING',
      sampleModules: [
        {
          title: 'Java Fundamentals, Syntax & Memory Primitives',
          desc: 'JVM/JDK architecture, primitive data types, variable scopes, operators, and console I/O in Java.',
          topics: [
            'Java Runtime (JVM/JDK) & Program Structure',
            'Primitive Data Types & Type Casting',
            'Variables, Operators & Console I/O',
          ],
        },
        {
          title: 'Control Flow, Methods & Array Mechanics',
          desc: 'Branching (if/switch), loops (for/while), method signatures, pass-by-value, and array operations.',
          topics: [
            'Branching with If/Else & Switch',
            'Loop Constructs & Break/Continue',
            'Methods, Parameters & 1D/2D Arrays',
          ],
        },
        {
          title: 'Object-Oriented Programming: Classes & Objects',
          desc: 'Encapsulation, constructors, the this keyword, access modifiers, and static vs instance members.',
          topics: [
            'Class Design & Object Instantiation',
            'Encapsulation & Access Modifiers',
            'Constructors & Static Context',
          ],
        },
        {
          title: 'Inheritance, Polymorphism & Interface Contracts',
          desc: 'Superclasses, method overriding with @Override, abstract classes, and multiple interface implementation.',
          topics: [
            'Inheritance & super Method Calls',
            'Dynamic Method Dispatch & Polymorphism',
            'Abstract Classes vs Interface Contracts',
          ],
        },
        {
          title: 'Java Collections Framework, Generics & Streams',
          desc: 'ArrayList, HashSet, HashMap, generic type constraints, lambda expressions, and functional Stream pipelines.',
          topics: [
            'Lists, Sets & Maps in Collections API',
            'Generic Type Parameters & Wildcards',
            'Lambda Expressions & Stream API Pipelines',
          ],
        },
        {
          title: 'Exception Handling, Concurrency & Production Project',
          desc: 'Try-catch-finally, checked vs unchecked exceptions, multithreading executors, and enterprise software project.',
          topics: [
            'Checked vs Runtime Exceptions',
            'Multithreading & Executor Framework',
            'Production-Ready Java Capstone Project',
          ],
        },
      ],
    }
  }

  // 7. Neural Networks & Deep Learning
  if (lower.includes('neural') || lower.includes('deep learning')) {
    return {
      domain: 'Artificial Intelligence & Deep Learning',
      category: 'AI_MACHINE_LEARNING',
      subject: goal,
      phases: [
        'Phase 1: Mathematical Foundations & Artificial Neurons',
        'Phase 2: Multi-Layer Perceptrons & Forward/Backward Propagation',
        'Phase 3: Optimization, Regularization & Hyperparameter Tuning',
        'Phase 4: Modern Deep Architectures, Vision/NLP & Production Synthesis',
      ],
      activityTone: 'CODING',
      sampleModules: [
        {
          title: 'Mathematical Foundations & The Artificial Neuron',
          desc: 'Vector transformations, matrix products, partial derivatives, weights, biases, and perceptron decision boundaries.',
          topics: [
            'Linear Algebra & Gradient Calculus',
            'Artificial Neurons & Perceptron Architecture',
            'Linear Decision Boundaries & Activation Functions',
          ],
        },
        {
          title: 'Activation Functions & Forward Propagation',
          desc: 'Sigmoid, Tanh, ReLU, Softmax, hidden layer matrix transformations, and forward computation graphs.',
          topics: [
            'Non-Linear Activations (ReLU, Softmax)',
            'Multi-Layer Perceptron Architecture',
            'Forward Pass Batch Tensor Operations',
          ],
        },
        {
          title: 'Loss Landscapes & Gradient Descent Optimization',
          desc: 'Mean Squared Error, Cross-Entropy loss surfaces, Batch vs Stochastic Gradient Descent, and learning rates.',
          topics: [
            'Objective Loss Functions (MSE, Cross-Entropy)',
            'Cost Surface Landscapes',
            'Stochastic & Mini-Batch Gradient Descent',
          ],
        },
        {
          title: 'Backpropagation & Computational Graphs',
          desc: 'Algorithmic chain rule decomposition, calculating layer gradients, and recursive weight updates.',
          topics: [
            'Chain Rule Decomposition',
            'Computing Weight & Bias Gradients',
            'Backward Pass Computational Flow',
          ],
        },
        {
          title: 'Advanced Optimizers & Regularization Techniques',
          desc: 'Momentum, Adam optimizer, L1/L2 weight decay, Dropout layers, and mitigating overfitting.',
          topics: [
            'Momentum & Adam Adaptive Optimizers',
            'L1/L2 Weight Decay & Dropout Layers',
            'Early Stopping & Learning Rate Schedules',
          ],
        },
        {
          title: 'Deep Learning Architectures & End-to-End Capstone',
          desc: 'Convolutional feature extractors, sequence modeling, attention mechanisms, and complete neural network project.',
          topics: [
            'Convolutional & Transformer Fundamentals',
            'Model Training, Validation & Checkpointing',
            'End-to-End Deep Learning Training Capstone',
          ],
        },
      ],
    }
  }

  // 8. RAG (Retrieval-Augmented Generation), Generative AI & LLM Systems Engineering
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
      domain: 'RAG & Generative AI Systems Engineering',
      category: 'PROGRAMMING',
      subject: goal,
      phases: [
        'Phase 1: Python AI Ecosystem, LLM APIs & Vector Embedding Mathematical Foundations',
        'Phase 2: Vector Databases, Document Parsing & Hybrid Retrieval Architectures',
        'Phase 3: Re-Ranking, Orchestration Frameworks (LangChain/LlamaIndex) & Agentic RAG',
        'Phase 4: Evaluation Metrics (Ragas), Hallucination Audits & Production Deployment',
      ],
      activityTone: 'CODING',
      sampleModules: [
        {
          title: 'Python for AI Engineering, Typing & Async Pipelines',
          desc: 'Modern Python paradigms for LLM pipelines: Pydantic v2 schemas, AsyncIO concurrency, HTTPX, and structured configuration.',
          topics: [
            'Pydantic v2 Models & Schema Validation',
            'AsyncIO Concurrency & Non-blocking I/O',
            'HTTPX Streaming & Error Resilience',
          ],
        },
        {
          title: 'LLM Foundations, Prompt Engineering & Structured Outputs',
          desc: 'OpenAI, Anthropic and Gemini SDKs, temperature dynamics, few-shot prompting, JSON schema mode, and function calling.',
          topics: [
            'Modern LLM API Architecture & Parameters',
            'System Prompt Design & Few-Shot In-Context Learning',
            'Function Calling & Guaranteed JSON Output',
          ],
        },
        {
          title: 'Vector Embeddings & High-Dimensional Similarity Math',
          desc: 'Dense vector representations, embedding models, cosine similarity, Euclidean distance, dot products, and tokenization.',
          topics: [
            'Dense Embeddings & Representation Space',
            'Cosine Similarity vs Dot Product Mathematics',
            'Embedding Model Selection & Tradeoffs (OpenAI vs Open Source)',
          ],
        },
        {
          title: 'Vector Databases, Indexing Algorithms & pgvector',
          desc: 'Persistent vector indexing, HNSW vs IVFFlat graphs, similarity search queries, filtering, and PostgreSQL pgvector setup.',
          topics: [
            'Vector DB Architecture (pgvector, Qdrant, Pinecone)',
            'HNSW (Hierarchical Navigable Small World) Indexing',
            'Metadata Filtering & Query Scoping',
          ],
        },
        {
          title: 'Document Ingestion, Parsing & Semantic Chunking',
          desc: 'Parsing unstructured PDFs, markdown, HTML, chunking strategies (fixed, recursive, semantic, sentence-window), and overlap.',
          topics: [
            'Document Parsing (PyPDF, LlamaParse, Unstructured)',
            'Recursive Character vs Semantic Chunking Strategies',
            'Chunk Overlap, Metadata Extraction & Token Boundaries',
          ],
        },
        {
          title: 'Advanced Retrieval, Multi-Query & HyDE Strategies',
          desc: 'Query transformation techniques: hypothetical document embeddings (HyDE), sub-query decomposition, and step-back prompting.',
          topics: [
            'HyDE (Hypothetical Document Embeddings)',
            'Multi-Query Expansion & Sub-Question Decomposition',
            'Query Routing & Intent Classification',
          ],
        },
        {
          title: 'Re-Ranking Models & Hybrid Search (Dense + Sparse BM25)',
          desc: 'Combining keyword search (BM25) with semantic search using Reciprocal Rank Fusion (RRF) and Cross-Encoder re-rankers.',
          topics: [
            'Hybrid Search: BM25 Lexical + Dense Vector Fusion',
            'Reciprocal Rank Fusion (RRF) Scoring Algorithm',
            'Cross-Encoder Re-Ranking (Cohere Rerank, BGE-Reranker)',
          ],
        },
        {
          title: 'RAG Orchestration Frameworks (LangChain & LlamaIndex)',
          desc: 'Building scalable retrieval pipelines using LangChain LCEL and LlamaIndex Query Engines, retrievers, and response synthesizers.',
          topics: [
            'LangChain Expression Language (LCEL) Pipelines',
            'LlamaIndex Query Engines & Node Parsers',
            'Context Window Packing & Prompt Assembly',
          ],
        },
        {
          title: 'Agentic RAG, Tool Calling & Self-Corrective Retrieval',
          desc: 'Autonomous agent loops (ReAct), multi-document routing, SQL/API tool use, Corrective RAG (CRAG), and self-reflection.',
          topics: [
            'ReAct Agent Loops & Tool Execution',
            'Corrective RAG (CRAG) & Document Relevance Filtering',
            'Self-RAG: Reflection & Iterative Query Refinement',
          ],
        },
        {
          title: 'RAG Evaluation, Hallucination Auditing & Tracing',
          desc: 'Automated evaluation with Ragas (Faithfulness, Answer Relevance, Context Recall), TruLens, and LangSmith observability tracing.',
          topics: [
            'Ragas Metrics: Faithfulness, Answer Relevance, Context Precision',
            'Hallucination Detection & Groundedness Audits',
            'Tracing, Latency Profiling & Token Cost Tracking with LangSmith',
          ],
        },
        {
          title: 'Production Deployment, Semantic Caching & Streaming',
          desc: 'FastAPI microservices, streaming responses via Server-Sent Events (SSE), Redis semantic cache, Dockerization, and cloud release.',
          topics: [
            'FastAPI Asynchronous Endpoint & SSE Streaming',
            'Redis Semantic Vector Caching',
            'Docker Containerization, Security & Production CI/CD',
          ],
        },
      ],
    }
  }

  // 9. General / Novel Goals (Robust 10-Module Pedagogical Progression)
  const cleanGoal = goal.replace(/^(learn|master|study|become a pro at)\s+/i, '').trim()
  return {
    domain: `${cleanGoal} Mastery`,
    category: 'GENERAL_DOMAIN',
    subject: goal,
    phases: [
      `Phase 1: ${cleanGoal} Foundations, Core Principles & Primary Concepts`,
      `Phase 2: Methodical Techniques, Essential Tools & Practical Execution`,
      `Phase 3: Advanced Competencies, Deep Analysis & Refinement`,
      `Phase 4: Integrated Mastery, Capstone Project & Portfolio Review`,
    ],
    activityTone: 'CONCEPTUAL',
    sampleModules: [
      {
        title: `${cleanGoal} Foundations, Terminology & Mental Models`,
        desc: `Core mental models, primary definitions, historical context, and foundational architecture for ${cleanGoal}.`,
        topics: [
          `Introduction & Mental Models of ${cleanGoal}`,
          `Primary Terminology & Conceptual Frameworks`,
          `Foundational Axioms & Key Principles`,
        ],
      },
      {
        title: `${cleanGoal} Tooling, Environment Setup & Baseline Standards`,
        desc: `Standard tools, workspaces, environments, methodologies, and preparation standards for ${cleanGoal}.`,
        topics: [
          `Essential Tools, Packages & Environment Setup`,
          `Configuration & Baseline Workflow Standards`,
          `Diagnostic Verification of Development Setup`,
        ],
      },
      {
        title: `Core Operational Mechanics & Execution Workflows`,
        desc: `Step-by-step techniques, fundamental operational procedures, and structured implementation drills.`,
        topics: [
          `Fundamental Operational Procedures`,
          `Technique Drills & Initial Hands-On Execution`,
          `Constraint Management & Avoiding Common Pitfalls`,
        ],
      },
      {
        title: `Structured Practice & Applied Problem Solving`,
        desc: `Applying foundational methods to realistic problem scenarios and building operational muscle memory.`,
        topics: [
          `Applied Problem Solving in ${cleanGoal}`,
          `Scenario-Based Implementation Challenges`,
          `Procedural Fluency & Error Diagnosis`,
        ],
      },
      {
        title: `Architectural Patterns & Modular Component Design`,
        desc: `Designing robust structures, separation of concerns, and reusable modules calibrated for ${cleanGoal}.`,
        topics: [
          `Component Decomposition & Architecture`,
          `State Management & Information Flow`,
          `Design Patterns & Idiomatic Conventions`,
        ],
      },
      {
        title: `Intermediate Integration, Data Flow & System Interactions`,
        desc: `Connecting modular subsystems, managing external inputs, and synchronizing processing pipelines.`,
        topics: [
          `Integration Protocols & External Interfaces`,
          `Data Flow Validation & Transformation`,
          `Handling Asynchronous Events & Latency`,
        ],
      },
      {
        title: `Advanced Nuances, Edge-Case Handling & Diagnostic Review`,
        desc: `Intricate subtleties, edge cases, failure mode analysis, and high-precision execution in ${cleanGoal}.`,
        topics: [
          `Advanced Deep-Dive Analysis`,
          `Edge-Case Identification & Failure Recovery`,
          `Defensive Architecture & Resilient Mechanics`,
        ],
      },
      {
        title: `Performance Optimization, Profiling & Refactoring`,
        desc: `Benchmarking, bottleneck profiling, memory/compute optimization, and clean code refactoring.`,
        topics: [
          `Benchmarking & Quantitative Profiling`,
          `Bottleneck Elimination & Streamlining`,
          `Clean Refactoring & Maintenance Standards`,
        ],
      },
      {
        title: `Testing, Verification & Quality Assurance`,
        desc: `Automated test strategies, boundary assertions, regression prevention, and validation frameworks.`,
        topics: [
          `Automated Verification & Test Suites`,
          `Boundary Value & Stress Testing`,
          `Continuous Quality Verification & Audit`,
        ],
      },
      {
        title: `Production Synthesis, Capstone Milestone & Portfolio Showcase`,
        desc: `Synthesizing all acquired competencies into an end-to-end, production-ready capstone milestone.`,
        topics: [
          `Capstone Project Architecture & Specification`,
          `End-to-End Implementation & Quality Validation`,
          `Final Deployment, Documentation & Portfolio Showcase`,
        ],
      },
    ],
  }
}
