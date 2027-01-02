import TeacherResultsPanel from './TeacherResultsPanel'
import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom'
import './App.css'
import AdminDashboardPage from './AdminDashboardPage'
import LoginPage from './LoginPage'
import StudentHomePage from './StudentHomePage'
import TeacherClassroomsPanel from './TeacherClassroomsPanel'
import TeacherDashboardPage from './TeacherDashboardPage'
import StudentRegisterPage from './StudentRegisterPage'
import {
  ensureCsrfToken,
  extractErrorMessage,
  fetchCurrentUser,
  getApiBaseUrl,
  getCsrfHeaders,
  getHomePathForRole,
  logoutAccount,
  type AuthenticatedUser,
} from './lib/authApi'

type ExamStatus = 'DRAFT' | 'PUBLISHED' | 'ARCHIVED' | string
type QuestionType = 'MCQ' | 'DESCRIPTIVE'
type ChoiceOption = 'A' | 'B' | 'C' | 'D'

interface Exam {
  id: string
  title: string
  description: string | null
  durationMinutes: number
  attemptLimit: number
  availableFrom: string | null
  availableUntil: string | null
  status: ExamStatus
  createdAt: string
  updatedAt: string
}

interface CreateExamPayload {
  title: string
  description: string | null
  durationMinutes: number
  attemptLimit: number
  availableFrom: string
  availableUntil: string
}

interface Question {
  id: string
  examId: string
  questionType: QuestionType
  questionText: string
  choiceA: string | null
  choiceB: string | null
  choiceC: string | null
  choiceD: string | null
  correctChoice: ChoiceOption | null
  modelAnswer: string | null
  gradingGuidelines: string | null
  points: number
  questionOrder: number
}

interface CreateQuestionPayload {
  questionType: QuestionType
  questionText: string
  choiceA: string | null
  choiceB: string | null
  choiceC: string | null
  choiceD: string | null
  correctChoice: ChoiceOption | null
  modelAnswer: string | null
  gradingGuidelines: string | null
  points: number
  questionOrder: number
}

function formatTimestamp(value: string): string {
  const parsed = new Date(value)
  if (Number.isNaN(parsed.getTime())) {
    return value
  }
  return parsed.toLocaleString()
}

function computeNextQuestionOrder(questions: Question[]): string {
  const highestOrder = questions.reduce(
    (max, question) => Math.max(max, question.questionOrder),
    0,
  )
  return String(highestOrder + 1)
}

function App() {
  const apiBaseUrl = getApiBaseUrl()
  const location = useLocation()
  const navigate = useNavigate()

  const [authenticatedUser, setAuthenticatedUser] = useState<AuthenticatedUser | null>(null)
  const [isCheckingSession, setIsCheckingSession] = useState<boolean>(() => Boolean(apiBaseUrl))
  const [isLoggingOut, setIsLoggingOut] = useState(false)
  const [authNotice, setAuthNotice] = useState<string | null>(null)
  const [activeTeacherSection, setActiveTeacherSection] = useState<
  'dashboard' | 'classrooms' | 'exams' | 'results' | 'profile'
>('dashboard')

  const [exams, setExams] = useState<Exam[]>([])
  const [isLoadingExams, setIsLoadingExams] = useState<boolean>(false)
  const [loadError, setLoadError] = useState<string | null>(() =>
    apiBaseUrl ? null : 'API base URL is not configured.',
  )

  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [durationMinutes, setDurationMinutes] = useState('30')
  const [attemptLimit, setAttemptLimit] = useState('1')
  const [availableFrom, setAvailableFrom] = useState('')
  const [availableUntil, setAvailableUntil] = useState('')

  const [isSubmittingExam, setIsSubmittingExam] = useState(false)
  const [examSubmitError, setExamSubmitError] = useState<string | null>(null)
  const [examSubmitSuccess, setExamSubmitSuccess] = useState<string | null>(null)
  const [publishingExamId, setPublishingExamId] = useState<string | null>(null)
  const [publishError, setPublishError] = useState<{ examId: string; message: string } | null>(null)

  const [selectedExamId, setSelectedExamId] = useState<string | null>(null)
  const [isSavedExamsOpen, setIsSavedExamsOpen] = useState(false)
  const [questions, setQuestions] = useState<Question[]>([])
  const [isLoadingQuestions, setIsLoadingQuestions] = useState(false)
  const [questionLoadError, setQuestionLoadError] = useState<string | null>(null)

  const [questionType, setQuestionType] = useState<QuestionType>('MCQ')
  const [questionText, setQuestionText] = useState('')
  const [choiceA, setChoiceA] = useState('')
  const [choiceB, setChoiceB] = useState('')
  const [choiceC, setChoiceC] = useState('')
  const [choiceD, setChoiceD] = useState('')
  const [correctChoice, setCorrectChoice] = useState<ChoiceOption | ''>('')
  const [modelAnswer, setModelAnswer] = useState('')
  const [gradingGuidelines, setGradingGuidelines] = useState('')
  const [points, setPoints] = useState('10')
  const [questionOrder, setQuestionOrder] = useState('1')

  const [isSubmittingQuestion, setIsSubmittingQuestion] = useState(false)
  const [questionSubmitError, setQuestionSubmitError] = useState<string | null>(null)
  const [questionSubmitSuccess, setQuestionSubmitSuccess] = useState<string | null>(null)

  const selectedExam = exams.find((exam) => exam.id === selectedExamId) ?? null

  const fetchExams = useCallback(async (): Promise<Exam[]> => {
    const response = await fetch(`${apiBaseUrl}/api/exams`, { credentials: 'include' })
    if (!response.ok) {
      throw new Error(await extractErrorMessage(response, 'Failed to load exams'))
    }
    const data: unknown = await response.json()
    if (!Array.isArray(data)) {
      throw new Error('Unexpected response format when loading exams.')
    }
    return data as Exam[]
  }, [apiBaseUrl])

  const fetchQuestions = useCallback(
    async (examId: string): Promise<Question[]> => {
      const response = await fetch(`${apiBaseUrl}/api/exams/${examId}/questions`, { credentials: 'include' })
      if (!response.ok) {
        throw new Error(await extractErrorMessage(response, 'Failed to load questions'))
      }
      const data: unknown = await response.json()
      if (!Array.isArray(data)) {
        throw new Error('Unexpected response format when loading questions.')
      }
      return data as Question[]
    },
    [apiBaseUrl],
  )

  const refreshExams = useCallback(async () => {
    if (!apiBaseUrl) {
      setLoadError('API base URL is not configured.')
      setIsLoadingExams(false)
      return
    }

    setIsLoadingExams(true)
    setLoadError(null)
    try {
      const loaded = await fetchExams()
      setExams(loaded)
    } catch (error) {
      setLoadError(error instanceof Error ? error.message : 'Failed to load exams.')
    } finally {
      setIsLoadingExams(false)
    }
  }, [apiBaseUrl, fetchExams])

  const refreshQuestions = useCallback(
    async (examId: string) => {
      if (!apiBaseUrl) {
        setQuestionLoadError('API base URL is not configured.')
        setIsLoadingQuestions(false)
        return
      }

      setIsLoadingQuestions(true)
      setQuestionLoadError(null)
      try {
        const loaded = await fetchQuestions(examId)
        setQuestions(loaded)
        setQuestionOrder(computeNextQuestionOrder(loaded))
      } catch (error) {
        setQuestionLoadError(error instanceof Error ? error.message : 'Failed to load questions.')
      } finally {
        setIsLoadingQuestions(false)
      }
    },
    [apiBaseUrl, fetchQuestions],
  )

  useEffect(() => {
    if (!apiBaseUrl) {
      return
    }

    let cancelled = false

    fetchCurrentUser(apiBaseUrl)
      .then((user) => {
        if (!cancelled) {
          setAuthenticatedUser(user)
          if (user && (user.role === 'TEACHER' || user.role === 'ADMIN')) {
            setIsLoadingExams(true)
            setLoadError(null)
          }
        }
      })
      .catch(() => {
        if (!cancelled) {
          setAuthenticatedUser(null)
        }
      })
      .finally(() => {
        if (!cancelled) {
          setIsCheckingSession(false)
        }
      })

    return () => {
      cancelled = true
    }
  }, [apiBaseUrl])

  useEffect(() => {
    if (
      !apiBaseUrl ||
      !authenticatedUser ||
      (authenticatedUser.role !== 'TEACHER' && authenticatedUser.role !== 'ADMIN')
    ) {
      return
    }

    let cancelled = false

    fetchExams()
      .then((loaded) => {
        if (!cancelled) {
          setExams(loaded)
          setLoadError(null)
        }
      })
      .catch((error: unknown) => {
        if (!cancelled) {
          setLoadError(error instanceof Error ? error.message : 'Failed to load exams.')
        }
      })
      .finally(() => {
        if (!cancelled) {
          setIsLoadingExams(false)
        }
      })

    return () => {
      cancelled = true
    }
  }, [apiBaseUrl, authenticatedUser, fetchExams])

  useEffect(() => {
    if (!apiBaseUrl || !selectedExamId) {
      return
    }

    let cancelled = false

    fetchQuestions(selectedExamId)
      .then((loaded) => {
        if (!cancelled) {
          setQuestions(loaded)
          setQuestionLoadError(null)
          setQuestionOrder(computeNextQuestionOrder(loaded))
        }
      })
      .catch((error: unknown) => {
        if (!cancelled) {
          setQuestionLoadError(
            error instanceof Error ? error.message : 'Failed to load questions.',
          )
        }
      })
      .finally(() => {
        if (!cancelled) {
          setIsLoadingQuestions(false)
        }
      })

    return () => {
      cancelled = true
    }
  }, [apiBaseUrl, selectedExamId, fetchQuestions])

  function handleSelectExam(examId: string) {
    setIsSavedExamsOpen(false)
    setSelectedExamId(examId)
    setQuestions([])
    setIsLoadingQuestions(Boolean(apiBaseUrl))
    setQuestionLoadError(apiBaseUrl ? null : 'API base URL is not configured.')
    setQuestionSubmitError(null)
    setQuestionSubmitSuccess(null)
  }

  async function handlePublishExam(examId: string) {
    if (publishingExamId || !apiBaseUrl) {
      if (!apiBaseUrl) {
        setPublishError({ examId, message: 'Cannot publish exam because the API base URL is not configured.' })
      }
      return
    }

    setPublishingExamId(examId)
    setPublishError(null)
    try {
      await ensureCsrfToken(apiBaseUrl)
      const response = await fetch(`${apiBaseUrl}/api/exams/${examId}/publish`, {
        method: 'PATCH',
        credentials: 'include',
        headers: getCsrfHeaders(),
      })
      if (!response.ok) {
        throw new Error(await extractErrorMessage(response, 'Failed to publish exam'))
      }
      const publishedExam = (await response.json()) as Exam
      setExams((currentExams) =>
        currentExams.map((exam) => exam.id === publishedExam.id ? publishedExam : exam),
      )
    } catch (error) {
      setPublishError({
        examId,
        message: error instanceof Error ? error.message : 'Failed to publish exam.',
      })
    } finally {
      setPublishingExamId(null)
    }
  }

  async function handleExamSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (isSubmittingExam) {
      return
    }

    setExamSubmitError(null)
    setExamSubmitSuccess(null)

    if (!apiBaseUrl) {
      setExamSubmitError('Cannot create exam because the API base URL is not configured.')
      return
    }

    const trimmedTitle = title.trim()
    if (!trimmedTitle) {
      setExamSubmitError('Exam title is required.')
      return
    }
    if (trimmedTitle.length > 150) {
      setExamSubmitError('Exam title must be 150 characters or fewer.')
      return
    }

    const trimmedDescription = description.trim()
    if (trimmedDescription.length > 1000) {
      setExamSubmitError('Description must be 1,000 characters or fewer.')
      return
    }

    const trimmedDuration = durationMinutes.trim()
    if (!trimmedDuration) {
      setExamSubmitError('Duration in minutes is required.')
      return
    }

    const parsedDuration = Number(trimmedDuration)
    if (!Number.isInteger(parsedDuration) || parsedDuration < 1 || parsedDuration > 480) {
      setExamSubmitError('Duration must be a whole number between 1 and 480 minutes.')
      return
    }

    const trimmedAttemptLimit = attemptLimit.trim()
    const parsedAttemptLimit = Number(trimmedAttemptLimit)

    if (
      !trimmedAttemptLimit ||
      !Number.isInteger(parsedAttemptLimit) ||
      parsedAttemptLimit < 1 ||
      parsedAttemptLimit > 10
    ) {
      setExamSubmitError('Allowed attempts must be a whole number between 1 and 10.')
      return
    }
    if (!availableFrom || !availableUntil) {
      setExamSubmitError('Both availability dates and times are required.')
      return
    }

    const availableFromDate = new Date(availableFrom)
    const availableUntilDate = new Date(availableUntil)

    if (
      Number.isNaN(availableFromDate.getTime()) ||
      Number.isNaN(availableUntilDate.getTime())
    ) {
      setExamSubmitError('Please enter valid availability dates and times.')
      return
    }

    if (availableUntilDate.getTime() <= availableFromDate.getTime()) {
      setExamSubmitError('Available until must be later than Available from.')
      return
    }

    const payload: CreateExamPayload = {
      title: trimmedTitle,
      description: trimmedDescription || null,
      durationMinutes: parsedDuration,
      attemptLimit: parsedAttemptLimit,
      availableFrom: availableFromDate.toISOString(),
      availableUntil: availableUntilDate.toISOString(),
    }

    setIsSubmittingExam(true)
    try {
      await ensureCsrfToken(apiBaseUrl)
      const response = await fetch(`${apiBaseUrl}/api/exams`, {
        credentials: 'include',
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...getCsrfHeaders(),
        },
        body: JSON.stringify(payload),
      })

      if (!response.ok) {
        throw new Error(await extractErrorMessage(response, 'Failed to create exam'))
      }

      const createdExam = (await response.json()) as Exam
      setTitle('')
      setDescription('')
      setDurationMinutes('30')
      setAttemptLimit('1')
      setAvailableFrom('')
      setAvailableUntil('')
      setExamSubmitSuccess(`Exam "${createdExam.title}" created successfully.`)

      await refreshExams()
    } catch (error) {
      setExamSubmitError(error instanceof Error ? error.message : 'Failed to create exam.')
    } finally {
      setIsSubmittingExam(false)
    }
  }

  async function handleQuestionSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (isSubmittingQuestion || !selectedExamId) {
      return
    }

    setQuestionSubmitError(null)
    setQuestionSubmitSuccess(null)

    if (!apiBaseUrl) {
      setQuestionSubmitError('Cannot add question because the API base URL is not configured.')
      return
    }

    const trimmedQuestionText = questionText.trim()
    if (!trimmedQuestionText) {
      setQuestionSubmitError('Question text is required.')
      return
    }
    if (trimmedQuestionText.length > 2000) {
      setQuestionSubmitError('Question text must be 2,000 characters or fewer.')
      return
    }

    const trimmedPoints = points.trim()
    if (!trimmedPoints) {
      setQuestionSubmitError('Points are required.')
      return
    }
    const parsedPoints = Number(trimmedPoints)
    if (!Number.isInteger(parsedPoints) || parsedPoints < 1 || parsedPoints > 100) {
      setQuestionSubmitError('Points must be a whole number between 1 and 100.')
      return
    }

    const trimmedOrder = questionOrder.trim()
    if (!trimmedOrder) {
      setQuestionSubmitError('Question order is required.')
      return
    }
    const parsedOrder = Number(trimmedOrder)
    if (!Number.isInteger(parsedOrder) || parsedOrder < 1) {
      setQuestionSubmitError('Question order must be a whole number starting at 1.')
      return
    }

    let payload: CreateQuestionPayload

    if (questionType === 'MCQ') {
      const trimmedChoiceA = choiceA.trim()
      const trimmedChoiceB = choiceB.trim()
      const trimmedChoiceC = choiceC.trim()
      const trimmedChoiceD = choiceD.trim()

      if (!trimmedChoiceA || !trimmedChoiceB || !trimmedChoiceC || !trimmedChoiceD) {
        setQuestionSubmitError('All four answer choices (A, B, C, and D) are required for MCQ.')
        return
      }
      if (
        trimmedChoiceA.length > 500 ||
        trimmedChoiceB.length > 500 ||
        trimmedChoiceC.length > 500 ||
        trimmedChoiceD.length > 500
      ) {
        setQuestionSubmitError('Each answer choice must be 500 characters or fewer.')
        return
      }
      if (!correctChoice) {
        setQuestionSubmitError('Please select the correct choice for this MCQ.')
        return
      }

      payload = {
        questionType: 'MCQ',
        questionText: trimmedQuestionText,
        choiceA: trimmedChoiceA,
        choiceB: trimmedChoiceB,
        choiceC: trimmedChoiceC,
        choiceD: trimmedChoiceD,
        correctChoice,
        modelAnswer: null,
        gradingGuidelines: null,
        points: parsedPoints,
        questionOrder: parsedOrder,
      }
    } else {
      const trimmedModelAnswer = modelAnswer.trim()
      const trimmedGradingGuidelines = gradingGuidelines.trim()

      if (trimmedModelAnswer.length > 10000) {
        setQuestionSubmitError('Model answer must be 10,000 characters or fewer.')
        return
      }
      if (trimmedGradingGuidelines.length > 10000) {
        setQuestionSubmitError('Grading guidelines must be 10,000 characters or fewer.')
        return
      }

      payload = {
        questionType: 'DESCRIPTIVE',
        questionText: trimmedQuestionText,
        choiceA: null,
        choiceB: null,
        choiceC: null,
        choiceD: null,
        correctChoice: null,
        modelAnswer: trimmedModelAnswer || null,
        gradingGuidelines: trimmedGradingGuidelines || null,
        points: parsedPoints,
        questionOrder: parsedOrder,
      }
    }

    setIsSubmittingQuestion(true)
    try {
      await ensureCsrfToken(apiBaseUrl)
      const response = await fetch(`${apiBaseUrl}/api/exams/${selectedExamId}/questions`, {
        credentials: 'include',
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...getCsrfHeaders(),
        },
        body: JSON.stringify(payload),
      })

      if (!response.ok) {
        throw new Error(await extractErrorMessage(response, 'Failed to save question'))
      }

      const createdQuestion = (await response.json()) as Question
      setQuestionText('')
      setChoiceA('')
      setChoiceB('')
      setChoiceC('')
      setChoiceD('')
      setCorrectChoice('')
      setModelAnswer('')
      setGradingGuidelines('')
      setPoints('10')
      setQuestionSubmitSuccess(
        `Question #${createdQuestion.questionOrder} (${createdQuestion.questionType}) saved successfully.`,
      )

      await refreshQuestions(selectedExamId)
    } catch (error) {
      setQuestionSubmitError(error instanceof Error ? error.message : 'Failed to save question.')
    } finally {
      setIsSubmittingQuestion(false)
    }
  }

  const headerSubtitle =
    location.pathname === '/login'
      ? 'Sign in to your Exora account'
      : location.pathname === '/register'
        ? 'Register for a student account'
        : location.pathname === '/student'
          ? 'Student dashboard'
          : location.pathname === '/admin'
            ? 'Administrator dashboard'
            : 'Create exams and author exam questions'

  function handleLoginSuccess(user: AuthenticatedUser) {
    setAuthNotice(null)
    if (user.role === 'TEACHER' || user.role === 'ADMIN') {
      setIsLoadingExams(true)
      setLoadError(null)
    }
    setAuthenticatedUser(user)
    navigate(getHomePathForRole(user.role), { replace: true })
  }

  function handleSignedOut() {
    setAuthenticatedUser(null)
    setExams([])
    setSelectedExamId(null)
    setQuestions([])
    setAuthNotice('Signed out successfully.')
    navigate('/login', { replace: true })
  }

  async function handleHeaderLogout() {
    if (isLoggingOut || !apiBaseUrl) {
      return
    }
    setIsLoggingOut(true)
    try {
      await logoutAccount(apiBaseUrl)
      handleSignedOut()
    } catch {
      // Keep current session if logout request failed.
    } finally {
      setIsLoggingOut(false)
    }
  }

      const teacherStudioView = (
      <TeacherDashboardPage
  teacher={authenticatedUser!}
  isLoggingOut={isLoggingOut}
  onLogout={() => void handleHeaderLogout()}
  activeSection={activeTeacherSection}
  onSectionChange={setActiveTeacherSection}
>
  <div className="exam-layout teacher-dashboard">
        {activeTeacherSection === 'dashboard' && (
  <div className="space-y-9">
    {/* Welcome Banner */}
      <section className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-[#142844] via-[#173C55] to-[#087E80] p-7 text-white shadow-lg sm:p-9">
      <div className="relative z-10 flex flex-col justify-between gap-6 sm:flex-row sm:items-center">
        <div>
          <p className="mb-3 text-xs font-bold tracking-[0.2em] text-teal-300">
            TEACHER WORKSPACE
          </p>
           <h1 className="text-4xl font-bold sm:text-5xl">
            Welcome, {authenticatedUser?.fullName || 'Teacher'}!
          </h1>
          <p className="mt-3 max-w-2xl text-base leading-7 text-slate-300 sm:text-lg">
            Manage your examinations, organize classrooms and monitor your students' progress from one place.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setActiveTeacherSection('exams')}
          className="shrink-0 rounded-xl bg-teal-500 px-6 py-3 text-sm font-bold text-white shadow-md transition hover:bg-teal-400"
        >
          + Create New Exam
        </button>
                </div>

      <div className="absolute -right-10 -top-24 h-64 w-64 rounded-full border-[35px] border-white/5" />
      <div className="absolute -bottom-32 right-40 h-64 w-64 rounded-full border-[30px] border-white/5" />
    </section>

    {/* Statistics */}
    <section>
      <h2 className="mb-4 text-2xl font-bold tracking-tight text-slate-800">
        Examination Overview
      </h2>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">

          <article className="rounded-2xl border border-slate-100 bg-white p-5 shadow-sm transition hover:-translate-y-1 hover:shadow-md">
          <div className="flex items-center justify-between">
  <p className="text-sm font-medium text-slate-500">Total Exams</p>
  <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-blue-50 text-xl text-blue-700">
    ▤
  </span>
</div>
          <p className="mt-3 text-3xl font-bold text-slate-900">
            {exams.length}
          </p>
          <p className="mt-2 text-xs text-slate-400">All your examinations</p>
        </article>

          <article className="rounded-2xl border border-slate-100 bg-white p-5 shadow-sm transition hover:-translate-y-1 hover:shadow-md">
          <div className="flex items-center justify-between">
  <p className="text-sm font-medium text-slate-500">Published Exams</p>
  <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-50 text-xl text-emerald-700">
    ✓
  </span>
</div>
          <p className="mt-3 text-3xl font-bold text-teal-600">
            {exams.filter((exam) => exam.status === 'PUBLISHED').length}
          </p>
          <p className="mt-2 text-xs text-slate-400">Available to students</p>
        </article>

          <article className="rounded-2xl border border-slate-100 bg-white p-5 shadow-sm transition hover:-translate-y-1 hover:shadow-md">
          <div className="flex items-center justify-between">
  <p className="text-sm font-medium text-slate-500">Draft Exams</p>
  <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-amber-50 text-xl text-amber-700">
    ✎
  </span>
</div>
          <p className="mt-3 text-3xl font-bold text-amber-600">
            {exams.filter((exam) => exam.status === 'DRAFT').length}
          </p>
          <p className="mt-2 text-xs text-slate-400">Not yet published</p>
        </article>

          <article className="rounded-2xl border border-slate-100 bg-white p-5 shadow-sm transition hover:-translate-y-1 hover:shadow-md">
          <div className="flex items-center justify-between">
  <p className="text-sm font-medium text-slate-500">Archived Exams</p>
  <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-slate-100 text-xl text-slate-600">
    ▣
  </span>
</div>
          <p className="mt-3 text-3xl font-bold text-slate-600">
            {exams.filter((exam) => exam.status === 'ARCHIVED').length}
          </p>
          <p className="mt-2 text-xs text-slate-400">Completed or archived</p>
        </article>

      </div>
    </section>

    {/* Recent Exams */}
    <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-slate-800">Recent Exams</h2>
          <p className="mt-1 text-sm text-slate-500">
            Your latest examination activity
          </p>
        </div>

        <button
          type="button"
          onClick={() => setActiveTeacherSection('exams')}
          className="text-sm font-semibold text-teal-700 hover:text-teal-900"
        >
          Manage Exams →
        </button>
      </div>

      {exams.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 px-5 py-10 text-center">
          <p className="text-base font-semibold text-slate-700">
            No examinations created yet
          </p>
          <p className="mt-2 text-sm text-slate-500">
            Create your first exam to get started.
          </p>
          <button
            type="button"
            onClick={() => setActiveTeacherSection('exams')}
            className="mt-4 rounded-lg bg-teal-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-teal-700"
          >
            Create Your First Exam
          </button>
        </div>
      ) : (
        <div className="space-y-3">
          {[...exams]
            .sort(
              (a, b) =>
                new Date(b.updatedAt).getTime() -
                new Date(a.updatedAt).getTime()
            )
            .slice(0, 5)
            .map((exam) => (
              <div
                key={exam.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-100 bg-slate-50 p-4"
              >
                <div className="min-w-0">
                  <h3 className="truncate font-semibold text-slate-800">
                    {exam.title}
                  </h3>
                  <p className="mt-1 text-xs text-slate-500">
                    {exam.durationMinutes} minutes · {exam.attemptLimit} allowed attempts
                  </p>
                </div>

                <span
                  className={`rounded-full px-3 py-1 text-xs font-bold ${
                    exam.status === 'PUBLISHED'
                      ? 'bg-teal-100 text-teal-800'
                      : exam.status === 'DRAFT'
                        ? 'bg-amber-100 text-amber-800'
                        : 'bg-slate-200 text-slate-700'
                  }`}
                >
                  {exam.status}
                </span>
              </div>
            ))}
        </div>
      )}
    </section>

    {/* Quick Actions */}
    <section>
      <h2 className="mb-4 text-lg font-bold text-slate-800">
        Quick Actions
      </h2>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">

        <button
          type="button"
          onClick={() => setActiveTeacherSection('classrooms')}
          className="rounded-xl border border-slate-200 bg-white p-5 text-left shadow-sm transition hover:-translate-y-1 hover:border-teal-300 hover:shadow-md"
        >
          <span className="text-2xl">▦</span>
          <h3 className="mt-3 font-bold text-slate-800">Manage Classrooms</h3>
          <p className="mt-2 text-sm text-slate-500">
            Organize your classrooms and manage student access.
          </p>
          <span className="mt-4 inline-block text-sm font-semibold text-teal-700">
            Open Classrooms →
          </span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTeacherSection('exams')}
          className="rounded-xl border border-slate-200 bg-white p-5 text-left shadow-sm transition hover:-translate-y-1 hover:border-teal-300 hover:shadow-md"
        >
          <span className="text-2xl">▤</span>
          <h3 className="mt-3 font-bold text-slate-800">Manage Exams</h3>
          <p className="mt-2 text-sm text-slate-500">
            Create examinations, add questions and publish them.
          </p>
          <span className="mt-4 inline-block text-sm font-semibold text-teal-700">
            Open Exams →
          </span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTeacherSection('results')}
          className="rounded-xl border border-slate-200 bg-white p-5 text-left shadow-sm transition hover:-translate-y-1 hover:border-teal-300 hover:shadow-md"
        >
          <span className="text-2xl">▥</span>
          <h3 className="mt-3 font-bold text-slate-800">View Results</h3>
          <p className="mt-2 text-sm text-slate-500">
            Review examination results and student performance.
          </p>
          <span className="mt-4 inline-block text-sm font-semibold text-teal-700">
            Open Results →
          </span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTeacherSection('profile')}
          className="rounded-xl border border-slate-200 bg-white p-5 text-left shadow-sm transition hover:-translate-y-1 hover:border-teal-300 hover:shadow-md"
        >
          <span className="text-2xl">◎</span>
          <h3 className="mt-3 font-bold text-slate-800">My Profile</h3>
          <p className="mt-2 text-sm text-slate-500">
            View your teacher account information and profile details.
          </p>
          <span className="mt-4 inline-block text-sm font-semibold text-teal-700">
            Open Profile →
          </span>
        </button>

      </div>
    </section>

  </div>
)}
          {activeTeacherSection === 'classrooms' &&
  authenticatedUser?.role === 'TEACHER' && (
    <div id="teacher-classrooms" className="scroll-mt-24">
    <TeacherClassroomsPanel exams={exams} />
  </div>
)}
          {activeTeacherSection === 'results' &&
  authenticatedUser?.role === 'TEACHER' && (
    <div id="teacher-results" className="scroll-mt-24">
    <TeacherResultsPanel exams={exams} />
  </div>
)}
          {activeTeacherSection === 'exams' && (
  <div className="teacher-exam-studio">
            <section
                id="teacher-exams" className="panel teacher-exam-studio__create scroll-mt-24" aria-labelledby="create-exam-heading">
            <h2 id="create-exam-heading">Create Exam</h2>

            <form className="exam-form" onSubmit={handleExamSubmit} noValidate>
              <div className="field">
                <label htmlFor="exam-title">
                  Title <span aria-hidden="true">*</span>
                </label>
                <input
                  id="exam-title"
                  name="title"
                  type="text"
                  required
                  maxLength={150}
                  value={title}
                  disabled={isSubmittingExam}
                  placeholder="e.g., Java Fundamentals Midterm"
                  onChange={(event) => {
                    setTitle(event.target.value)
                    if (examSubmitError) setExamSubmitError(null)
                  }}
                />
                <span className="field-hint">Required, up to 150 characters.</span>
              </div>

              <div className="field">
                <label htmlFor="exam-description">Description (optional)</label>
                <textarea
                  id="exam-description"
                  name="description"
                  rows={3}
                  maxLength={1000}
                  value={description}
                  disabled={isSubmittingExam}
                  placeholder="Optional overview, instructions, or topics covered"
                  onChange={(event) => {
                    setDescription(event.target.value)
                    if (examSubmitError) setExamSubmitError(null)
                  }}
                />
                <span className="field-hint">Optional, up to 1,000 characters.</span>
              </div>

              <div className="field field--narrow">
                <label htmlFor="exam-duration">
                  Duration (minutes) <span aria-hidden="true">*</span>
                </label>
                <input
                  id="exam-duration"
                  name="durationMinutes"
                  type="number"
                  required
                  min={1}
                  max={480}
                  step={1}
                  value={durationMinutes}
                  disabled={isSubmittingExam}
                  onChange={(event) => {
                    setDurationMinutes(event.target.value)
                    if (examSubmitError) setExamSubmitError(null)
                  }}
                />
                <span className="field-hint">Whole number between 1 and 480.</span>
              </div>

              <div className="field field--narrow">
                <label htmlFor="exam-attempt-limit">
                  Allowed attempts <span aria-hidden="true">*</span>
                </label>
                <input
                  id="exam-attempt-limit"
                  name="attemptLimit"
                  type="number"
                  required
                  min={1}
                  max={10}
                  step={1}
                  value={attemptLimit}
                  disabled={isSubmittingExam}
                  onChange={(event) => {
                    setAttemptLimit(event.target.value)
                    if (examSubmitError) setExamSubmitError(null)
                  }}
                />
                <span className="field-hint">Whole number between 1 and 10.</span>
              </div>

              <div className="field">
                <label htmlFor="exam-available-from">
                  Available from <span aria-hidden="true">*</span>
                </label>
                <input
                  id="exam-available-from"
                  name="availableFrom"
                  type="datetime-local"
                  required
                  value={availableFrom}
                  disabled={isSubmittingExam}
                  onChange={(event) => {
                    setAvailableFrom(event.target.value)
                    if (examSubmitError) setExamSubmitError(null)
                  }}
                />
                <span className="field-hint">
                  Date and local time when students can start attempting this exam.
                </span>
              </div>

              <div className="field">
                <label htmlFor="exam-available-until">
                  Available until <span aria-hidden="true">*</span>
                </label>
                <input
                  id="exam-available-until"
                  name="availableUntil"
                  type="datetime-local"
                  required
                  value={availableUntil}
                  disabled={isSubmittingExam}
                  onChange={(event) => {
                    setAvailableUntil(event.target.value)
                    if (examSubmitError) setExamSubmitError(null)
                  }}
                />
                <span className="field-hint">
                  Last time students can start. Existing attempts can finish after this time.
                </span>
              </div>

              {examSubmitError && (
                <p className="alert alert--error" role="alert">
                  {examSubmitError}
                </p>
              )}

              {examSubmitSuccess && (
                <p className="alert alert--success" role="status">
                  {examSubmitSuccess}
                </p>
              )}

              <div className="form-actions">
                <button
                  type="submit"
                  className="primary-button"
                  disabled={isSubmittingExam}
                >
                  {isSubmittingExam ? 'Saving exam...' : 'Create Exam'}
                </button>
              </div>
            </form>
          </section>

          <section className="panel teacher-exam-studio__questions" aria-labelledby="exam-questions-heading">
            <div className="panel-header">
              <div>
                <h2 id="exam-questions-heading">
                  {selectedExam ? `Questions · ${selectedExam.title}` : 'Exam Questions'}
                </h2>
                {selectedExam && (
                  <p className="panel-subtitle">
                    Author and review questions for the selected exam.
                  </p>
                )}
              </div>

              {selectedExam && (
                <button
                  type="button"
                  className="secondary-button"
                  onClick={() => refreshQuestions(selectedExam.id)}
                  disabled={isLoadingQuestions || isSubmittingQuestion}
                >
                  {isLoadingQuestions ? 'Refreshing...' : 'Refresh Questions'}
                </button>
              )}
            </div>

            {!selectedExam ? (
              <p className="empty-state">
                Select an exam from the Saved Exams list above to view and add questions.
              </p>
            ) : (
              <div className="questions-workspace">
                <form className="exam-form" onSubmit={handleQuestionSubmit} noValidate>
                  <div className="field-row">
                    <div className="field">
                      <label htmlFor="question-type">
                        Question Type <span aria-hidden="true">*</span>
                      </label>
                      <select
                        id="question-type"
                        name="questionType"
                        value={questionType}
                        disabled={isSubmittingQuestion}
                        onChange={(event) => {
                          setQuestionType(event.target.value as QuestionType)
                          if (questionSubmitError) setQuestionSubmitError(null)
                        }}
                      >
                        <option value="MCQ">MCQ</option>
                        <option value="DESCRIPTIVE">DESCRIPTIVE</option>
                      </select>
                    </div>

                    <div className="field">
                      <label htmlFor="question-points">
                        Points <span aria-hidden="true">*</span>
                      </label>
                      <input
                        id="question-points"
                        name="points"
                        type="number"
                        required
                        min={1}
                        max={100}
                        step={1}
                        value={points}
                        disabled={isSubmittingQuestion}
                        onChange={(event) => {
                          setPoints(event.target.value)
                          if (questionSubmitError) setQuestionSubmitError(null)
                        }}
                      />
                      <span className="field-hint">1 to 100</span>
                    </div>

                    <div className="field">
                      <label htmlFor="question-order">
                        Question Order <span aria-hidden="true">*</span>
                      </label>
                      <input
                        id="question-order"
                        name="questionOrder"
                        type="number"
                        required
                        min={1}
                        step={1}
                        value={questionOrder}
                        disabled={isSubmittingQuestion}
                        onChange={(event) => {
                          setQuestionOrder(event.target.value)
                          if (questionSubmitError) setQuestionSubmitError(null)
                        }}
                      />
                      <span className="field-hint">Starts at 1</span>
                    </div>
                  </div>

                  <div className="field">
                    <label htmlFor="question-text">
                      Question Text <span aria-hidden="true">*</span>
                    </label>
                    <textarea
                      id="question-text"
                      name="questionText"
                      rows={3}
                      required
                      maxLength={2000}
                      value={questionText}
                      disabled={isSubmittingQuestion}
                      placeholder="Enter the question prompt..."
                      onChange={(event) => {
                        setQuestionText(event.target.value)
                        if (questionSubmitError) setQuestionSubmitError(null)
                      }}
                    />
                    <span className="field-hint">Required, up to 2,000 characters.</span>
                  </div>

                  {questionType === 'MCQ' ? (
                    <div className="mcq-fields">
                      <div className="choices-grid">
                        <div className="field">
                          <label htmlFor="choice-a">
                            Choice A <span aria-hidden="true">*</span>
                          </label>
                          <input
                            id="choice-a"
                            name="choiceA"
                            type="text"
                            required
                            maxLength={500}
                            value={choiceA}
                            disabled={isSubmittingQuestion}
                            placeholder="Option A"
                            onChange={(event) => {
                              setChoiceA(event.target.value)
                              if (questionSubmitError) setQuestionSubmitError(null)
                            }}
                          />
                        </div>

                        <div className="field">
                          <label htmlFor="choice-b">
                            Choice B <span aria-hidden="true">*</span>
                          </label>
                          <input
                            id="choice-b"
                            name="choiceB"
                            type="text"
                            required
                            maxLength={500}
                            value={choiceB}
                            disabled={isSubmittingQuestion}
                            placeholder="Option B"
                            onChange={(event) => {
                              setChoiceB(event.target.value)
                              if (questionSubmitError) setQuestionSubmitError(null)
                            }}
                          />
                        </div>

                        <div className="field">
                          <label htmlFor="choice-c">
                            Choice C <span aria-hidden="true">*</span>
                          </label>
                          <input
                            id="choice-c"
                            name="choiceC"
                            type="text"
                            required
                            maxLength={500}
                            value={choiceC}
                            disabled={isSubmittingQuestion}
                            placeholder="Option C"
                            onChange={(event) => {
                              setChoiceC(event.target.value)
                              if (questionSubmitError) setQuestionSubmitError(null)
                            }}
                          />
                        </div>

                        <div className="field">
                          <label htmlFor="choice-d">
                            Choice D <span aria-hidden="true">*</span>
                          </label>
                          <input
                            id="choice-d"
                            name="choiceD"
                            type="text"
                            required
                            maxLength={500}
                            value={choiceD}
                            disabled={isSubmittingQuestion}
                            placeholder="Option D"
                            onChange={(event) => {
                              setChoiceD(event.target.value)
                              if (questionSubmitError) setQuestionSubmitError(null)
                            }}
                          />
                        </div>
                      </div>

                      <div className="field field--narrow">
                        <label htmlFor="correct-choice">
                          Correct Choice <span aria-hidden="true">*</span>
                        </label>
                        <select
                          id="correct-choice"
                          name="correctChoice"
                          required
                          value={correctChoice}
                          disabled={isSubmittingQuestion}
                          onChange={(event) => {
                            setCorrectChoice(event.target.value as ChoiceOption | '')
                            if (questionSubmitError) setQuestionSubmitError(null)
                          }}
                        >
                          <option value="">Select correct choice</option>
                          <option value="A">A</option>
                          <option value="B">B</option>
                          <option value="C">C</option>
                          <option value="D">D</option>
                        </select>
                      </div>
                    </div>
                  ) : (
                    <div className="descriptive-fields">
                      <div className="field">
                        <label htmlFor="model-answer">Model Answer (optional)</label>
                        <textarea
                          id="model-answer"
                          name="modelAnswer"
                          rows={3}
                          maxLength={10000}
                          value={modelAnswer}
                          disabled={isSubmittingQuestion}
                          placeholder="Optional reference answer for grading"
                          onChange={(event) => {
                            setModelAnswer(event.target.value)
                            if (questionSubmitError) setQuestionSubmitError(null)
                          }}
                        />
                        <span className="field-hint">Optional, up to 10,000 characters.</span>
                      </div>

                      <div className="field">
                        <label htmlFor="grading-guidelines">Grading Guidelines (optional)</label>
                        <textarea
                          id="grading-guidelines"
                          name="gradingGuidelines"
                          rows={3}
                          maxLength={10000}
                          value={gradingGuidelines}
                          disabled={isSubmittingQuestion}
                          placeholder="Optional rubric or key points for manual/AI grading"
                          onChange={(event) => {
                            setGradingGuidelines(event.target.value)
                            if (questionSubmitError) setQuestionSubmitError(null)
                          }}
                        />
                        <span className="field-hint">Optional, up to 10,000 characters.</span>
                      </div>
                    </div>
                  )}

                  {questionSubmitError && (
                    <p className="alert alert--error" role="alert">
                      {questionSubmitError}
                    </p>
                  )}

                  {questionSubmitSuccess && (
                    <p className="alert alert--success" role="status">
                      {questionSubmitSuccess}
                    </p>
                  )}

                  <div className="form-actions">
                    <button
                      type="submit"
                      className="primary-button"
                      disabled={isSubmittingQuestion}
                    >
                      {isSubmittingQuestion ? 'Saving question...' : 'Add Question'}
                    </button>
                  </div>
                </form>

                <hr className="section-divider" />

                <div>
                  <h3 className="subsection-heading">Saved Questions ({questions.length})</h3>

                  {isLoadingQuestions && (
                    <p className="alert alert--info" role="status">
                      Loading questions...
                    </p>
                  )}

                  {questionLoadError && (
                    <p className="alert alert--error" role="alert">
                      {questionLoadError}
                    </p>
                  )}

                  {!isLoadingQuestions && !questionLoadError && questions.length === 0 && (
                    <p className="empty-state">No questions have been added to this exam yet.</p>
                  )}

                  {!questionLoadError && questions.length > 0 && (
                    <ol className="question-list">
                      {questions.map((question) => (
                        <li key={question.id} className="question-card">
                          <div className="question-card-header">
                            <div className="question-badges">
                              <span className="order-badge">Q{question.questionOrder}</span>
                              <span
                                className={`type-badge type-badge--${question.questionType.toLowerCase()}`}
                              >
                                {question.questionType}
                              </span>
                              <span className="points-badge">{question.points} pts</span>
                            </div>
                          </div>

                          <p className="question-prompt">{question.questionText}</p>

                          {question.questionType === 'MCQ' ? (
                            <ul className="question-choices">
                              {(
                                [
                                  ['A', question.choiceA],
                                  ['B', question.choiceB],
                                  ['C', question.choiceC],
                                  ['D', question.choiceD],
                                ] as const
                              ).map(([label, text]) => {
                                const isCorrect = question.correctChoice === label
                                return (
                                  <li
                                    key={label}
                                    className={`choice-item ${
                                      isCorrect ? 'choice-item--correct' : ''
                                    }`}
                                  >
                                    <span className="choice-key">{label}.</span>
                                    <span>{text}</span>
                                    {isCorrect && <span className="correct-pill">Correct</span>}
                                  </li>
                                )
                              })}
                            </ul>
                          ) : (
                            <div className="descriptive-details">
                              {question.modelAnswer && (
                                <div className="descriptive-block">
                                  <strong>Model Answer</strong>
                                  <p>{question.modelAnswer}</p>
                                </div>
                              )}
                              {question.gradingGuidelines && (
                                <div className="descriptive-block">
                                  <strong>Grading Guidelines</strong>
                                  <p>{question.gradingGuidelines}</p>
                                </div>
                              )}
                              {!question.modelAnswer && !question.gradingGuidelines && (
                                <p className="field-hint">
                                  No model answer or grading guidelines provided.
                                </p>
                              )}
                            </div>
                          )}
                        </li>
                      ))}
                    </ol>
                  )}
                </div>
              </div>
            )}
          </section>

          <section className="teacher-exam-studio__saved-trigger">
            <div>
              <span className="teacher-exam-studio__eyebrow">EXAM LIBRARY</span>
              <h2>Your Saved Exams</h2>
              <p>Open your exams to manage questions, review details or publish drafts.</p>
            </div>
            <button
              type="button"
              className="primary-button"
              onClick={() => setIsSavedExamsOpen(true)}
            >
              <span>View Saved Exams ({exams.length})</span>
            </button>
          </section>

          {isSavedExamsOpen && (
            <div
              className="teacher-exam-modal-backdrop"
              onClick={() => setIsSavedExamsOpen(false)}
            >
              <div
                className="teacher-exam-modal"
                role="dialog"
                aria-modal="true"
                aria-labelledby="saved-exams-heading"
                onClick={(event) => event.stopPropagation()}
              >
                <div className="teacher-exam-modal__top">
                  <div>
                    <span className="teacher-exam-studio__eyebrow">YOUR LIBRARY</span>
                    <h2>Saved Exams</h2>
                    <p>{exams.length} exam{exams.length === 1 ? '' : 's'} in your workspace</p>
                  </div>
                  <button
                    type="button"
                    className="secondary-button"
                    aria-label="Close saved exams"
                    onClick={() => setIsSavedExamsOpen(false)}
                  >
                    ✕
                  </button>
                </div>

                <section className="panel" aria-labelledby="saved-exams-heading">
            <div className="panel-header">
              <h2 id="saved-exams-heading">Saved Exams</h2>
              <button
                type="button"
                className="secondary-button"
                onClick={refreshExams}
                disabled={isLoadingExams || isSubmittingExam}
              >
                {isLoadingExams ? 'Refreshing...' : 'Refresh'}
              </button>
            </div>

            {isLoadingExams && (
              <p className="alert alert--info" role="status">
                Loading exams...
              </p>
            )}

            {loadError && (
              <p className="alert alert--error" role="alert">
                {loadError}
              </p>
            )}

            {!isLoadingExams && !loadError && exams.length === 0 && (
              <p className="empty-state">No exams have been created yet.</p>
            )}

            {!loadError && exams.length > 0 && (
              <ul className="exam-list">
                {exams.map((exam) => {
                  const isSelected = exam.id === selectedExamId
                  return (
                    <li
                      key={exam.id}
                      className={`exam-card ${isSelected ? 'exam-card--selected' : ''}`}
                    >
                      <div className="exam-card-header">
                        <div className="exam-card-title-group">
                          <h3>{exam.title}</h3>
                          <span
                            className={`status-badge status-badge--${exam.status.toLowerCase()}`}
                          >
                            {exam.status}
                          </span>
                        </div>

                        <button
                          type="button"
                          className={isSelected ? 'primary-button' : 'secondary-button'}
                          aria-pressed={isSelected}
                          onClick={() => handleSelectExam(exam.id)}
                        >
                          {isSelected ? 'Selected' : 'Manage Questions'}
                        </button>
                        {exam.status === 'DRAFT' && (
                          <button
                            type="button"
                            className="primary-button"
                            disabled={publishingExamId !== null}
                            onClick={() => handlePublishExam(exam.id)}
                          >
                            {publishingExamId === exam.id ? 'Publishing...' : 'Publish'}
                          </button>
                        )}
                      </div>

                      {publishError?.examId === exam.id && (
                        <p className="alert alert--error" role="alert">
                          {publishError.message}
                        </p>
                      )}

                      {exam.description && (
                        <p className="exam-description">{exam.description}</p>
                      )}

                      <dl className="exam-meta">
                        <div>
                          <dt>Duration</dt>
                          <dd>{exam.durationMinutes} min</dd>
                        </div>
                        <div>
                          <dt>Allowed attempts</dt>
                          <dd>{exam.attemptLimit}</dd>
                        </div>
                        <div>
                          <dt>Created</dt>
                          <dd>{formatTimestamp(exam.createdAt)}</dd>
                        </div>
                        <div>
                          <dt>Updated</dt>
                          <dd>{formatTimestamp(exam.updatedAt)}</dd>
                        </div>
                        <div>
                          <dt>ID</dt>
                          <dd className="exam-id">{exam.id}</dd>
                        </div>
                      </dl>
                    </li>
                  )
                })}
              </ul>
            )}
          </section>
              </div>
            </div>
          )}
          </div>
        )}
        </div>
        </TeacherDashboardPage>
  )

  return (
    <main className="exora-page">
        {location.pathname !== '/login' &&
  location.pathname !== '/register' &&
  location.pathname !== '/admin' &&
  location.pathname !== '/teacher' &&
  location.pathname !== '/student' &&
  authenticatedUser?.role !== 'STUDENT' && (
      <header className="exora-header">
  <div className="exora-header-brand">
    <h1>Exora</h1>
    <p className="exora-subtitle">{headerSubtitle}</p>
  </div>

  <div className="exora-header-actions">
    {authenticatedUser && (
      <nav className="form-actions" aria-label="View switcher">
        {authenticatedUser.role === 'ADMIN' && (
          <button
            type="button"
            className={location.pathname === '/admin' ? 'primary-button' : 'secondary-button'}
            aria-pressed={location.pathname === '/admin'}
            onClick={() => navigate('/admin')}
          >
            Admin Dashboard
          </button>
        )}

        {(authenticatedUser.role === 'TEACHER' || authenticatedUser.role === 'ADMIN') && (
          <button
            type="button"
            className={location.pathname === '/teacher' ? 'primary-button' : 'secondary-button'}
            aria-pressed={location.pathname === '/teacher'}
            onClick={() => navigate('/teacher')}
          >
            Teacher Studio
          </button>
        )}

        <button
          type="button"
          className="secondary-button"
          onClick={handleHeaderLogout}
          disabled={isLoggingOut}
        >
          {isLoggingOut ? 'Signing out...' : 'Log Out'}
        </button>
      </nav>
    )}

  </div>
</header>
      )}

      {isCheckingSession ? (
        <div className="exam-layout">
          <section className="panel auth-panel">
            <p className="alert alert--info" role="status">
              Checking session...
            </p>
          </section>
        </div>
      ) : (
        <Routes>
          <Route
            path="/"
            element={
              authenticatedUser ? (
                <Navigate to={getHomePathForRole(authenticatedUser.role)} replace />
              ) : (
                <Navigate to="/login" replace />
              )
            }
          />
          <Route
            path="/login"
            element={
              authenticatedUser ? (
                <Navigate to={getHomePathForRole(authenticatedUser.role)} replace />
              ) : (
                <LoginPage
                  onLoginSuccess={handleLoginSuccess}
                  notice={authNotice}
                  onDismissNotice={() => setAuthNotice(null)}
                />
              )
            }
          />
          <Route
            path="/register"
            element={
              authenticatedUser ? (
                <Navigate to={getHomePathForRole(authenticatedUser.role)} replace />
              ) : (
                <StudentRegisterPage />
              )
            }
          />
          <Route
            path="/student"
            element={
              authenticatedUser?.role === 'STUDENT' ? (
              <StudentHomePage
  student={authenticatedUser}
  onSignedOut={handleSignedOut}/>
              ) : (
                <Navigate
                  to={authenticatedUser ? getHomePathForRole(authenticatedUser.role) : '/login'}
                  replace
                />
              )
            }
          />
          <Route
            path="/teacher"
            element={
              authenticatedUser &&
              (authenticatedUser.role === 'TEACHER' || authenticatedUser.role === 'ADMIN') ? (
                teacherStudioView
              ) : (
                <Navigate
                  to={authenticatedUser ? getHomePathForRole(authenticatedUser.role) : '/login'}
                  replace
                />
              )
            }
          />
          <Route
            path="/admin"
            element={
              authenticatedUser?.role === 'ADMIN' ? (
                <AdminDashboardPage
                admin={authenticatedUser}
                onSignedOut={handleSignedOut}
                onLogout={handleHeaderLogout}
                isLoggingOut={isLoggingOut}
/>
              ) : (
                <Navigate
                  to={authenticatedUser ? getHomePathForRole(authenticatedUser.role) : '/login'}
                  replace
                />
              )
            }
          />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      )}
    </main>
  )
}

export default App