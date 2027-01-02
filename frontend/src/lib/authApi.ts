export type UserRole = 'STUDENT' | 'TEACHER' | 'ADMIN'

export interface AuthenticatedUser {
  id: number | null
  fullName: string
  email: string
  role: UserRole
}

export interface RegisterStudentResponse {
  id: number
  fullName: string
  email: string
  role: UserRole
  createdAt: string
}

export interface TeacherAccount {
  id: number
  fullName: string
  email: string
  role: UserRole
  createdAt: string
}
export interface AdminExam {
  id: string
  title: string
  description: string | null
  status: string
  durationMinutes: number
  attemptLimit: number
  createdAt: string
  teacherId: number | null
  teacherName: string
  teacherEmail: string | null
}

export interface TeacherClassroom {
  id: string
  name: string
  joinCode: string
  createdAt: string
}

export interface StudentClassroom {
  id: string
  name: string
}

export interface ExamAssignment {
  id: string
  classroomId: string
  examId: string
  examTitle: string
  assignedAt: string
}

export interface PublishedExam {
  id: string
  title: string
  description: string | null
  durationMinutes: number | null
  availableFrom: string | null
  availableUntil: string | null
  status: string
}

export interface StudentQuestion {
  id: string
  examId: string
  questionType: string
  questionText: string
  choiceA: string | null
  choiceB: string | null
  choiceC: string | null
  choiceD: string | null
  points: number
  questionOrder: number
}

export interface ExamAttemptResponse {
  attemptId: string
  examId: string
  startedAt: string
  expiresAt: string
  submittedAt: string | null
  status: 'IN_PROGRESS' | 'SUBMITTED' | 'TIME_EXPIRED'
  marksObtained: number | null
  totalMarks: number | null
}

export interface SaveAnswerResponse {
  answerId: string
  questionId: string
  message: string
}

export function getApiBaseUrl(): string {
  const configuredApiBaseUrl = import.meta.env.VITE_API_BASE_URL?.trim()

  return (
    configuredApiBaseUrl || (import.meta.env.DEV ? 'http://127.0.0.1:8080' : '')
  ).replace(/\/+$/, '')
}

export function getCsrfToken(): string | null {
  const cookie = document.cookie
    .split('; ')
    .find((item) => item.startsWith('XSRF-TOKEN='))

  return cookie
    ? decodeURIComponent(cookie.substring('XSRF-TOKEN='.length))
    : null
}

export function getCsrfHeaders(): Record<string, string> {
  const token = getCsrfToken()
  return token ? { 'X-XSRF-TOKEN': token } : {}
}

export async function ensureCsrfToken(apiBaseUrl: string): Promise<void> {
  if (!apiBaseUrl || getCsrfToken()) {
    return
  }

  await fetch(`${apiBaseUrl}/api/health`, {
    credentials: 'include',
  })
}

export async function extractErrorMessage(
  response: Response,
  fallback: string,
): Promise<string> {
  try {
    const data: unknown = await response.json()

    if (typeof data === 'object' && data !== null) {
      const record = data as Record<string, unknown>

      if (typeof record.errors === 'object' && record.errors !== null) {
        const firstFieldError = Object.values(record.errors).find(
          (value): value is string =>
            typeof value === 'string' && value.trim().length > 0,
        )

        if (firstFieldError) {
          return firstFieldError
        }
      }

      if (typeof record.detail === 'string' && record.detail.trim()) {
        return record.detail
      }

      if (typeof record.message === 'string' && record.message.trim()) {
        return record.message
      }

      if (typeof record.error === 'string' && record.error.trim()) {
        return `${record.error} (HTTP ${response.status})`
      }
    }
  } catch {
    // Fall back to HTTP status message.
  }

  return `${fallback} (HTTP ${response.status})`
}

export async function registerStudent(
  apiBaseUrl: string,
  fullName: string,
  email: string,
  password: string,
  confirmPassword: string,
): Promise<RegisterStudentResponse> {
  await ensureCsrfToken(apiBaseUrl)

  const response = await fetch(`${apiBaseUrl}/api/auth/register/student`, {
    method: 'POST',
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      ...getCsrfHeaders(),
    },
    body: JSON.stringify({ fullName, email, password, confirmPassword }),
  })

  if (!response.ok) {
    throw new Error(await extractErrorMessage(response, 'Failed to register'))
  }

  return (await response.json()) as RegisterStudentResponse
}

export async function loginAccount(
  apiBaseUrl: string,
  email: string,
  password: string,
): Promise<AuthenticatedUser> {
  await ensureCsrfToken(apiBaseUrl)

  const response = await fetch(`${apiBaseUrl}/api/auth/login`, {
    method: 'POST',
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      ...getCsrfHeaders(),
    },
    body: JSON.stringify({ email, password }),
  })

  if (!response.ok) {
    throw new Error(await extractErrorMessage(response, 'Failed to sign in'))
  }

  return (await response.json()) as AuthenticatedUser
}

export async function fetchCurrentUser(
  apiBaseUrl: string,
): Promise<AuthenticatedUser | null> {
  const response = await fetch(`${apiBaseUrl}/api/auth/me`, {
    credentials: 'include',
  })

  if (response.status === 401) {
    return null
  }

  if (!response.ok) {
    throw new Error(
      await extractErrorMessage(response, 'Failed to verify current session'),
    )
  }

  return (await response.json()) as AuthenticatedUser
}

export async function logoutAccount(apiBaseUrl: string): Promise<void> {
  await ensureCsrfToken(apiBaseUrl)

  const response = await fetch(`${apiBaseUrl}/api/auth/logout`, {
    method: 'POST',
    credentials: 'include',
    headers: getCsrfHeaders(),
  })

  if (!response.ok) {
    throw new Error(await extractErrorMessage(response, 'Failed to sign out'))
  }
}

export async function createTeacherAccount(
  apiBaseUrl: string,
  fullName: string,
  email: string,
  password: string,
): Promise<TeacherAccount> {
  await ensureCsrfToken(apiBaseUrl)

  const response = await fetch(`${apiBaseUrl}/api/admin/teachers`, {
    method: 'POST',
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      ...getCsrfHeaders(),
    },
    body: JSON.stringify({ fullName, email, password }),
  })

  if (!response.ok) {
    throw new Error(
      await extractErrorMessage(response, 'Failed to create teacher account'),
    )
  }

  return (await response.json()) as TeacherAccount
}

export async function fetchTeacherAccounts(
  apiBaseUrl: string,
): Promise<TeacherAccount[]> {
  const response = await fetch(`${apiBaseUrl}/api/admin/teachers`, {
    credentials: 'include',
  })

  if (!response.ok) {
    throw new Error(
      await extractErrorMessage(response, 'Failed to load teacher accounts'),
    )
  }

  const data: unknown = await response.json()

  if (!Array.isArray(data)) {
    throw new Error('Unexpected response format when loading teacher accounts.')
  }

  return data as TeacherAccount[]
}
export async function fetchAdminExams(
  apiBaseUrl: string,
): Promise<AdminExam[]> {
  const response = await fetch(`${apiBaseUrl}/api/admin/exams`, {
    credentials: 'include',
  })

  if (!response.ok) {
    throw new Error(
      await extractErrorMessage(response, 'Failed to load exams'),
    )
  }

  const data: unknown = await response.json()

  if (!Array.isArray(data)) {
    throw new Error('Unexpected response format when loading exams.')
  }

  return data as AdminExam[]
}

export async function archiveAdminExam(
  apiBaseUrl: string,
  examId: string,
): Promise<AdminExam> {
  const response = await fetch(`${apiBaseUrl}/api/exams/${examId}/archive`, {
    method: 'PATCH',
    credentials: 'include',
    headers: {
      ...getCsrfHeaders(),
    },
  })

  if (!response.ok) {
    throw new Error(
      await extractErrorMessage(response, 'Failed to archive exam'),
    )
  }

  return (await response.json()) as AdminExam
}

export async function fetchTeacherClassrooms(
  apiBaseUrl: string,
): Promise<TeacherClassroom[]> {
  const response = await fetch(`${apiBaseUrl}/api/teacher/classrooms`, {
    credentials: 'include',
  })

  if (!response.ok) {
    throw new Error(
      await extractErrorMessage(response, 'Failed to load classrooms'),
    )
  }

  const data: unknown = await response.json()

  if (!Array.isArray(data)) {
    throw new Error('Unexpected response format when loading classrooms.')
  }

  return data as TeacherClassroom[]
}

export async function createTeacherClassroom(
  apiBaseUrl: string,
  name: string,
): Promise<TeacherClassroom> {
  await ensureCsrfToken(apiBaseUrl)

  const response = await fetch(`${apiBaseUrl}/api/teacher/classrooms`, {
    method: 'POST',
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      ...getCsrfHeaders(),
    },
    body: JSON.stringify({ name }),
  })

  if (!response.ok) {
    throw new Error(
      await extractErrorMessage(response, 'Failed to create classroom'),
    )
  }

  return (await response.json()) as TeacherClassroom
}

export async function fetchClassroomAssignments(
  apiBaseUrl: string,
  classroomId: string,
): Promise<ExamAssignment[]> {
  const response = await fetch(
    `${apiBaseUrl}/api/teacher/classrooms/${classroomId}/exams`,
    {
      credentials: 'include',
    },
  )

  if (!response.ok) {
    throw new Error(
      await extractErrorMessage(response, 'Failed to load assigned exams'),
    )
  }

  const data: unknown = await response.json()

  if (!Array.isArray(data)) {
    throw new Error('Unexpected response format when loading assigned exams.')
  }

  return data as ExamAssignment[]
}

export async function assignExamToClassroom(
  apiBaseUrl: string,
  classroomId: string,
  examId: string,
): Promise<ExamAssignment> {
  await ensureCsrfToken(apiBaseUrl)

  const response = await fetch(
    `${apiBaseUrl}/api/teacher/classrooms/${classroomId}/exams/${examId}`,
    {
      method: 'POST',
      credentials: 'include',
      headers: getCsrfHeaders(),
    },
  )

  if (!response.ok) {
    throw new Error(
      await extractErrorMessage(response, 'Failed to assign exam'),
    )
  }

  return (await response.json()) as ExamAssignment
}

export async function fetchStudentClassrooms(
  apiBaseUrl: string,
): Promise<StudentClassroom[]> {
  const response = await fetch(`${apiBaseUrl}/api/student/classrooms`, {
    credentials: 'include',
  })

  if (!response.ok) {
    throw new Error(
      await extractErrorMessage(response, 'Failed to load your classrooms'),
    )
  }

  const data: unknown = await response.json()

  if (!Array.isArray(data)) {
    throw new Error('Unexpected response format when loading classrooms.')
  }

  return data as StudentClassroom[]
}

export async function joinStudentClassroom(
  apiBaseUrl: string,
  joinCode: string,
): Promise<StudentClassroom> {
  await ensureCsrfToken(apiBaseUrl)

  const response = await fetch(
    `${apiBaseUrl}/api/student/classrooms/join`,
    {
      method: 'POST',
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
        ...getCsrfHeaders(),
      },
      body: JSON.stringify({ joinCode }),
    },
  )

  if (!response.ok) {
    throw new Error(
      await extractErrorMessage(response, 'Failed to join classroom'),
    )
  }

  return (await response.json()) as StudentClassroom
}

export async function fetchPublishedExams(
  apiBaseUrl: string,
): Promise<PublishedExam[]> {
  const response = await fetch(`${apiBaseUrl}/api/student/exams`, {
    credentials: 'include',
  })

  if (!response.ok) {
    throw new Error(
      await extractErrorMessage(response, 'Failed to load published exams'),
    )
  }

  const data: unknown = await response.json()

  if (!Array.isArray(data)) {
    throw new Error('Unexpected response format when loading published exams.')
  }

  return data as PublishedExam[]
}
export async function fetchStudentClassroomExams(
  apiBaseUrl: string,
  classroomId: string,
): Promise<PublishedExam[]> {
  const response = await fetch(
    `${apiBaseUrl}/api/student/exams/classrooms/${classroomId}/exams`,
    {
      credentials: 'include',
    },
  )

  if (!response.ok) {
    throw new Error(
      await extractErrorMessage(
        response,
        'Failed to load classroom exams',
      ),
    )
  }

  const data: unknown = await response.json()

  if (!Array.isArray(data)) {
    throw new Error(
      'Unexpected response format when loading classroom exams.',
    )
  }

  return data as PublishedExam[]
}
export async function fetchStudentExamQuestions(
  apiBaseUrl: string,
  attemptId: string,
): Promise<StudentQuestion[]> {
  const response = await fetch(
    `${apiBaseUrl}/api/student/attempts/${attemptId}/questions`,
    {
      credentials: 'include',
    },
  )

  if (!response.ok) {
    throw new Error(
      await extractErrorMessage(response, 'Failed to load exam questions'),
    )
  }

  const data: unknown = await response.json()

  if (!Array.isArray(data)) {
    throw new Error('Unexpected response format when loading exam questions.')
  }

  return data as StudentQuestion[]
}

export async function fetchActiveExamAttempt(
  apiBaseUrl: string,
  examId: string,
): Promise<ExamAttemptResponse | null> {
  const response = await fetch(
    `${apiBaseUrl}/api/student/exams/${examId}/attempts/active`,
    {
      credentials: 'include',
    },
  )

  if (response.status === 404) {
    return null
  }

  if (!response.ok) {
    throw new Error(
      await extractErrorMessage(
        response,
        'Failed to check active exam attempt',
      ),
    )
  }

  return (await response.json()) as ExamAttemptResponse
}

export async function startExamAttempt(
  apiBaseUrl: string,
  examId: string,
): Promise<ExamAttemptResponse> {
  await ensureCsrfToken(apiBaseUrl)

  const response = await fetch(
    `${apiBaseUrl}/api/student/exams/${examId}/attempts`,
    {
      method: 'POST',
      credentials: 'include',
      headers: getCsrfHeaders(),
    },
  )

  if (!response.ok) {
    throw new Error(
      await extractErrorMessage(response, 'Failed to start exam'),
    )
  }

  return (await response.json()) as ExamAttemptResponse
}

export async function saveExamAnswer(
  apiBaseUrl: string,
  attemptId: string,
  questionId: string,
  answer: string,
  isMcq: boolean,
): Promise<SaveAnswerResponse> {
  await ensureCsrfToken(apiBaseUrl)

  const response = await fetch(
    `${apiBaseUrl}/api/student/attempts/${attemptId}/answers`,
    {
      method: 'POST',
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
        ...getCsrfHeaders(),
      },
      body: JSON.stringify({
        questionId,
        selectedChoice: isMcq ? answer : null,
        answerText: isMcq ? null : answer,
      }),
    },
  )

  if (!response.ok) {
    throw new Error(
      await extractErrorMessage(response, 'Failed to save answer'),
    )
  }

  return (await response.json()) as SaveAnswerResponse
}

export async function submitExamAttempt(
  apiBaseUrl: string,
  attemptId: string,
): Promise<ExamAttemptResponse> {
  await ensureCsrfToken(apiBaseUrl)

  const response = await fetch(
    `${apiBaseUrl}/api/student/attempts/${attemptId}/submit`,
    {
      method: 'POST',
      credentials: 'include',
      headers: getCsrfHeaders(),
    },
  )

  if (!response.ok) {
    throw new Error(
      await extractErrorMessage(response, 'Failed to submit exam'),
    )
  }

  return (await response.json()) as ExamAttemptResponse
}
export type MonitoringEventType =
  | 'TAB_HIDDEN'
  | 'WINDOW_BLUR'
  | 'FULLSCREEN_EXIT'

export interface MonitoringEventResponse {
  eventId: string
  eventType: MonitoringEventType
  occurredAt: string
}

export async function recordMonitoringEvent(
  apiBaseUrl: string,
  attemptId: string,
  eventType: MonitoringEventType,
): Promise<MonitoringEventResponse> {
  await ensureCsrfToken(apiBaseUrl)

  const response = await fetch(
    `${apiBaseUrl}/api/student/attempts/${attemptId}/monitoring-events`,
    {
      method: 'POST',
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
        ...getCsrfHeaders(),
      },
      body: JSON.stringify({ eventType }),
    },
  )

  if (!response.ok) {
    throw new Error(
      await extractErrorMessage(response, 'Failed to record monitoring event'),
    )
  }

  return (await response.json()) as MonitoringEventResponse
}
export function getHomePathForRole(role: UserRole): string {
  switch (role) {
    case 'ADMIN':
      return '/admin'
    case 'TEACHER':
      return '/teacher'
    case 'STUDENT':
    default:
      return '/student'
  }
}