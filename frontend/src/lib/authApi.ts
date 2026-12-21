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

export function getApiBaseUrl(): string {
  const configuredApiBaseUrl = import.meta.env.VITE_API_BASE_URL?.trim()
  return (
    configuredApiBaseUrl || (import.meta.env.DEV ? 'http://127.0.0.1:8080' : '')
  ).replace(/\/+$/, '')
}

export function getCsrfToken(): string | null {
  const cookie = document.cookie.split('; ').find((item) => item.startsWith('XSRF-TOKEN='))
  return cookie ? decodeURIComponent(cookie.substring('XSRF-TOKEN='.length)) : null
}

export function getCsrfHeaders(): Record<string, string> {
  const token = getCsrfToken()
  return token ? { 'X-XSRF-TOKEN': token } : {}
}

export async function ensureCsrfToken(apiBaseUrl: string): Promise<void> {
  if (!apiBaseUrl || getCsrfToken()) {
    return
  }

  await fetch(`${apiBaseUrl}/api/health`, { credentials: 'include' })
}

export async function extractErrorMessage(response: Response, fallback: string): Promise<string> {
  try {
    const data: unknown = await response.json()
    if (typeof data === 'object' && data !== null) {
      const record = data as Record<string, unknown>
      if (typeof record.errors === 'object' && record.errors !== null) {
        const firstFieldError = Object.values(record.errors).find(
          (value): value is string => typeof value === 'string' && value.trim().length > 0,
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
    // Fall back to HTTP status message if the response body is not JSON.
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

export async function fetchCurrentUser(apiBaseUrl: string): Promise<AuthenticatedUser | null> {
  const response = await fetch(`${apiBaseUrl}/api/auth/me`, {
    credentials: 'include',
  })

  if (response.status === 401) {
    return null
  }

  if (!response.ok) {
    throw new Error(await extractErrorMessage(response, 'Failed to verify current session'))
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
    throw new Error(await extractErrorMessage(response, 'Failed to create teacher account'))
  }

  return (await response.json()) as TeacherAccount
}

export async function fetchTeacherAccounts(apiBaseUrl: string): Promise<TeacherAccount[]> {
  const response = await fetch(`${apiBaseUrl}/api/admin/teachers`, {
    credentials: 'include',
  })

  if (!response.ok) {
    throw new Error(await extractErrorMessage(response, 'Failed to load teacher accounts'))
  }

  const data: unknown = await response.json()
  if (!Array.isArray(data)) {
    throw new Error('Unexpected response format when loading teacher accounts.')
  }
  return data as TeacherAccount[]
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
