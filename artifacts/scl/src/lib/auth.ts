// Simple JWT-based auth for admin panel (replaces next-auth)
// Token stored in localStorage

export interface AdminSession {
  email: string
  role: string
}

export function getAdminSession(): AdminSession | null {
  try {
    const token = localStorage.getItem('scl_admin_token')
    if (!token) return null
    const payload = JSON.parse(atob(token.split('.')[1]))
    if (payload.exp && payload.exp * 1000 < Date.now()) {
      localStorage.removeItem('scl_admin_token')
      return null
    }
    return { email: payload.email, role: payload.role || 'admin' }
  } catch {
    return null
  }
}

export function setAdminToken(token: string) {
  localStorage.setItem('scl_admin_token', token)
}

export function clearAdminSession() {
  localStorage.removeItem('scl_admin_token')
}

export function getAuthHeaders(): Record<string, string> {
  const token = localStorage.getItem('scl_admin_token')
  if (!token) return {}
  return { Authorization: `Bearer ${token}` }
}
