import axios from 'axios'

export const AUTH_TOKEN_KEY = 'ira_auth_token'

const apiBaseUrl = import.meta.env.DEV
  ? ''
  : import.meta.env.VITE_API_BASE_URL || 'http://127.0.0.1:8000'

export const apiClient = axios.create({
  baseURL: apiBaseUrl,
  timeout: 25000,
  headers: {
    'Content-Type': 'application/json',
  },
})

apiClient.interceptors.request.use((config) => {
  try {
    const token = localStorage.getItem(AUTH_TOKEN_KEY)
    if (token) {
      config.headers.Authorization = `Bearer ${token}`
    }
  } catch {
    // Ignore storage access errors
  }
  return config
})

function normalizeApiError(error) {
  if (error.response) {
    const detail = error.response.data?.detail || error.response.statusText
    return {
      message: typeof detail === 'string' ? detail : 'Backend request failed.',
      status: error.response.status,
      isNetworkError: false,
    }
  }
  return {
    message:
      'Unable to reach backend API. Ensure FastAPI is running on http://127.0.0.1:8000.',
    status: null,
    isNetworkError: true,
  }
}

export async function fetchGoogleAuthConfig() {
  try {
    const { data } = await apiClient.get('/api/auth/google/config')
    return data
  } catch (error) {
    throw normalizeApiError(error)
  }
}

export async function exchangeGoogleCode(code, redirectUri) {
  try {
    const { data } = await apiClient.post('/api/auth/google/callback', {
      code,
      redirect_uri: redirectUri,
    })
    return data
  } catch (error) {
    throw normalizeApiError(error)
  }
}

export async function fetchCurrentUser() {
  try {
    const { data } = await apiClient.get('/api/auth/me')
    return data
  } catch (error) {
    throw normalizeApiError(error)
  }
}

export async function fetchSystemHealth() {
  try {
    const { data } = await apiClient.get('/api/incidents/health')
    return data
  } catch (error) {
    throw normalizeApiError(error)
  }
}

export async function fetchIncidentHistory(
  query = 'production incident root cause resolution',
  budget = 'mid',
) {
  try {
    const { data } = await apiClient.get('/api/incidents/history', {
      params: { query, budget },
    })
    return data
  } catch (error) {
    throw normalizeApiError(error)
  }
}

export async function analyzeIncident(payload) {
  try {
    const { data } = await apiClient.post('/api/incidents/analyze', payload, {
      timeout: 60000,
    })
    return data
  } catch (error) {
    throw normalizeApiError(error)
  }
}

export async function resolveIncident(payload) {
  try {
    const { data } = await apiClient.post('/api/incidents/resolve', payload)
    return data
  } catch (error) {
    throw normalizeApiError(error)
  }
}
