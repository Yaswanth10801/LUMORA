export interface SeedSkillItem {
  slug: string
  name: string
  description: string
  domain: string
  subject: string
  skillType: 'CONCEPT' | 'SKILL' | 'TOOL' | 'SUBSKILL'
  difficulty: number
  estimatedMinutes: number
  learningObjectives: string[]
  prerequisiteSlugs: string[]
  buildsOnSlugs?: string[]
  relatedSlugs?: string[]
}

export const COMPREHENSIVE_KNOWLEDGE_GRAPH_SEEDS: SeedSkillItem[] = [
  // ── 1. Computer Science & Python Programming ──────────────────────────
  {
    slug: 'python-programming-basics',
    name: 'Programming Basics & Variables',
    description:
      'Core concepts of variables, data types, memory assignment, and basic arithmetic in Python.',
    domain: 'Computer Science',
    subject: 'Python',
    skillType: 'CONCEPT',
    difficulty: 1,
    estimatedMinutes: 30,
    learningObjectives: [
      'Understand variable assignment and dynamic typing',
      'Manipulate numbers, strings, and booleans',
      'Perform basic arithmetic and logical operations',
    ],
    prerequisiteSlugs: [],
  },
  {
    slug: 'python-control-flow',
    name: 'Conditional Statements & Control Flow',
    description: 'Branching logic using if, elif, else statements and truthy/falsy evaluation.',
    domain: 'Computer Science',
    subject: 'Python',
    skillType: 'SKILL',
    difficulty: 1,
    estimatedMinutes: 35,
    learningObjectives: [
      'Master nested branching with if-elif-else',
      'Evaluate truthiness of data structures',
      'Write safe conditional guards',
    ],
    prerequisiteSlugs: ['python-programming-basics'],
  },
  {
    slug: 'python-loops',
    name: 'Iteration & Loops',
    description:
      'Iterating sequences with for loops, while loops, range generators, and break/continue statements.',
    domain: 'Computer Science',
    subject: 'Python',
    skillType: 'SKILL',
    difficulty: 2,
    estimatedMinutes: 40,
    learningObjectives: [
      'Iterate over lists, tuples, and dictionaries',
      'Use while loops with loop invariants',
      'Prevent infinite loops and handle break/continue flow',
    ],
    prerequisiteSlugs: ['python-control-flow'],
  },
  {
    slug: 'python-functions',
    name: 'Functions & Scope',
    description:
      'Function definitions, positional & keyword arguments, return values, and lexical scope.',
    domain: 'Computer Science',
    subject: 'Python',
    skillType: 'CONCEPT',
    difficulty: 2,
    estimatedMinutes: 45,
    learningObjectives: [
      'Define pure and reusable functions',
      'Understand *args, **kwargs, and default parameters',
      'Master local vs global scoping rules and closures',
    ],
    prerequisiteSlugs: ['python-loops'],
  },
  {
    slug: 'python-data-structures',
    name: 'Built-in Collections (Lists, Dicts, Sets)',
    description:
      'Using dynamic arrays, hash tables, and set theory structures efficiently in Python.',
    domain: 'Computer Science',
    subject: 'Data Structures',
    skillType: 'SKILL',
    difficulty: 2,
    estimatedMinutes: 45,
    learningObjectives: [
      'Analyze amortized O(1) list and dictionary operations',
      'Implement list and dictionary comprehensions',
      'Perform O(1) membership tests with sets',
    ],
    prerequisiteSlugs: ['python-functions'],
  },
  {
    slug: 'python-recursion',
    name: 'Recursion & Call Stacks',
    description: 'Base cases, recursive calls, call stack frames, and recursion depth limits.',
    domain: 'Computer Science',
    subject: 'Algorithms',
    skillType: 'CONCEPT',
    difficulty: 3,
    estimatedMinutes: 50,
    learningObjectives: [
      'Identify base cases and recurrence relations',
      'Trace call stack execution and stack overflow limits',
      'Convert recursive problems to iterative solutions',
    ],
    prerequisiteSlugs: ['python-functions', 'python-data-structures'],
    buildsOnSlugs: ['python-functions'],
  },
  {
    slug: 'python-oop',
    name: 'Object-Oriented Programming (OOP)',
    description:
      'Classes, instances, constructors, encapsulation, inheritance, and magic dunder methods.',
    domain: 'Computer Science',
    subject: 'Python',
    skillType: 'SKILL',
    difficulty: 3,
    estimatedMinutes: 60,
    learningObjectives: [
      'Define custom classes with __init__ constructors',
      'Implement single and multiple inheritance hierarchies',
      'Use encapsulation and property decorators',
    ],
    prerequisiteSlugs: ['python-functions', 'python-data-structures'],
  },

  // ── 2. Mathematics for Machine Learning ───────────────────────────────
  {
    slug: 'math-linear-algebra',
    name: 'Linear Algebra (Vectors & Matrices)',
    description:
      'Vector spaces, dot products, matrix multiplications, determinants, eigenvalues, and rank.',
    domain: 'Mathematics',
    subject: 'Linear Algebra',
    skillType: 'CONCEPT',
    difficulty: 2,
    estimatedMinutes: 60,
    learningObjectives: [
      'Compute vector dot products and cosine similarity',
      'Perform matrix transformations and multiplications',
      'Understand eigenvalues and eigenvector decomposition',
    ],
    prerequisiteSlugs: [],
  },
  {
    slug: 'math-probability-statistics',
    name: 'Probability & Statistics for AI',
    description:
      'Probability distributions, Bayes theorem, expected value, variance, and hypothesis testing.',
    domain: 'Mathematics',
    subject: 'Statistics',
    skillType: 'CONCEPT',
    difficulty: 2,
    estimatedMinutes: 50,
    learningObjectives: [
      'Calculate conditional probabilities using Bayes Theorem',
      'Analyze Gaussian, Bernoulli, and Poisson distributions',
      'Compute mean, variance, covariance, and standard error',
    ],
    prerequisiteSlugs: [],
  },
  {
    slug: 'math-multivariate-calculus',
    name: 'Calculus & Gradient Descent',
    description:
      'Partial derivatives, gradients, the Jacobian, Hessian, and gradient descent optimization.',
    domain: 'Mathematics',
    subject: 'Calculus',
    skillType: 'CONCEPT',
    difficulty: 3,
    estimatedMinutes: 55,
    learningObjectives: [
      'Compute partial derivatives and gradient vectors',
      'Understand directional derivatives and steepest descent',
      'Derive gradient descent update rules',
    ],
    prerequisiteSlugs: ['math-linear-algebra'],
  },

  // ── 3. Machine Learning & Deep Learning ────────────────────────────────
  {
    slug: 'ml-foundations',
    name: 'Machine Learning Foundations',
    description:
      'Supervised vs unsupervised learning, loss functions, training/test splits, and bias-variance tradeoff.',
    domain: 'AI Engineering',
    subject: 'Machine Learning',
    skillType: 'CONCEPT',
    difficulty: 2,
    estimatedMinutes: 60,
    learningObjectives: [
      'Differentiate classification, regression, and clustering',
      'Implement train/val/test splits and cross-validation',
      'Diagnose overfitting and underfitting via learning curves',
    ],
    prerequisiteSlugs: [
      'python-data-structures',
      'math-linear-algebra',
      'math-probability-statistics',
    ],
  },
  {
    slug: 'ml-supervised-algorithms',
    name: 'Supervised Algorithms & Scikit-Learn',
    description:
      'Linear regression, logistic regression, decision trees, random forests, and SVMs.',
    domain: 'AI Engineering',
    subject: 'Machine Learning',
    skillType: 'SKILL',
    difficulty: 3,
    estimatedMinutes: 65,
    learningObjectives: [
      'Fit and evaluate regression and classification pipelines',
      'Tune hyperparameters using grid search and random search',
      'Evaluate precision, recall, F1-score, and ROC-AUC curves',
    ],
    prerequisiteSlugs: ['ml-foundations', 'math-multivariate-calculus'],
  },
  {
    slug: 'dl-neural-networks',
    name: 'Deep Learning & Neural Networks',
    description:
      'Perceptrons, multi-layer feedforward networks, activation functions, and backpropagation.',
    domain: 'AI Engineering',
    subject: 'Deep Learning',
    skillType: 'CONCEPT',
    difficulty: 3,
    estimatedMinutes: 75,
    learningObjectives: [
      'Understand forward propagation and matrix activations (ReLU, Sigmoid, Softmax)',
      'Derive the chain rule in backpropagation',
      'Prevent vanishing and exploding gradients with initialization and normalization',
    ],
    prerequisiteSlugs: ['ml-supervised-algorithms', 'math-multivariate-calculus'],
  },
  {
    slug: 'dl-pytorch-framework',
    name: 'PyTorch Deep Learning Framework',
    description:
      'Tensors, Autograd automatic differentiation, nn.Module architectures, and training loops.',
    domain: 'AI Engineering',
    subject: 'Deep Learning',
    skillType: 'TOOL',
    difficulty: 3,
    estimatedMinutes: 70,
    learningObjectives: [
      'Build custom neural network models with torch.nn.Module',
      'Write clean, GPU-accelerated training and evaluation loops',
      'Save, serialize, and load PyTorch model weights',
    ],
    prerequisiteSlugs: ['dl-neural-networks'],
  },

  // ── 4. Generative AI, LLMs, RAG & Agents ──────────────────────────────
  {
    slug: 'ai-embeddings-vector-search',
    name: 'Vector Embeddings & Semantic Search',
    description:
      'Dense vector representations, embedding models, cosine distance, and HNSW vector databases.',
    domain: 'AI Engineering',
    subject: 'LLMs & RAG',
    skillType: 'CONCEPT',
    difficulty: 3,
    estimatedMinutes: 50,
    learningObjectives: [
      'Generate text embeddings using OpenAI, Cohere, or Hugging Face',
      'Calculate cosine distance and dot-product similarities',
      'Index and query high-dimensional vectors in Pgvector/Qdrant',
    ],
    prerequisiteSlugs: ['math-linear-algebra', 'python-functions'],
  },
  {
    slug: 'ai-transformers-architecture',
    name: 'Transformer Architecture & Attention',
    description:
      'Self-attention mechanism, multi-head attention, positional encodings, and encoder-decoder topologies.',
    domain: 'AI Engineering',
    subject: 'LLMs & RAG',
    skillType: 'CONCEPT',
    difficulty: 4,
    estimatedMinutes: 90,
    learningObjectives: [
      'Deconstruct Scaled Dot-Product Attention (Q, K, V matrices)',
      'Understand rotary positional encodings (RoPE) and causal masking',
      'Analyze context window limits, KV caching, and tokenization',
    ],
    prerequisiteSlugs: ['dl-pytorch-framework', 'ai-embeddings-vector-search'],
  },
  {
    slug: 'ai-rag-pipeline',
    name: 'Retrieval-Augmented Generation (RAG)',
    description:
      'Document ingestion, chunking strategies, hybrid search (BM25 + vector), context assembly, and hallucinations.',
    domain: 'AI Engineering',
    subject: 'LLMs & RAG',
    skillType: 'SKILL',
    difficulty: 4,
    estimatedMinutes: 75,
    learningObjectives: [
      'Implement recursive chunking and semantic windowing',
      'Build hybrid keyword + vector reciprocal rank fusion (RRF)',
      'Ground LLM responses with exact source citations and guardrails',
    ],
    prerequisiteSlugs: ['ai-transformers-architecture', 'ai-embeddings-vector-search'],
    buildsOnSlugs: ['ai-embeddings-vector-search'],
  },
  {
    slug: 'ai-agents-tool-use',
    name: 'Autonomous AI Agents & Tool Calling',
    description:
      'ReAct loops, function calling, planning agents, scratchpads, and human-in-the-loop validation.',
    domain: 'AI Engineering',
    subject: 'LLMs & RAG',
    skillType: 'SKILL',
    difficulty: 4,
    estimatedMinutes: 80,
    learningObjectives: [
      'Implement ReAct (Reason + Act) loop architectures',
      'Define strict JSON schema tools and handle execution feedback',
      'Design multi-agent handoffs and persistent task memory',
    ],
    prerequisiteSlugs: ['ai-rag-pipeline'],
  },
  {
    slug: 'ai-deployment-inference',
    name: 'LLM Deployment, vLLM & Serving',
    description:
      'Quantization (AWQ, GGUF), continuous batching, streaming SSE, and low-latency API serving.',
    domain: 'AI Engineering',
    subject: 'AI Deployment',
    skillType: 'TOOL',
    difficulty: 4,
    estimatedMinutes: 65,
    learningObjectives: [
      'Serve models with vLLM / Ollama using PagedAttention',
      'Implement real-time server-sent events (SSE) token streaming',
      'Quantize models for high-throughput, low-VRAM edge inference',
    ],
    prerequisiteSlugs: ['ai-agents-tool-use'],
  },
]
