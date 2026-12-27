import {
  ArrowLeft,
  ArrowRight,
  Brain,
  Calendar,
  Check,
  CheckCircle2,
  ChevronDown,
  Clock,
  Compass,
  Layers,
  RotateCcw,
  Search,
  Sparkles,
  Target,
  X,
  Zap,
} from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'

import { api } from '../../lib/api'
import { roadmapService } from '../../services/roadmap.service'

import type { ApiRoadmap } from './roadmap/roadmapAdapter'

interface DiagnosticEvaluateResponse {
  updatedSkills?: { skillSlug: string; mastery: number }[]
  breakdown?: { skillSlug: string; isCorrect: boolean }[]
  scorePct?: number
  overallScorePct?: number
  totalQuestions?: number
  correctCount?: number
  skillCoveragePct?: number
  knowledgeBreakpoint?: DiagnosticResult['knowledgeBreakpoint']
  recommendedStartingPoint?: DiagnosticResult['recommendedStartingPoint']
  tierBreakdown?: DiagnosticResult['tierBreakdown']
  skills?: DiagnosticResult['skills']
}

type GeneratedRoadmapResponse = Omit<ApiRoadmap, 'modules'> & {
  modules?: ApiRoadmap['modules']
}

type WizardStep =
  | 'GOAL_SETUP'
  | 'KNOWLEDGE_MODE'
  | 'DIAGNOSTIC_QUIZ'
  | 'DIAGNOSTIC_RESULT'
  | 'SUMMARY'
  | 'GENERATING'

type TargetOutcome =
  | 'BEGINNER'
  | 'INTERMEDIATE'
  | 'ADVANCED'
  | 'JOB_READY'
  | 'EXAM_READY'
  | 'PROJECT_READY'

type KnowledgeMode = 'ASSESSMENT' | 'SELF_REPORTED' | 'BEGINNER'

interface DiagnosticQuestion {
  id: string
  skillSlug: string
  skillName: string
  prompt: string
  options: string[]
  difficulty: number
  level: 'FOUNDATION' | 'INTERMEDIATE' | 'ADVANCED'
  concept?: string
  questionType?: string
}

interface DiagnosticResult {
  scorePct: number
  overallScorePct: number
  totalQuestions: number
  correctCount: number
  skillCoveragePct: number
  knowledgeBreakpoint?: {
    tier: 'FOUNDATION' | 'INTERMEDIATE' | 'ADVANCED'
    skillSlug: string
    skillName: string
    rationale: string
  }
  recommendedStartingPoint?: {
    skillSlug: string
    skillName: string
    level: 'FOUNDATION' | 'INTERMEDIATE' | 'ADVANCED'
    rationale: string
  }
  tierBreakdown: {
    tier: 'FOUNDATION' | 'INTERMEDIATE' | 'ADVANCED'
    totalQuestions: number
    correctCount: number
    scorePct: number
    status: 'MASTERED' | 'STRONG' | 'DEVELOPING' | 'WEAK' | 'UNKNOWN'
  }[]
  skills: {
    skillSlug: string
    skillName: string
    level: 'FOUNDATION' | 'INTERMEDIATE' | 'ADVANCED'
    state: 'MASTERED' | 'STRONG' | 'DEVELOPING' | 'WEAK' | 'UNKNOWN' | 'MISSING'
    mastery: number
    confidence: 'LOW' | 'MEDIUM' | 'HIGH'
    assessed: boolean
    evidence?: string
  }[]
  masteredSkills: string[]
  gapSkills: string[]
}

const TARGET_OUTCOMES: {
  value: TargetOutcome
  label: string
  icon: string
  description: string
}[] = [
  {
    value: 'BEGINNER',
    label: 'Beginner Foundations',
    icon: '🌱',
    description: 'Master core principles, terminology, and fundamentals.',
  },
  {
    value: 'INTERMEDIATE',
    label: 'Intermediate Practitioner',
    icon: '⚡',
    description: 'Apply concepts to real-world tasks and common workflows.',
  },
  {
    value: 'ADVANCED',
    label: 'Advanced Mastery',
    icon: '🚀',
    description: 'Deep dive into internals, optimization, and edge cases.',
  },
  {
    value: 'JOB_READY',
    label: 'Job & Industry Ready',
    icon: '💼',
    description: 'Production best practices, testing, architecture & portfolio.',
  },
  {
    value: 'PROJECT_READY',
    label: 'Project Ready',
    icon: '🛠️',
    description: 'Build complete, deployable, end-to-end applications.',
  },
  {
    value: 'EXAM_READY',
    label: 'Exam & Certification',
    icon: '🎓',
    description: 'Rigorous theoretical coverage aligned with official syllabi.',
  },
]

const MOTIVATIONS = [
  'Career Transition / Job Search',
  'College / University Coursework',
  'Personal Project / Startup',
  'Certification / Professional Exam',
  'Skill Advancement at Current Job',
  'Personal Curiosity & Lifelong Learning',
]

const POPULAR_GOALS = [
  'Full Stack Web Development',
  'Python Data Science & Machine Learning',
  'Backend Engineering with Go & Distributed Systems',
  'DevOps, Docker & Cloud Architecture',
  'Mobile App Development with React Native',
]

interface StyledSliderProps {
  id: string
  label: string
  icon: ReactNode
  value: number
  unit: string
  min: number
  max: number
  step?: number
  presets: { label: string; value: number }[]
  onChange: (val: number) => void
}

function StyledSlider({
  id,
  label,
  icon,
  value,
  unit,
  min,
  max,
  step = 1,
  presets,
  onChange,
}: StyledSliderProps) {
  const pct = Math.min(100, Math.max(0, ((value - min) / (max - min)) * 100))

  return (
    <div className="roadmap-slider-card">
      <div className="roadmap-slider-card__head">
        <label htmlFor={id} className="roadmap-slider-card__label">
          {icon}
          <span>{label}</span>
        </label>
        <span className="roadmap-slider-card__value" aria-live="polite">
          {value} {unit}
        </span>
      </div>

      <div className="roadmap-range-slider">
        <input
          id={id}
          type="range"
          min={min}
          max={max}
          step={step}
          value={value}
          onChange={(e) => {
            onChange(Number(e.target.value))
          }}
          aria-label={label}
          aria-valuemin={min}
          aria-valuemax={max}
          aria-valuenow={value}
          aria-valuetext={`${String(value)} ${unit}`}
          className="roadmap-range-slider__input"
          style={{
            background: `linear-gradient(to right, rgb(var(--bg-brand-primary)) 0%, rgb(var(--ai-accent)) ${String(pct)}%, rgb(var(--bg-sunken)) ${String(pct)}%, rgb(var(--bg-sunken)) 100%)`,
          }}
        />

        <div className="roadmap-range-slider__presets">
          {presets.map((preset) => (
            <button
              key={preset.label}
              type="button"
              className="roadmap-preset-btn"
              onClick={() => {
                onChange(preset.value)
              }}
            >
              {preset.label}
            </button>
          ))}
        </div>
      </div>
    </div>
  )
}

function StepIndicator({ currentStep, hasTitle }: { currentStep: WizardStep; hasTitle: boolean }) {
  let activeIndex = 0
  if (currentStep === 'GOAL_SETUP') {
    activeIndex = hasTitle ? 1 : 0
  } else if (
    currentStep === 'KNOWLEDGE_MODE' ||
    currentStep === 'DIAGNOSTIC_QUIZ' ||
    currentStep === 'DIAGNOSTIC_RESULT'
  ) {
    activeIndex = 2
  } else {
    activeIndex = 3
  }

  const steps = [
    { num: '01', label: 'Goal' },
    { num: '02', label: 'Preferences' },
    { num: '03', label: 'Prior Knowledge' },
    { num: '04', label: 'Review Plan' },
  ]

  return (
    <nav className="roadmap-steps-nav" aria-label="Roadmap Creation Progress">
      {steps.map((st, idx) => {
        const isCompleted = idx < activeIndex
        const isActive = idx === activeIndex
        const stateClass = isActive
          ? 'roadmap-step-item--active'
          : isCompleted
            ? 'roadmap-step-item--completed'
            : ''

        return (
          <div key={st.num} style={{ display: 'flex', alignItems: 'center', flex: 1 }}>
            <div className={`roadmap-step-item ${stateClass}`}>
              <span className="roadmap-step-item__num">
                {isCompleted ? (
                  <Check style={{ width: '12px', height: '12px' }} aria-hidden="true" />
                ) : (
                  st.num
                )}
              </span>
              <span className="roadmap-step-item__label">{st.label}</span>
            </div>
            {idx < steps.length - 1 && <div className="roadmap-step-divider" aria-hidden="true" />}
          </div>
        )
      })}
    </nav>
  )
}

export function NewRoadmapPage() {
  const navigate = useNavigate()

  // Step 1: Goal Setup State
  const [searchParams] = useSearchParams()
  const [title, setTitle] = useState(() => searchParams.get('goal') ?? '')
  const [targetOutcome, setTargetOutcome] = useState<TargetOutcome>('JOB_READY')
  const [durationWeeks, setDurationWeeks] = useState(12)
  const [hoursPerWeek, setHoursPerWeek] = useState(10)
  const [motivation, setMotivation] = useState(MOTIVATIONS[0] ?? 'Career Transition')

  // Step 2: Knowledge Mode State
  const [knowledgeMode, setKnowledgeMode] = useState<KnowledgeMode>('ASSESSMENT')
  const [selfReportedKnowledge, setSelfReportedKnowledge] = useState('')

  // Step 3: Diagnostic Quiz State
  const [diagnosticId, setDiagnosticId] = useState<string>('')
  const [questions, setQuestions] = useState<DiagnosticQuestion[]>([])
  const [currentQuestionIdx, setCurrentQuestionIdx] = useState(0)
  const [selectedAnswers, setSelectedAnswers] = useState<Record<string, number>>({})
  const [isDiagnosticLoading, setIsDiagnosticLoading] = useState(false)
  const [diagnosticResult, setDiagnosticResult] = useState<DiagnosticResult | null>(null)

  // Overall Wizard State
  const [step, setStep] = useState<WizardStep>('GOAL_SETUP')
  const [errorMsg, setErrorMsg] = useState<string | null>(null)
  const [generationPhase, setGenerationPhase] = useState<string>('Initializing...')

  const totalBudgetHours = durationWeeks * hoursPerWeek

  // Start Diagnostic Quiz
  const handleStartDiagnostic = async () => {
    setIsDiagnosticLoading(true)
    setErrorMsg(null)
    setStep('DIAGNOSTIC_QUIZ')

    try {
      const response = await api.post<{
        diagnosticId: string
        goalTitle: string
        questions?: DiagnosticQuestion[]
      } | null>(
        'api/v1/goals/diagnostic',
        {
          goalTitle: title,
        },
        { timeoutMs: 45_000 },
      )

      if (response?.questions && response.questions.length > 0) {
        setDiagnosticId(response.diagnosticId)
        setQuestions(response.questions)
        setCurrentQuestionIdx(0)
        setSelectedAnswers({})
      } else {
        // Fallback questions if backend returns empty
        loadFallbackDiagnostic()
      }
    } catch (err) {
      console.warn('Diagnostic API unavailable, loading adaptive client questions:', err)
      loadFallbackDiagnostic()
    } finally {
      setIsDiagnosticLoading(false)
    }
  }

  const loadFallbackDiagnostic = () => {
    const cleanGoal = title.trim() || 'Software Development'
    const lower = cleanGoal.toLowerCase()
    const isJava = lower.includes('java')
    const isSql = lower.includes('sql') || lower.includes('data')
    const isPhoto = lower.includes('photo') || lower.includes('camera')
    const isAnatomy = lower.includes('anat') || lower.includes('med')

    let fallbackQuestions: DiagnosticQuestion[] = []

    if (isJava) {
      fallbackQuestions = [
        {
          id: 'diag-java-q1',
          skillSlug: 'java-syntax',
          skillName: 'Java Syntax & Data Types',
          level: 'FOUNDATION',
          difficulty: 1,
          questionType: 'CONCEPTUAL_MCQ',
          concept: 'Primitive vs Reference Memory',
          prompt:
            'In Java, how are primitive types (int, double) stored in memory compared to reference types (String, Object)?',
          options: [
            'Primitives are stored directly on the stack with their raw values, while references hold pointers to objects on the heap.',
            'Primitives and objects are stored identically in the heap with automatic garbage collection references.',
            'Primitives are always passed by reference, while objects are passed by value.',
            'Primitives require explicit constructor calls via the new keyword before use.',
          ],
        },
        {
          id: 'diag-java-q2',
          skillSlug: 'java-control-flow',
          skillName: 'Control Flow & Logic',
          level: 'FOUNDATION',
          difficulty: 2,
          questionType: 'CONCEPTUAL_MCQ',
          concept: 'Conditional Branches & Loop Invariants',
          prompt:
            'What is the primary difference between a while loop and a do-while loop in Java?',
          options: [
            'A do-while loop always executes its loop body at least once before testing the condition; a while loop checks the condition first.',
            'A while loop executes concurrently on background threads, whereas a do-while loop is single-threaded.',
            'A do-while loop cannot use break or continue statements.',
            'There is no operational difference; both are interchangeable in all circumstances.',
          ],
        },
        {
          id: 'diag-java-q3',
          skillSlug: 'java-methods',
          skillName: 'Methods & Modularization',
          level: 'INTERMEDIATE',
          difficulty: 3,
          questionType: 'APPLICATION',
          concept: 'Method Signatures & Overloading',
          prompt:
            'In Java, which change is sufficient to create a valid method overload within the same class?',
          options: [
            'Changing the number, types, or order of method parameters.',
            'Changing only the return type while keeping parameter types identical.',
            'Changing only the access modifier from public to private.',
            'Changing the names of parameter variables without changing their types.',
          ],
        },
        {
          id: 'diag-java-q4',
          skillSlug: 'java-collections',
          skillName: 'Collections Framework',
          level: 'INTERMEDIATE',
          difficulty: 3,
          questionType: 'APPLICATION',
          concept: 'HashMap vs List Lookups',
          prompt:
            'When implementing a high-throughput key-value lookup cache in Java, why is HashMap preferred over an ArrayList of pairs?',
          options: [
            'HashMap provides O(1) average lookup time via hashing, whereas ArrayList requires O(n) linear scans.',
            'ArrayList automatically prevents duplicate keys, whereas HashMap allows duplicates.',
            'HashMap consumes zero memory until filled.',
            'ArrayList is thread-safe by default, which introduces unacceptable lock contention.',
          ],
        },
        {
          id: 'diag-java-q5',
          skillSlug: 'java-oop',
          skillName: 'OOP & Polymorphism',
          level: 'ADVANCED',
          difficulty: 4,
          questionType: 'ERROR_IDENTIFICATION',
          concept: 'Inheritance & Subtype Polymorphism',
          prompt:
            'Why does violating the Liskov Substitution Principle (LSP) in an inheritance hierarchy cause production bugs in Java?',
          options: [
            'Subtypes that alter expected pre-conditions or invariants will break client code relying on the supertype contract.',
            'The JVM refuses to compile any class inheriting from an abstract class.',
            'Overriding a public method causes immediate memory leaks in the garbage collector.',
            'Subclasses in Java cannot define additional instance variables beyond their superclass.',
          ],
        },
        {
          id: 'diag-java-q6',
          skillSlug: 'java-concurrency',
          skillName: 'Concurrency & Streams',
          level: 'ADVANCED',
          difficulty: 5,
          questionType: 'APPLICATION',
          concept: 'Thread Safety & Synchronization',
          prompt:
            'What issue occurs when multiple Java threads mutate an un-synchronized shared variable without atomic wrappers or memory barriers?',
          options: [
            'Race conditions and stale memory reads due to CPU cache incoherence and lack of happens-before guarantees.',
            'The JVM halts immediately with an uncaught StackOverflowError.',
            'The thread priority automatically drops to background idle state.',
            'The variable is automatically converted into a thread-local singleton.',
          ],
        },
      ]
    } else if (isSql) {
      fallbackQuestions = [
        {
          id: 'diag-sql-q1',
          skillSlug: 'sql-select-basics',
          skillName: 'Relational Core & SELECT Basics',
          level: 'FOUNDATION',
          difficulty: 1,
          questionType: 'CONCEPTUAL_MCQ',
          concept: 'WHERE vs HAVING Clauses',
          prompt:
            'In SQL queries, what is the key difference between the WHERE clause and the HAVING clause?',
          options: [
            'WHERE filters rows before aggregation; HAVING filters grouped summary rows after GROUP BY.',
            'WHERE only filters text strings, while HAVING only filters integers.',
            'HAVING is evaluated before the FROM table join.',
            'WHERE requires an explicit index on all referenced columns.',
          ],
        },
        {
          id: 'diag-sql-q2',
          skillSlug: 'sql-filtering-sorting',
          skillName: 'Filtering & Sorting Predicates',
          level: 'FOUNDATION',
          difficulty: 2,
          questionType: 'CONCEPTUAL_MCQ',
          concept: 'NULL Handling & 3-Valued Logic',
          prompt: 'In SQL, what is the result of evaluating the condition "salary = NULL"?',
          options: [
            'It evaluates to UNKNOWN (false in WHERE clauses); you must use "salary IS NULL" instead.',
            'It evaluates to TRUE for all rows containing NULL.',
            'It throws a syntax error on every modern database engine.',
            'It matches empty strings ("").',
          ],
        },
        {
          id: 'diag-sql-q3',
          skillSlug: 'sql-aggregations',
          skillName: 'Aggregations & GROUP BY',
          level: 'INTERMEDIATE',
          difficulty: 3,
          questionType: 'APPLICATION',
          concept: 'Aggregation Grouping Constraints',
          prompt:
            'When using a GROUP BY department_id clause, which columns can be included in the SELECT list?',
          options: [
            'Columns included in the GROUP BY clause or columns enclosed within aggregate functions (SUM, AVG, COUNT).',
            'Any column in the table without restriction.',
            'Only primary key identity columns.',
            'Only columns indexed with unique B-Tree constraints.',
          ],
        },
        {
          id: 'diag-sql-q4',
          skillSlug: 'sql-joins',
          skillName: 'Multi-Table JOINs',
          level: 'INTERMEDIATE',
          difficulty: 3,
          questionType: 'APPLICATION',
          concept: 'LEFT OUTER JOIN vs INNER JOIN',
          prompt:
            'What occurs when querying users LEFT JOIN orders for a user who has zero orders?',
          options: [
            'The user row is returned with NULL values in the order columns.',
            'The user row is dropped completely from the output.',
            'The query crashes with an unhandled relational foreign key exception.',
            'A dummy synthetic order with zero values is generated.',
          ],
        },
        {
          id: 'diag-sql-q5',
          skillSlug: 'sql-subqueries-ctes',
          skillName: 'Subqueries & CTEs',
          level: 'ADVANCED',
          difficulty: 4,
          questionType: 'APPLICATION',
          concept: 'Common Table Expressions',
          prompt:
            'What is the primary architectural advantage of using Common Table Expressions (WITH cte AS (...)) over nested inline subqueries?',
          options: [
            'CTEs improve query modularity, readability, and allow recursive self-referential graph queries.',
            'CTEs permanently create indexed materialized tables on the database filesystem.',
            'CTEs bypass relational security permissions.',
            'CTEs disable query optimizer cost estimation.',
          ],
        },
        {
          id: 'diag-sql-q6',
          skillSlug: 'sql-window-functions',
          skillName: 'Window Functions & Analytics',
          level: 'ADVANCED',
          difficulty: 5,
          questionType: 'APPLICATION',
          concept: 'Analytical Partitioning',
          prompt:
            'What distinguishes ROW_NUMBER() OVER (PARTITION BY department ORDER BY salary DESC) from a standard GROUP BY?',
          options: [
            'Window functions compute analytical rankings across row partitions without collapsing individual rows into a single summary row.',
            'Window functions permanently lock the table during calculation.',
            'Window functions can only execute inside stored procedures.',
            'Window functions eliminate rows that do not rank in the top 3.',
          ],
        },
      ]
    } else if (isPhoto) {
      fallbackQuestions = [
        {
          id: 'diag-photo-q1',
          skillSlug: 'camera-optics',
          skillName: 'Camera Optics & Exposure Triangle',
          level: 'FOUNDATION',
          difficulty: 1,
          questionType: 'CONCEPTUAL_MCQ',
          concept: 'Aperture & Depth of Field',
          prompt:
            'In photography, what optical effect occurs when shooting at a wide aperture such as f/1.4 compared to f/16?',
          options: [
            'More light enters the sensor and the depth of field is shallow, producing background blur (bokeh).',
            'Less light enters the sensor and the entire frame from foreground to infinity is sharp.',
            'It introduces digital grain noise identical to high ISO.',
            'It changes the camera sensor aspect ratio.',
          ],
        },
        {
          id: 'diag-photo-q2',
          skillSlug: 'shutter-iso-mechanics',
          skillName: 'Shutter Speed & Sensor ISO',
          level: 'FOUNDATION',
          difficulty: 2,
          questionType: 'CONCEPTUAL_MCQ',
          concept: 'Motion Freeze vs Motion Blur',
          prompt:
            'To freeze rapid motion of a sprinting athlete without camera shake blur, which shutter speed is most appropriate?',
          options: [
            '1/1000th of a second or faster.',
            '1/15th of a second.',
            '1 full second with mirror lockup.',
            'B (Bulb) mode with manual release.',
          ],
        },
        {
          id: 'diag-photo-q3',
          skillSlug: 'composition-framing',
          skillName: 'Composition & Visual Weight',
          level: 'INTERMEDIATE',
          difficulty: 3,
          questionType: 'APPLICATION',
          concept: 'Rule of Thirds & Leading Lines',
          prompt:
            'How does placing a subject along grid intersections in the Rule of Thirds improve visual storytelling?',
          options: [
            'It creates natural visual tension and dynamism, drawing the viewer eye through the frame more effectively than dead-centering.',
            'It forces the camera sensor to expose only the center 10% of the image.',
            'It eliminates all optical lens distortion.',
            'It automatically sharpens out-of-focus background elements.',
          ],
        },
        {
          id: 'diag-photo-q4',
          skillSlug: 'lighting-direction',
          skillName: 'Creative Lighting & Contrast',
          level: 'INTERMEDIATE',
          difficulty: 3,
          questionType: 'SCENARIO_BASED',
          concept: 'Dynamic Range & Shadow Fill',
          prompt:
            'When capturing outdoor portraits under harsh midday sun, what is the best technique to eliminate dark eye socket shadows?',
          options: [
            'Using an overhead diffusion scrim or a reflector/fill flash to balance the scene contrast ratio.',
            'Increasing ISO to 3200 to overpower ambient sunlight.',
            'Closing down the aperture to f/22.',
            'Switching from a prime lens to an ultra-wide angle lens.',
          ],
        },
        {
          id: 'diag-photo-q5',
          skillSlug: 'raw-color-science',
          skillName: 'RAW Dynamic Range & Post-Processing',
          level: 'ADVANCED',
          difficulty: 4,
          questionType: 'APPLICATION',
          concept: 'Uncompressed Sensor Readout',
          prompt:
            'Why do professional photographers capture in uncompressed 14-bit RAW rather than 8-bit JPEG?',
          options: [
            'RAW preserves complete sensor dynamic range, enabling highlight recovery and white balance grading without banding.',
            'RAW files apply permanent noise reduction algorithms at capture.',
            'RAW images have smaller file sizes than JPEGs.',
            'RAW images bypass lens focal length characteristics.',
          ],
        },
        {
          id: 'diag-photo-q6',
          skillSlug: 'portfolio-mastery',
          skillName: 'Visual Storytelling & Capstone',
          level: 'ADVANCED',
          difficulty: 5,
          questionType: 'SCENARIO_BASED',
          concept: 'Curatorial Cohesion',
          prompt:
            'In developing a cohesive photographic exhibition or portfolio, what factor is most critical?',
          options: [
            'Consistent visual language, tonal palette, conceptual theme, and intentional sequencing across images.',
            'Using every available focal length from fisheye to 600mm telephoto in the same series.',
            'Applying conflicting HDR saturation filters to every picture.',
            'Shooting exclusively at maximum aperture regardless of subject.',
          ],
        },
      ]
    } else if (isAnatomy) {
      fallbackQuestions = [
        {
          id: 'diag-anat-q1',
          skillSlug: 'anatomical-planes',
          skillName: 'Anatomical Planes & Terminology',
          level: 'FOUNDATION',
          difficulty: 1,
          questionType: 'CONCEPTUAL_MCQ',
          concept: 'Spatial Sectioning',
          prompt:
            'Which anatomical plane divides the human body into anterior (front) and posterior (back) sections?',
          options: [
            'The Coronal (Frontal) Plane.',
            'The Sagittal (Median) Plane.',
            'The Transverse (Horizontal) Axial Plane.',
            'The Oblique Plane.',
          ],
        },
        {
          id: 'diag-anat-q2',
          skillSlug: 'tissue-histology',
          skillName: 'Histology & Tissue Types',
          level: 'FOUNDATION',
          difficulty: 2,
          questionType: 'CONCEPTUAL_MCQ',
          concept: 'Primary Tissue Classification',
          prompt:
            'Which of the following is NOT one of the four primary basic tissue types in the human body?',
          options: [
            'Vascular tissue (Blood is a specialized subtype of Connective tissue).',
            'Epithelial tissue.',
            'Connective tissue.',
            'Nervous tissue.',
          ],
        },
        {
          id: 'diag-anat-q3',
          skillSlug: 'skeletal-muscular',
          skillName: 'Skeletal & Muscular Biomechanics',
          level: 'INTERMEDIATE',
          difficulty: 3,
          questionType: 'APPLICATION',
          concept: 'Joint Classifications',
          prompt:
            'Which joint classification provides the greatest range of multi-axial movement in the human body?',
          options: [
            'Synovial ball-and-socket joints (e.g. glenohumeral and acetabulofemoral joints).',
            'Cartilaginous synchondroses.',
            'Fibrous suture joints.',
            'Gomphosis dentoalveolar syndesmoses.',
          ],
        },
        {
          id: 'diag-anat-q4',
          skillSlug: 'cardiovascular-system',
          skillName: 'Cardiovascular Hemodynamics',
          level: 'INTERMEDIATE',
          difficulty: 3,
          questionType: 'APPLICATION',
          concept: 'Cardiac Cycle & Valve Mechanics',
          prompt: 'During ventricular systole, what is the mechanical state of the cardiac valves?',
          options: [
            'AV valves (mitral and tricuspid) close, while semilunar valves (aortic and pulmonary) open.',
            'Both AV and semilunar valves remain open throughout ejection.',
            'All four cardiac valves are closed simultaneously for the entire systole.',
            'AV valves open while semilunar valves remain closed.',
          ],
        },
        {
          id: 'diag-anat-q5',
          skillSlug: 'nervous-endocrine',
          skillName: 'Nervous & Endocrine Integration',
          level: 'ADVANCED',
          difficulty: 4,
          questionType: 'SCENARIO_BASED',
          concept: 'Autonomic Sympathetic vs Parasympathetic Tone',
          prompt:
            'How do sympathetic and parasympathetic pathways antagonistically regulate heart rate and cardiac output?',
          options: [
            'Sympathetic norepinephrine stimulates beta-1 adrenergic receptors to increase rate/force, while parasympathetic vagal acetylcholine slows sinoatrial nodal firing.',
            'Parasympathetic pathways trigger systemic vasoconstriction while sympathetic tone is completely silent.',
            'Both divisions secrete identical neurotransmitters without antagonistic feedback loops.',
            'Autonomic fibers exclusively innervate voluntary skeletal muscle tissue.',
          ],
        },
        {
          id: 'diag-anat-q6',
          skillSlug: 'clinical-synthesis',
          skillName: 'Systemic Pathology & Clinical Case Studies',
          level: 'ADVANCED',
          difficulty: 5,
          questionType: 'APPLICATION',
          concept: 'Multi-Organ Failure Cascade',
          prompt:
            'In clinical shock physiology, what mechanism links severe systemic hypotension to acute pre-renal kidney injury?',
          options: [
            'Inadequate renal perfusion pressure compromises glomerular filtration rate, leading to ischemic tubular injury.',
            'Kidneys experience immediate hypertrophic growth to pump blood to the brain.',
            'Hypotension causes direct rupture of the renal pelvis.',
            'The renin-angiotensin-aldosterone axis ceases all endocrine signaling.',
          ],
        },
      ]
    } else {
      fallbackQuestions = [
        {
          id: 'diag-gen-q1',
          skillSlug: 'core-primitives',
          skillName: 'Core Principles & Mental Models',
          level: 'FOUNDATION',
          difficulty: 1,
          questionType: 'CONCEPTUAL_MCQ',
          concept: 'Foundational Mental Models',
          prompt: `In the foundational study of ${cleanGoal}, what is the central core principle?`,
          options: [
            `Establishing structured, verifiable mental models and adhering to core domain standards for ${cleanGoal}.`,
            'Skipping initial foundational validation to move directly to high-risk projects.',
            'Relying purely on unguided trial and error without structured diagnostic checkpoints.',
            'Ignoring established domain terminology and foundational definitions.',
          ],
        },
        {
          id: 'diag-gen-q2',
          skillSlug: 'standard-workflows',
          skillName: 'Standard Workflows & Tools',
          level: 'FOUNDATION',
          difficulty: 2,
          questionType: 'CONCEPTUAL_MCQ',
          concept: 'Execution Primitives',
          prompt: `What is the primary role of standard conventions and baseline workflows in ${cleanGoal}?`,
          options: [
            'Providing consistent, predictable execution and preventing common beginner errors.',
            'Doubling execution overhead without quality improvement.',
            'Replacing the need for conceptual understanding.',
            'Restricting workflows to legacy environments.',
          ],
        },
        {
          id: 'diag-gen-q3',
          skillSlug: 'applied-methodology',
          skillName: 'Applied Methodologies & Operations',
          level: 'INTERMEDIATE',
          difficulty: 3,
          questionType: 'APPLICATION',
          concept: 'Practical Execution',
          prompt: `When applying ${cleanGoal} to practical scenarios, what standard methodology ensures consistency?`,
          options: [
            'Systematic step-by-step composition with verification checkpoints at each milestone.',
            'Executing all steps simultaneously without checking intermediate results.',
            'Abandoning domain guidelines under time constraints.',
            'Disabling error logging and diagnostic reviews.',
          ],
        },
        {
          id: 'diag-gen-q4',
          skillSlug: 'structural-patterns',
          skillName: 'Structural Patterns & Composition',
          level: 'INTERMEDIATE',
          difficulty: 3,
          questionType: 'APPLICATION',
          concept: 'Modular Decomposition',
          prompt: `Why is modular decomposition critical when scaling projects in ${cleanGoal}?`,
          options: [
            'It isolates responsibilities, enabling independent testing, maintenance, and reuse.',
            'It forces all components into a single monolithic script.',
            'It eliminates the need for clear interface boundaries.',
            'It permanently locks all dependencies to rigid hardware configs.',
          ],
        },
        {
          id: 'diag-gen-q5',
          skillSlug: 'advanced-optimization',
          skillName: 'Advanced Optimization & Edge Cases',
          level: 'ADVANCED',
          difficulty: 4,
          questionType: 'ERROR_IDENTIFICATION',
          concept: 'Fault Tolerance & Tradeoffs',
          prompt: `In advanced practice of ${cleanGoal}, what tradeoff must be evaluated when optimizing for performance?`,
          options: [
            'Balancing throughput, efficiency, and resource utilization against system complexity and maintainability.',
            'Optimizing purely for speed while disabling error recovery mechanisms.',
            'Prematurely optimizing components before benchmarking bottleneck profiles.',
            'Ignoring real-world operational constraints in favor of theoretical maximums.',
          ],
        },
        {
          id: 'diag-gen-q6',
          skillSlug: 'synthesis-capstone',
          skillName: 'System Integration & Portfolio Capstone',
          level: 'ADVANCED',
          difficulty: 5,
          questionType: 'SCENARIO_BASED',
          concept: 'End-to-End Synthesis',
          prompt: `What distinguishes production-ready capstone mastery in ${cleanGoal} from basic conceptual familiarity?`,
          options: [
            'The ability to synthesize end-to-end solutions, diagnose edge-case failures, and deliver reliable, high-quality results.',
            'Memorizing terminology without practical execution ability.',
            'Relying exclusively on automated templates without understanding internals.',
            'Completing isolated exercises without connecting them to overarching system goals.',
          ],
        },
      ]
    }

    setDiagnosticId(`diag-${String(Date.now())}`)
    setQuestions(fallbackQuestions)
    setCurrentQuestionIdx(0)
    setSelectedAnswers({})
  }

  // Submit Diagnostic Quiz & Build Comprehensive Knowledge Profile
  const handleSubmitDiagnostic = async () => {
    setIsDiagnosticLoading(true)
    setErrorMsg(null)

    const formattedAnswers = questions.map((q) => ({
      questionId: q.id,
      selectedOption: selectedAnswers[q.id] ?? 0,
    }))

    try {
      const response = await api.post<DiagnosticEvaluateResponse | null>(
        'api/v1/goals/diagnostic/evaluate',
        {
          diagnosticId,
          answers: formattedAnswers,
        },
        { timeoutMs: 30_000 },
      )

      if (response) {
        const mastered = response.updatedSkills
          ? response.updatedSkills.filter((s) => s.mastery >= 0.8).map((s) => s.skillSlug)
          : (response.breakdown ?? []).filter((b) => b.isCorrect).map((b) => b.skillSlug)

        const gaps = response.updatedSkills
          ? response.updatedSkills.filter((s) => s.mastery < 0.8).map((s) => s.skillSlug)
          : (response.breakdown ?? []).filter((b) => !b.isCorrect).map((b) => b.skillSlug)

        setDiagnosticResult({
          scorePct: response.scorePct ?? response.overallScorePct ?? 0,
          overallScorePct: response.overallScorePct ?? response.scorePct ?? 0,
          totalQuestions: response.totalQuestions ?? questions.length,
          correctCount: response.correctCount ?? 0,
          skillCoveragePct: response.skillCoveragePct ?? Math.round((questions.length / 12) * 100),
          ...(response.knowledgeBreakpoint
            ? { knowledgeBreakpoint: response.knowledgeBreakpoint }
            : {}),
          ...(response.recommendedStartingPoint
            ? { recommendedStartingPoint: response.recommendedStartingPoint }
            : {}),
          tierBreakdown: response.tierBreakdown ?? [],
          skills: response.skills ?? [],
          masteredSkills: mastered,
          gapSkills: gaps,
        })
        setStep('DIAGNOSTIC_RESULT')
        return
      }
    } catch (err) {
      console.warn('Diagnostic evaluation offline fallback:', err)
    }

    // Client-side fallback multi-tier evaluation
    const correctCount = formattedAnswers.filter((a) => a.selectedOption === 0).length
    const scorePct = Math.round((correctCount / questions.length) * 100)

    const tiers = ['FOUNDATION', 'INTERMEDIATE', 'ADVANCED'] as const
    const tierBreakdown: {
      tier: 'FOUNDATION' | 'INTERMEDIATE' | 'ADVANCED'
      totalQuestions: number
      correctCount: number
      scorePct: number
      status: 'MASTERED' | 'DEVELOPING' | 'WEAK'
    }[] = tiers.map((tier) => {
      const tierQs = questions.filter((q) => q.level === tier)
      const tCorrect = tierQs.filter((q) => (selectedAnswers[q.id] ?? 0) === 0).length
      const tPct = tierQs.length > 0 ? Math.round((tCorrect / tierQs.length) * 100) : 0
      return {
        tier,
        totalQuestions: tierQs.length,
        correctCount: tCorrect,
        scorePct: tPct,
        status: tPct >= 80 ? 'MASTERED' : tPct >= 50 ? 'DEVELOPING' : 'WEAK',
      }
    })

    const foundTier = tierBreakdown[0]
    const interTier = tierBreakdown[1]
    const advTier = tierBreakdown[2]

    let bpTier: 'FOUNDATION' | 'INTERMEDIATE' | 'ADVANCED' = 'FOUNDATION'
    let bpSkill =
      questions.find((q) => q.level === 'FOUNDATION' && selectedAnswers[q.id] !== 0) ?? questions[0]
    let rationale =
      'Foundational primitives and core mental models show gaps. The roadmap will establish a rock-solid foundation before introducing complex workflows.'

    if (foundTier?.status === 'MASTERED') {
      if (interTier?.status === 'WEAK' || interTier?.status === 'DEVELOPING') {
        bpTier = 'INTERMEDIATE'
        bpSkill =
          questions.find((q) => q.level === 'INTERMEDIATE' && selectedAnswers[q.id] !== 0) ??
          questions[2] ??
          questions[0]
        rationale =
          'You demonstrated strong understanding of basic foundations, but your assessment indicates gaps in intermediate practical workflows.'
      } else if (advTier?.status === 'WEAK' || advTier?.status === 'DEVELOPING') {
        bpTier = 'ADVANCED'
        bpSkill =
          questions.find((q) => q.level === 'ADVANCED' && selectedAnswers[q.id] !== 0) ??
          questions[4] ??
          questions[0]
        rationale =
          'Foundations and core practical skills are solid. The curriculum will accelerate directly to advanced architectural patterns and specialization.'
      } else {
        bpTier = 'ADVANCED'
        bpSkill = questions[5] ?? questions[4] ?? questions[0]
        rationale =
          'Demonstrated comprehensive mastery across evaluated tiers. The roadmap will focus on capstone synthesis and production-grade mastery.'
      }
    }

    const assessedSkills: {
      skillSlug: string
      skillName: string
      level: 'FOUNDATION' | 'INTERMEDIATE' | 'ADVANCED'
      state: 'MASTERED' | 'WEAK'
      mastery: number
      confidence: 'HIGH'
      assessed: boolean
      evidence: string
    }[] = questions.map((q) => {
      const isCorrect = (selectedAnswers[q.id] ?? 0) === 0
      return {
        skillSlug: q.skillSlug,
        skillName: q.skillName,
        level: q.level,
        state: isCorrect ? 'MASTERED' : 'WEAK',
        mastery: isCorrect ? 0.9 : 0.28,
        confidence: 'HIGH' as const,
        assessed: true,
        evidence: isCorrect
          ? 'Demonstrated in progressive diagnostic'
          : 'Diagnostic identified misconception or gap',
      }
    })

    const mastered = assessedSkills.filter((s) => s.state === 'MASTERED').map((s) => s.skillName)
    const gaps = assessedSkills.filter((s) => s.state === 'WEAK').map((s) => s.skillName)

    setDiagnosticResult({
      scorePct,
      overallScorePct: scorePct,
      totalQuestions: questions.length,
      correctCount,
      skillCoveragePct: Math.round((questions.length / 12) * 100),
      ...(bpSkill
        ? {
            knowledgeBreakpoint: {
              tier: bpTier,
              skillSlug: bpSkill.skillSlug,
              skillName: bpSkill.skillName,
              rationale,
            },
            recommendedStartingPoint: {
              skillSlug: bpSkill.skillSlug,
              skillName: bpSkill.skillName,
              level: bpTier,
              rationale,
            },
          }
        : {}),
      tierBreakdown,
      skills: assessedSkills,
      masteredSkills: mastered,
      gapSkills: gaps,
    })
    setStep('DIAGNOSTIC_RESULT')
    setIsDiagnosticLoading(false)
  }

  // Step 4 -> 5: Generate Personalized Roadmap
  const handleGenerateRoadmap = async () => {
    setStep('GENERATING')
    setErrorMsg(null)

    try {
      setGenerationPhase('Aggregating multi-source Learner Knowledge Model...')
      await new Promise((r) => setTimeout(r, 600))

      const knownSkillsList: string[] = []
      if (knowledgeMode === 'ASSESSMENT' && diagnosticResult) {
        knownSkillsList.push(...diagnosticResult.masteredSkills)
      } else if (knowledgeMode === 'SELF_REPORTED' && selfReportedKnowledge.trim()) {
        knownSkillsList.push(
          ...selfReportedKnowledge
            .split(/[,;\n]+/)
            .map((s) => s.trim())
            .filter(Boolean),
        )
      }

      setGenerationPhase('Analyzing skill gaps & prerequisite DAG dependencies...')
      const goalResponse = await api.post<{
        goal: { id: string }
        matchedTemplate: { title: string; domain: string } | null
        confidence: number
        message?: string
      }>(
        'api/v1/goals',
        {
          title,
          hoursPerWeek,
          durationWeeks,
          currentLevel: targetOutcome === 'BEGINNER' ? 'BEGINNER' : 'INTERMEDIATE',
          targetOutcome,
          motivation,
          knowledgeMode: knowledgeMode === 'ASSESSMENT' ? 'ASSESSMENT' : 'SELF_REPORTED',
          selfReportedKnowledge:
            knowledgeMode === 'SELF_REPORTED' ? selfReportedKnowledge : undefined,
          knownSkills: knownSkillsList,
        },
        { timeoutMs: 120_000 },
      )

      const createdGoalId = goalResponse.goal.id

      setGenerationPhase('Planner Agent: Allocating weekly hours & generating modules...')
      const roadmapResponse = await api.post<GeneratedRoadmapResponse | null>(
        'api/v1/roadmaps/generate',
        {
          goalId: createdGoalId,
        },
        { timeoutMs: 180_000 },
      )

      setGenerationPhase('Roadmap Validator: Verifying prerequisite DAG & time budget...')
      await new Promise((r) => setTimeout(r, 400))

      if (roadmapResponse?.id) {
        if (roadmapResponse.modules) {
          roadmapService.saveCustomRoadmap({
            ...roadmapResponse,
            modules: roadmapResponse.modules,
          })
        }
        roadmapService.setActiveRoadmapId(roadmapResponse.id)
        void navigate(`/learn/${roadmapResponse.id}`)
        return
      }
    } catch (err) {
      console.warn('Backend roadmap pipeline fallback triggered:', err)
    }

    // High quality client-side fallback if backend encounters delay
    const localRoadmap = roadmapService.createCurriculumForGoal(
      title,
      'Technology',
      hoursPerWeek,
      targetOutcome,
    )
    roadmapService.saveCustomRoadmap(localRoadmap)
    roadmapService.setActiveRoadmapId(localRoadmap.id)
    void navigate(`/learn/${localRoadmap.id}`)
  }

  return (
    <div className="roadmap-flow-container">
      {/* Page Header */}
      <header className="lr-flow-header">
        <div className="roadmap-header__badge-row">
          <div className="roadmap-ai-badge">
            <Sparkles aria-hidden="true" />
            <span>Personalized Curriculum</span>
          </div>
          <span className="roadmap-header__version">Lumora V2 Engine</span>
        </div>
        <h1 className="roadmap-title">Create Your Learning Roadmap</h1>
        <p className="roadmap-subtitle">
          Build a learning path around your goal, current knowledge, available time, and target
          outcome.
        </p>
      </header>

      {/* Step Indicator */}
      <StepIndicator currentStep={step} hasTitle={Boolean(title.trim())} />

      {/* STEP 1: GOAL SETUP */}
      {step === 'GOAL_SETUP' && (
        <div className="roadmap-card">
          {/* Goal Title */}
          <div>
            <label htmlFor="goal-title-input" className="roadmap-section-title">
              <Compass className="w-5 h-5 text-brand" aria-hidden="true" />
              <span>What do you want to learn?</span>
            </label>
            <p className="roadmap-section-desc">
              Enter any topic, engineering discipline, career track, or academic domain.
            </p>

            <div className="roadmap-input-box" style={{ marginTop: '12px' }}>
              <Search className="roadmap-input-box__icon" aria-hidden="true" />
              <input
                id="goal-title-input"
                type="text"
                value={title}
                onChange={(e) => {
                  setTitle(e.target.value)
                }}
                placeholder="e.g. Full Stack Web Development, Machine Learning, Rust Systems..."
                className="roadmap-input-box__native"
                aria-required="true"
                autoComplete="off"
              />
              {title.trim().length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setTitle('')
                  }}
                  className="roadmap-input-box__clear"
                  aria-label="Clear learning goal input"
                >
                  <X className="w-4 h-4" aria-hidden="true" />
                </button>
              )}
            </div>

            {/* Popular Goal Chips */}
            <div
              className="roadmap-chips-wrap"
              role="group"
              aria-label="Suggested popular learning goals"
            >
              <span className="roadmap-chips-label">Popular:</span>
              {POPULAR_GOALS.map((g) => {
                const isSelected = title === g
                return (
                  <button
                    key={g}
                    type="button"
                    onClick={() => {
                      setTitle(g)
                    }}
                    className={`roadmap-chip-btn ${isSelected ? 'roadmap-chip-btn--selected' : ''}`}
                  >
                    {isSelected && (
                      <Check style={{ width: '13px', height: '13px' }} aria-hidden="true" />
                    )}
                    <span>{g}</span>
                  </button>
                )
              })}
            </div>
          </div>

          {/* Target Outcome & Depth */}
          <div>
            <div className="roadmap-section-title" id="target-outcome-label">
              <Target className="w-5 h-5 text-brand" aria-hidden="true" />
              <span>Target Outcome & Depth</span>
            </div>
            <p className="roadmap-section-desc">
              Select the depth of conceptual mastery, rigor, and project difficulty you want to
              achieve.
            </p>

            <div
              className="roadmap-outcomes-grid"
              style={{ marginTop: '14px' }}
              role="radiogroup"
              aria-labelledby="target-outcome-label"
            >
              {TARGET_OUTCOMES.map((o) => {
                const isSelected = targetOutcome === o.value
                return (
                  <button
                    key={o.value}
                    type="button"
                    role="radio"
                    aria-checked={isSelected}
                    onClick={() => {
                      setTargetOutcome(o.value)
                    }}
                    className={`roadmap-outcome-card ${
                      isSelected ? 'roadmap-outcome-card--selected' : ''
                    }`}
                  >
                    <div className="roadmap-outcome-card__head">
                      <div className="roadmap-outcome-card__title-row">
                        <span className="roadmap-outcome-card__icon" aria-hidden="true">
                          {o.icon}
                        </span>
                        <h4 className="roadmap-outcome-card__title">{o.label}</h4>
                      </div>
                      {isSelected && (
                        <span className="roadmap-outcome-card__badge" aria-hidden="true">
                          <Check style={{ width: '12px', height: '12px' }} />
                        </span>
                      )}
                    </div>
                    <p className="roadmap-outcome-card__desc">{o.description}</p>
                  </button>
                )
              })}
            </div>
          </div>

          {/* Time Commitment: Duration & Hours/Week Sliders */}
          <div>
            <div className="roadmap-section-title">
              <Clock className="w-5 h-5 text-brand" aria-hidden="true" />
              <span>Time Commitment & Pace</span>
            </div>
            <p className="roadmap-section-desc">
              Lumora calculates your complete curriculum schedule based on these time constraints.
            </p>

            <div className="roadmap-sliders-grid" style={{ marginTop: '14px' }}>
              <StyledSlider
                id="duration-slider"
                label="Duration"
                icon={<Calendar className="w-4 h-4 text-brand" aria-hidden="true" />}
                value={durationWeeks}
                unit="weeks"
                min={2}
                max={36}
                presets={[
                  { label: 'Fast-track (4 wks)', value: 4 },
                  { label: 'Standard (12 wks)', value: 12 },
                  { label: 'Deep (24+ wks)', value: 24 },
                ]}
                onChange={setDurationWeeks}
              />

              <StyledSlider
                id="hours-slider"
                label="Weekly Commitment"
                icon={<Clock className="w-4 h-4 text-brand" aria-hidden="true" />}
                value={hoursPerWeek}
                unit="hrs / week"
                min={2}
                max={40}
                presets={[
                  { label: 'Light (5 hrs)', value: 5 },
                  { label: 'Consistent (10 hrs)', value: 10 },
                  { label: 'Intensive (20+ hrs)', value: 20 },
                ]}
                onChange={setHoursPerWeek}
              />
            </div>
          </div>

          {/* Total Budget & Motivation Preview */}
          <div className="roadmap-plan-overview">
            <div className="roadmap-info-tile" role="status">
              <div className="roadmap-info-tile__header">
                <span className="roadmap-info-tile__label">
                  <Zap className="w-4 h-4 text-brand" aria-hidden="true" />
                  Total learning time
                </span>
                <span
                  className="roadmap-ai-badge"
                  style={{ fontSize: '0.6875rem', padding: '2px 8px' }}
                >
                  🎯 {Math.round(totalBudgetHours / 10)} Milestones
                </span>
              </div>
              <div>
                <div className="roadmap-info-tile__value">{totalBudgetHours} hours</div>
                <p className="roadmap-info-tile__caption">
                  Based on your selected {durationWeeks}-week duration and {hoursPerWeek} hrs/week
                  commitment.
                </p>
              </div>
            </div>

            <div className="roadmap-info-tile roadmap-motivation-select-wrap">
              <label htmlFor="motivation-select">
                <Target className="w-4 h-4 text-brand" aria-hidden="true" />
                <span>Primary Motivation</span>
              </label>
              <div className="roadmap-select-container">
                <select
                  id="motivation-select"
                  value={motivation}
                  onChange={(e) => {
                    setMotivation(e.target.value)
                  }}
                  className="roadmap-custom-select"
                >
                  {MOTIVATIONS.map((m) => (
                    <option key={m} value={m}>
                      {m}
                    </option>
                  ))}
                </select>
                <ChevronDown className="roadmap-select-chevron" aria-hidden="true" />
              </div>
            </div>
          </div>

          {/* Action Footer */}
          <div className="roadmap-footer-actions">
            <button
              type="button"
              className="roadmap-btn-secondary"
              onClick={() => {
                void navigate('/learn')
              }}
            >
              <ArrowLeft className="w-4 h-4 mr-1.5" aria-hidden="true" />
              <span>Back</span>
            </button>
            <button
              type="button"
              className="roadmap-btn-primary"
              onClick={() => {
                setStep('KNOWLEDGE_MODE')
              }}
              disabled={!title.trim()}
            >
              <span>Continue to Prior Knowledge</span>
              <ArrowRight className="w-4 h-4 ml-1.5" aria-hidden="true" />
            </button>
          </div>
        </div>
      )}

      {/* STEP 2: KNOWLEDGE DISCOVERY MODE */}
      {step === 'KNOWLEDGE_MODE' && (
        <div className="roadmap-card">
          <div>
            <h2
              id="knowledge-mode-heading"
              className="roadmap-title"
              style={{ fontSize: '1.5rem' }}
            >
              How should Lumora detect your existing knowledge?
            </h2>
            <p className="roadmap-subtitle" style={{ marginTop: '6px' }}>
              Choose how much Lumora should assess before creating your personalized roadmap.
            </p>
          </div>

          <div
            className="roadmap-knowledge-cards"
            role="radiogroup"
            aria-labelledby="knowledge-mode-heading"
          >
            {/* Mode 1: Assessment */}
            <div
              role="radio"
              aria-checked={knowledgeMode === 'ASSESSMENT'}
              tabIndex={0}
              onClick={() => {
                setKnowledgeMode('ASSESSMENT')
              }}
              onKeyDown={(e) => {
                if (e.key === ' ' || e.key === 'Enter') {
                  e.preventDefault()
                  setKnowledgeMode('ASSESSMENT')
                }
              }}
              className={`roadmap-knowledge-card ${
                knowledgeMode === 'ASSESSMENT' ? 'roadmap-knowledge-card--selected' : ''
              }`}
            >
              <div className="roadmap-knowledge-card__main">
                <div className="roadmap-knowledge-card__content">
                  <div className="roadmap-knowledge-card__icon-wrap">
                    <Brain className="w-5 h-5" aria-hidden="true" />
                  </div>
                  <div className="roadmap-knowledge-card__text">
                    <div className="roadmap-knowledge-card__title-row">
                      <h3 className="roadmap-knowledge-card__title">Adaptive Diagnostic Quiz</h3>
                      <span className="roadmap-recommended-badge">Recommended</span>
                    </div>
                    <p className="roadmap-knowledge-card__desc">
                      Answer 3–5 high-yield multiple-choice questions to benchmark your real
                      conceptual understanding.
                    </p>
                  </div>
                </div>
                <div className="roadmap-radio-indicator" aria-hidden="true">
                  {knowledgeMode === 'ASSESSMENT' && (
                    <Check style={{ width: '13px', height: '13px' }} />
                  )}
                </div>
              </div>
            </div>

            {/* Mode 2: Self-Reported */}
            <div
              role="radio"
              aria-checked={knowledgeMode === 'SELF_REPORTED'}
              tabIndex={0}
              onClick={() => {
                setKnowledgeMode('SELF_REPORTED')
              }}
              onKeyDown={(e) => {
                if (e.key === ' ' || e.key === 'Enter') {
                  e.preventDefault()
                  setKnowledgeMode('SELF_REPORTED')
                }
              }}
              className={`roadmap-knowledge-card ${
                knowledgeMode === 'SELF_REPORTED' ? 'roadmap-knowledge-card--selected' : ''
              }`}
            >
              <div className="roadmap-knowledge-card__main">
                <div className="roadmap-knowledge-card__content">
                  <div className="roadmap-knowledge-card__icon-wrap">
                    <CheckCircle2 className="w-5 h-5" aria-hidden="true" />
                  </div>
                  <div className="roadmap-knowledge-card__text">
                    <h3 className="roadmap-knowledge-card__title">Self-Report Known Skills</h3>
                    <p className="roadmap-knowledge-card__desc">
                      Tell us which tools, languages, or prerequisite skills you already master.
                    </p>
                  </div>
                </div>
                <div className="roadmap-radio-indicator" aria-hidden="true">
                  {knowledgeMode === 'SELF_REPORTED' && (
                    <Check style={{ width: '13px', height: '13px' }} />
                  )}
                </div>
              </div>

              {knowledgeMode === 'SELF_REPORTED' && (
                <div className="roadmap-self-report-box">
                  <label
                    htmlFor="self-reported-skills-input"
                    style={{ fontSize: '0.8125rem', fontWeight: 600 }}
                  >
                    List skills you already know (separated by commas):
                  </label>
                  <textarea
                    id="self-reported-skills-input"
                    rows={3}
                    value={selfReportedKnowledge}
                    onChange={(e) => {
                      setSelfReportedKnowledge(e.target.value)
                    }}
                    placeholder="e.g. Basic Python syntax, Git version control, HTML & CSS, relational SQL queries"
                    className="roadmap-self-report-textarea"
                  />
                </div>
              )}
            </div>

            {/* Mode 3: Complete Beginner */}
            <div
              role="radio"
              aria-checked={knowledgeMode === 'BEGINNER'}
              tabIndex={0}
              onClick={() => {
                setKnowledgeMode('BEGINNER')
              }}
              onKeyDown={(e) => {
                if (e.key === ' ' || e.key === 'Enter') {
                  e.preventDefault()
                  setKnowledgeMode('BEGINNER')
                }
              }}
              className={`roadmap-knowledge-card ${
                knowledgeMode === 'BEGINNER' ? 'roadmap-knowledge-card--selected' : ''
              }`}
            >
              <div className="roadmap-knowledge-card__main">
                <div className="roadmap-knowledge-card__content">
                  <div className="roadmap-knowledge-card__icon-wrap">
                    <Sparkles className="w-5 h-5" aria-hidden="true" />
                  </div>
                  <div className="roadmap-knowledge-card__text">
                    <h3 className="roadmap-knowledge-card__title">
                      Complete Beginner (Start from Zero)
                    </h3>
                    <p className="roadmap-knowledge-card__desc">
                      No prior experience in this field. Start with all core foundations and mental
                      models.
                    </p>
                  </div>
                </div>
                <div className="roadmap-radio-indicator" aria-hidden="true">
                  {knowledgeMode === 'BEGINNER' && (
                    <Check style={{ width: '13px', height: '13px' }} />
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Action Footer */}
          <div className="roadmap-footer-actions">
            <button
              type="button"
              className="roadmap-btn-secondary"
              onClick={() => {
                setStep('GOAL_SETUP')
              }}
            >
              <ArrowLeft className="w-4 h-4 mr-1.5" aria-hidden="true" />
              <span>Back</span>
            </button>
            <button
              type="button"
              className="roadmap-btn-primary"
              onClick={() => {
                if (knowledgeMode === 'ASSESSMENT') {
                  void handleStartDiagnostic()
                } else {
                  setStep('SUMMARY')
                }
              }}
            >
              {knowledgeMode === 'ASSESSMENT' ? (
                <>
                  <Brain className="w-4 h-4 mr-1.5" aria-hidden="true" />
                  <span>Start Diagnostic (3 min)</span>
                </>
              ) : (
                <>
                  <span>Review Learning Plan</span>
                  <ArrowRight className="w-4 h-4 ml-1.5" aria-hidden="true" />
                </>
              )}
            </button>
          </div>
        </div>
      )}

      {/* STEP 3: DIAGNOSTIC QUIZ RUNNER */}
      {step === 'DIAGNOSTIC_QUIZ' && (
        <div className="roadmap-card">
          {isDiagnosticLoading ? (
            <div
              style={{
                padding: '48px 0',
                textAlign: 'center',
                display: 'flex',
                flexDirection: 'column',
                gap: '16px',
              }}
              role="status"
              aria-live="polite"
            >
              <div
                style={{
                  width: '48px',
                  height: '48px',
                  borderRadius: '9999px',
                  border: '3px solid rgb(var(--border-subtle))',
                  borderTopColor: 'rgb(var(--bg-brand-primary))',
                  animation: 'lumora-spin 700ms linear infinite',
                  margin: '0 auto',
                }}
                aria-hidden="true"
              />
              <h3 className="roadmap-title" style={{ fontSize: '1.25rem' }}>
                Generating Adaptive Knowledge Assessment...
              </h3>
              <p className="roadmap-subtitle" style={{ margin: '0 auto' }}>
                Synthesizing multi-tier questions across Basic, Intermediate, and Advanced skills
                for &ldquo;{title}&rdquo;.
              </p>
            </div>
          ) : questions.length > 0 ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
              {/* Question Progress Bar */}
              <div
                role="progressbar"
                aria-valuenow={currentQuestionIdx + 1}
                aria-valuemin={1}
                aria-valuemax={questions.length}
                aria-label={`Question progress: ${String(currentQuestionIdx + 1)} of ${String(questions.length)}`}
                className="roadmap-quiz-progress"
              >
                <div
                  className="roadmap-quiz-progress__bar"
                  style={{
                    width: `${String(((currentQuestionIdx + 1) / questions.length) * 100)}%`,
                  }}
                />
              </div>

              {/* Quiz Header & Multi-Tier Progress */}
              <div
                style={{
                  display: 'flex',
                  flexWrap: 'wrap',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '12px',
                  paddingBottom: '12px',
                  borderBottom: '1px solid rgb(var(--border-subtle))',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                  <span className="roadmap-ai-badge" style={{ fontSize: '0.6875rem' }}>
                    {questions[currentQuestionIdx]?.level === 'FOUNDATION'
                      ? 'Tier 1: Foundation (Basic)'
                      : questions[currentQuestionIdx]?.level === 'INTERMEDIATE'
                        ? 'Tier 2: Intermediate (Practitioner)'
                        : 'Tier 3: Advanced (Mastery)'}
                  </span>
                  <span style={{ fontSize: '0.8125rem', color: 'rgb(var(--text-secondary))' }}>
                    Topic: {questions[currentQuestionIdx]?.skillName}
                  </span>
                </div>
                <div
                  style={{
                    fontSize: '0.8125rem',
                    fontWeight: 600,
                    color: 'rgb(var(--text-tertiary))',
                  }}
                  aria-live="polite"
                >
                  Question {String(currentQuestionIdx + 1)} of {String(questions.length)}
                </div>
              </div>

              {/* Question Prompt */}
              <div>
                <h3
                  id="quiz-question-prompt"
                  style={{
                    fontSize: '1.125rem',
                    fontWeight: 600,
                    color: 'rgb(var(--text-primary))',
                    lineHeight: 1.5,
                    margin: 0,
                  }}
                >
                  {questions[currentQuestionIdx]?.prompt}
                </h3>
              </div>

              {/* Options */}
              <div
                style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}
                role="radiogroup"
                aria-labelledby="quiz-question-prompt"
                onKeyDown={(e) => {
                  const qId = questions[currentQuestionIdx]?.id ?? ''
                  const opts = questions[currentQuestionIdx]?.options ?? []
                  const currentSel = selectedAnswers[qId] ?? 0
                  if (e.key === 'ArrowDown') {
                    e.preventDefault()
                    const nextIdx = (currentSel + 1) % opts.length
                    setSelectedAnswers((old) => ({ ...old, [qId]: nextIdx }))
                  } else if (e.key === 'ArrowUp') {
                    e.preventDefault()
                    const prevIdx = (currentSel - 1 + opts.length) % opts.length
                    setSelectedAnswers((old) => ({ ...old, [qId]: prevIdx }))
                  }
                }}
              >
                {questions[currentQuestionIdx]?.options.map((opt, oIdx) => {
                  const qId = questions[currentQuestionIdx]?.id ?? ''
                  const isSelected = selectedAnswers[qId] === oIdx

                  return (
                    <button
                      key={oIdx}
                      type="button"
                      role="radio"
                      aria-checked={isSelected}
                      onClick={() => {
                        setSelectedAnswers((prev) => ({
                          ...prev,
                          [qId]: oIdx,
                        }))
                      }}
                      className={`roadmap-quiz-option ${
                        isSelected ? 'roadmap-quiz-option--selected' : ''
                      }`}
                    >
                      <div className="roadmap-quiz-option__letter" aria-hidden="true">
                        {String.fromCharCode(65 + oIdx)}
                      </div>
                      <span style={{ lineHeight: 1.5 }}>{opt}</span>
                    </button>
                  )
                })}
              </div>

              {/* Quiz Navigation */}
              <div className="roadmap-footer-actions">
                <button
                  type="button"
                  className="roadmap-btn-secondary"
                  disabled={currentQuestionIdx === 0}
                  onClick={() => {
                    setCurrentQuestionIdx((prev) => Math.max(0, prev - 1))
                  }}
                >
                  <ArrowLeft className="w-4 h-4 mr-1.5" aria-hidden="true" />
                  <span>Previous</span>
                </button>

                {currentQuestionIdx < questions.length - 1 ? (
                  <button
                    type="button"
                    className="roadmap-btn-primary"
                    onClick={() => {
                      setCurrentQuestionIdx((prev) => prev + 1)
                    }}
                  >
                    <span>Next Question</span>
                    <ArrowRight className="w-4 h-4 ml-1.5" aria-hidden="true" />
                  </button>
                ) : (
                  <button
                    type="button"
                    className="roadmap-btn-primary"
                    onClick={() => {
                      void handleSubmitDiagnostic()
                    }}
                  >
                    <CheckCircle2 className="w-4 h-4 mr-1.5" aria-hidden="true" />
                    <span>Submit Assessment</span>
                  </button>
                )}
              </div>
            </div>
          ) : (
            <div
              style={{
                padding: '32px 0',
                textAlign: 'center',
                display: 'flex',
                flexDirection: 'column',
                gap: '16px',
              }}
            >
              <p className="roadmap-subtitle">Unable to load diagnostic questions.</p>
              <div>
                <button
                  type="button"
                  className="roadmap-btn-secondary"
                  onClick={() => {
                    setStep('KNOWLEDGE_MODE')
                  }}
                >
                  Back to Selection
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* STEP 3.5: YOUR KNOWLEDGE PROFILE */}
      {step === 'DIAGNOSTIC_RESULT' && diagnosticResult && (
        <div className="roadmap-card">
          {/* Header */}
          <div
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '16px',
              paddingBottom: '16px',
              borderBottom: '1px solid rgb(var(--border-subtle))',
            }}
          >
            <div>
              <div className="roadmap-header__badge-row" style={{ marginBottom: '6px' }}>
                <span className="roadmap-ai-badge">Knowledge Baseline Verified</span>
                <span className="roadmap-header__version">Lumora Diagnostic Engine</span>
              </div>
              <h2 className="roadmap-title" style={{ fontSize: '1.5rem' }}>
                Your Knowledge Profile
              </h2>
              <p className="roadmap-subtitle" style={{ marginTop: '4px' }}>
                Evaluated across Foundation, Intermediate, and Advanced tiers to calibrate your
                starting point.
              </p>
            </div>

            {/* Quick Metrics */}
            <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
              <div
                className="roadmap-info-tile"
                style={{ padding: '12px 18px', textAlign: 'center' }}
              >
                <span
                  style={{
                    fontSize: '0.6875rem',
                    fontWeight: 700,
                    textTransform: 'uppercase',
                    color: 'rgb(var(--text-tertiary))',
                  }}
                >
                  Score
                </span>
                <span
                  style={{
                    fontSize: '1.25rem',
                    fontWeight: 700,
                    color: 'rgb(var(--text-primary))',
                  }}
                >
                  {diagnosticResult.scorePct}%
                </span>
              </div>
              <div
                className="roadmap-info-tile"
                style={{ padding: '12px 18px', textAlign: 'center' }}
              >
                <span
                  style={{
                    fontSize: '0.6875rem',
                    fontWeight: 700,
                    textTransform: 'uppercase',
                    color: 'rgb(var(--text-tertiary))',
                  }}
                >
                  Coverage
                </span>
                <span
                  style={{ fontSize: '1.25rem', fontWeight: 700, color: 'rgb(var(--text-brand))' }}
                >
                  {diagnosticResult.skillCoveragePct}%
                </span>
              </div>
            </div>
          </div>

          {/* Tiers Visual Breakdown */}
          <div>
            <div className="roadmap-section-title" style={{ fontSize: '0.9375rem' }}>
              <Layers className="w-4 h-4 text-brand" aria-hidden="true" />
              <span>Proficiency by Knowledge Tier</span>
            </div>

            <div className="roadmap-tier-cards-grid" style={{ marginTop: '12px' }}>
              {diagnosticResult.tierBreakdown.map((tierItem) => {
                const isMastered = tierItem.status === 'MASTERED'
                const isStrong = tierItem.status === 'STRONG'

                const tierTitle =
                  tierItem.tier === 'FOUNDATION'
                    ? 'Foundations & Primitives'
                    : tierItem.tier === 'INTERMEDIATE'
                      ? 'Intermediate Workflows'
                      : 'Advanced & Capstone'

                return (
                  <div key={tierItem.tier} className="roadmap-tier-card">
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                      }}
                    >
                      <span
                        style={{
                          fontSize: '0.8125rem',
                          fontWeight: 600,
                          color: 'rgb(var(--text-primary))',
                        }}
                      >
                        {tierTitle}
                      </span>
                      <span
                        className="roadmap-ai-badge"
                        style={{ fontSize: '0.6875rem', padding: '2px 8px' }}
                      >
                        {tierItem.status}
                      </span>
                    </div>

                    <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                      <div
                        style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          fontSize: '0.75rem',
                          color: 'rgb(var(--text-secondary))',
                        }}
                      >
                        <span>Accuracy</span>
                        <span style={{ fontWeight: 600, color: 'rgb(var(--text-primary))' }}>
                          {String(tierItem.scorePct)}% ({String(tierItem.correctCount)}/
                          {String(tierItem.totalQuestions)})
                        </span>
                      </div>
                      <div
                        role="progressbar"
                        aria-valuenow={tierItem.scorePct}
                        aria-valuemin={0}
                        aria-valuemax={100}
                        aria-label={`${tierTitle} accuracy: ${String(tierItem.scorePct)}%`}
                        className="roadmap-quiz-progress"
                      >
                        <div
                          className="roadmap-quiz-progress__bar"
                          style={{
                            width: `${String(tierItem.scorePct)}%`,
                            background:
                              isMastered || isStrong
                                ? 'rgb(var(--bg-brand-primary))'
                                : 'rgb(var(--border-strong))',
                          }}
                        />
                      </div>
                    </div>
                  </div>
                )
              })}
            </div>
          </div>

          {/* Recommended Starting Point Callout */}
          {diagnosticResult.recommendedStartingPoint && (
            <div
              className="roadmap-info-tile"
              style={{
                border: '1px solid rgb(var(--text-brand) / 0.4)',
                background: 'rgb(var(--bg-brand-subtle))',
              }}
            >
              <div
                style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}
              >
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '8px',
                    color: 'rgb(var(--text-brand))',
                    fontWeight: 700,
                    fontSize: '0.875rem',
                  }}
                >
                  <Compass className="w-4 h-4" aria-hidden="true" />
                  <span>Recommended Starting Point</span>
                </div>
                <span className="roadmap-ai-badge" style={{ fontSize: '0.6875rem' }}>
                  {diagnosticResult.recommendedStartingPoint.level} Tier
                </span>
              </div>
              <div style={{ marginTop: '4px' }}>
                <span
                  style={{
                    fontSize: '1.0625rem',
                    fontWeight: 700,
                    color: 'rgb(var(--text-primary))',
                    display: 'block',
                  }}
                >
                  {diagnosticResult.recommendedStartingPoint.skillName}
                </span>
                <p
                  style={{
                    margin: '6px 0 0',
                    fontSize: '0.8125rem',
                    color: 'rgb(var(--text-secondary))',
                    lineHeight: 1.5,
                  }}
                >
                  <strong style={{ color: 'rgb(var(--text-primary))' }}>
                    Why this entry point?{' '}
                  </strong>
                  {diagnosticResult.recommendedStartingPoint.rationale}
                </p>
              </div>
            </div>
          )}

          {/* Skill Breakdown Grid */}
          <div>
            <div className="roadmap-section-title" style={{ fontSize: '0.9375rem' }}>
              <Target className="w-4 h-4 text-brand" aria-hidden="true" />
              <span>Diagnostic Skill Evidence</span>
            </div>

            <div className="roadmap-skills-tags-grid" style={{ marginTop: '12px' }}>
              {diagnosticResult.skills.slice(0, 8).map((sk) => {
                const isMastered = sk.state === 'MASTERED'
                const actionLabel = isMastered
                  ? 'Mastered — prerequisite accelerated'
                  : 'Targeted in sequential syllabus'

                return (
                  <div key={sk.skillSlug} className="roadmap-skill-evidence-item">
                    <div style={{ minWidth: 0 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                        <span
                          style={{
                            fontSize: '0.8125rem',
                            fontWeight: 600,
                            color: 'rgb(var(--text-primary))',
                          }}
                        >
                          {sk.skillName}
                        </span>
                        <span style={{ fontSize: '0.6875rem', color: 'rgb(var(--text-tertiary))' }}>
                          ({sk.level})
                        </span>
                      </div>
                      <span
                        style={{
                          fontSize: '0.75rem',
                          color: 'rgb(var(--text-secondary))',
                          display: 'block',
                        }}
                      >
                        {actionLabel}
                      </span>
                    </div>
                    <span
                      className="roadmap-ai-badge"
                      style={{ fontSize: '0.6875rem', padding: '2px 8px' }}
                    >
                      {sk.state}
                    </span>
                  </div>
                )
              })}
            </div>
          </div>

          {/* Action Buttons */}
          <div className="roadmap-footer-actions">
            <button
              type="button"
              className="roadmap-btn-secondary"
              onClick={() => {
                void handleStartDiagnostic()
              }}
            >
              <RotateCcw className="w-4 h-4 mr-1.5" aria-hidden="true" />
              <span>Retake Assessment</span>
            </button>
            <button
              type="button"
              className="roadmap-btn-primary"
              onClick={() => {
                setStep('SUMMARY')
              }}
            >
              <span>Continue with Verified Profile</span>
              <ArrowRight className="w-4 h-4 ml-1.5" aria-hidden="true" />
            </button>
          </div>
        </div>
      )}

      {/* STEP 4: PERSONALIZATION SUMMARY */}
      {step === 'SUMMARY' && (
        <div className="roadmap-card">
          <div>
            <h2 className="roadmap-title" style={{ fontSize: '1.5rem' }}>
              Review Your Personalized Parameters
            </h2>
            <p className="roadmap-subtitle" style={{ marginTop: '6px' }}>
              Confirm your learning configuration before the Planner Agent synthesizes your roadmap.
            </p>
          </div>

          <div className="roadmap-summary-table">
            <div className="roadmap-summary-row">
              <div>
                <span
                  style={{
                    fontSize: '0.75rem',
                    fontWeight: 600,
                    textTransform: 'uppercase',
                    color: 'rgb(var(--text-tertiary))',
                    letterSpacing: '0.04em',
                  }}
                >
                  Goal
                </span>
                <p
                  style={{
                    margin: '4px 0 0',
                    fontSize: '1.0625rem',
                    fontWeight: 700,
                    color: 'rgb(var(--text-primary))',
                  }}
                >
                  {title}
                </p>
              </div>
              <span className="roadmap-ai-badge">{targetOutcome}</span>
            </div>

            <div className="roadmap-summary-grid-row">
              <div>
                <span
                  style={{
                    fontSize: '0.75rem',
                    fontWeight: 600,
                    textTransform: 'uppercase',
                    color: 'rgb(var(--text-tertiary))',
                    letterSpacing: '0.04em',
                  }}
                >
                  Pace & Budget
                </span>
                <p
                  style={{
                    margin: '4px 0 0',
                    fontSize: '0.875rem',
                    fontWeight: 600,
                    color: 'rgb(var(--text-primary))',
                  }}
                >
                  {String(durationWeeks)} weeks × {String(hoursPerWeek)} hrs/week
                </p>
                <p
                  style={{
                    margin: '2px 0 0',
                    fontSize: '0.8125rem',
                    fontWeight: 700,
                    color: 'rgb(var(--text-brand))',
                  }}
                >
                  {String(totalBudgetHours)} Total Learning Hours
                </p>
              </div>
              <div>
                <span
                  style={{
                    fontSize: '0.75rem',
                    fontWeight: 600,
                    textTransform: 'uppercase',
                    color: 'rgb(var(--text-tertiary))',
                    letterSpacing: '0.04em',
                  }}
                >
                  Motivation
                </span>
                <p
                  style={{
                    margin: '4px 0 0',
                    fontSize: '0.875rem',
                    fontWeight: 500,
                    color: 'rgb(var(--text-primary))',
                  }}
                >
                  {motivation}
                </p>
              </div>
            </div>

            <div style={{ padding: '18px 24px' }}>
              <span
                style={{
                  fontSize: '0.75rem',
                  fontWeight: 600,
                  textTransform: 'uppercase',
                  color: 'rgb(var(--text-tertiary))',
                  letterSpacing: '0.04em',
                }}
              >
                Knowledge Mode
              </span>
              <p
                style={{
                  margin: '4px 0 0',
                  fontSize: '0.875rem',
                  fontWeight: 500,
                  color: 'rgb(var(--text-primary))',
                }}
              >
                {knowledgeMode === 'ASSESSMENT'
                  ? `Adaptive Diagnostic (${String(diagnosticResult?.scorePct ?? 0)}% verified benchmark)`
                  : knowledgeMode === 'SELF_REPORTED'
                    ? `Self-Reported (${selfReportedKnowledge || 'None specified'})`
                    : 'Complete Beginner (All mental models & foundations included)'}
              </p>
              {diagnosticResult && diagnosticResult.masteredSkills.length > 0 && (
                <div
                  style={{
                    marginTop: '8px',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '6px',
                    fontSize: '0.8125rem',
                    color: 'rgb(var(--text-brand))',
                  }}
                >
                  <Check style={{ width: '14px', height: '14px' }} />
                  <span>
                    Skipping {String(diagnosticResult.masteredSkills.length)} mastered prerequisite
                    topics (~
                    {String(diagnosticResult.masteredSkills.length * 4)} hours saved!)
                  </span>
                </div>
              )}
            </div>
          </div>

          {errorMsg && (
            <div
              style={{
                padding: '12px 16px',
                borderRadius: '12px',
                background: 'rgb(var(--bg-danger-subtle))',
                border: '1px solid rgb(var(--border-danger))',
                color: 'rgb(var(--text-danger))',
                fontSize: '0.875rem',
              }}
            >
              {errorMsg}
            </div>
          )}

          <div className="roadmap-footer-actions">
            <button
              type="button"
              className="roadmap-btn-secondary"
              onClick={() => {
                setStep('GOAL_SETUP')
              }}
            >
              <ArrowLeft className="w-4 h-4 mr-1.5" aria-hidden="true" />
              <span>Edit Setup</span>
            </button>
            <button
              type="button"
              className="roadmap-btn-primary"
              onClick={() => {
                void handleGenerateRoadmap()
              }}
            >
              <Sparkles className="w-4 h-4 mr-1.5" aria-hidden="true" />
              <span>Generate Personalized Roadmap</span>
            </button>
          </div>
        </div>
      )}

      {/* STEP 5: GENERATING ROADMAP ANIMATION */}
      {step === 'GENERATING' && (
        <div
          className="roadmap-card"
          style={{
            padding: '48px 32px',
            textAlign: 'center',
            display: 'flex',
            flexDirection: 'column',
            gap: '24px',
          }}
        >
          <div style={{ position: 'relative', width: '64px', height: '64px', margin: '0 auto' }}>
            <div
              style={{
                width: '64px',
                height: '64px',
                borderRadius: '9999px',
                border: '3px solid rgb(var(--border-subtle))',
                borderTopColor: 'rgb(var(--bg-brand-primary))',
                animation: 'lumora-spin 700ms linear infinite',
              }}
            />
            <Sparkles
              style={{
                width: '24px',
                height: '24px',
                color: 'rgb(var(--text-brand))',
                position: 'absolute',
                inset: 0,
                margin: 'auto',
              }}
            />
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            <h3 className="roadmap-title" style={{ fontSize: '1.375rem' }}>
              Synthesizing Your Curriculum...
            </h3>
            <p
              style={{
                margin: 0,
                fontSize: '0.9375rem',
                color: 'rgb(var(--text-brand))',
                fontWeight: 600,
              }}
            >
              {generationPhase}
            </p>
            <p className="roadmap-subtitle" style={{ margin: '0 auto' }}>
              Lumora is consulting your Learner Knowledge Model, resolving DAG prerequisites,
              allocating your {totalBudgetHours}-hour budget, and assigning validated learning
              resources.
            </p>
          </div>

          {/* Pipeline Stage Indicators */}
          <div
            style={{
              maxWidth: '440px',
              margin: '0 auto',
              width: '100%',
              display: 'flex',
              flexDirection: 'column',
              gap: '10px',
              textAlign: 'left',
              paddingTop: '8px',
            }}
          >
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '10px',
                fontSize: '0.8125rem',
                color: 'rgb(var(--text-brand))',
              }}
            >
              <CheckCircle2 className="w-4 h-4 flex-shrink-0" />
              <span>Learner Model Aggregated</span>
            </div>
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '10px',
                fontSize: '0.8125rem',
                color: 'rgb(var(--text-brand))',
              }}
            >
              <CheckCircle2 className="w-4 h-4 flex-shrink-0" />
              <span>Skill Gap & Topological Sort Completed</span>
            </div>
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '10px',
                fontSize: '0.8125rem',
                color: 'rgb(var(--text-primary))',
              }}
            >
              <div
                style={{
                  width: '16px',
                  height: '16px',
                  borderRadius: '9999px',
                  border: '2px solid rgb(var(--border-subtle))',
                  borderTopColor: 'rgb(var(--bg-brand-primary))',
                  animation: 'lumora-spin 700ms linear infinite',
                  flexShrink: 0,
                }}
              />
              <span>Synthesizing Modules & Enforcing Constraints</span>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
