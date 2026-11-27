import axios from 'axios'

export class ApiError extends Error {
  constructor(message, status, data) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.data = data
  }
}

const client = axios.create({
  headers: { 'Content-Type': 'application/json' },
  withCredentials: true,
})

client.interceptors.response.use(
  (response) => {
    if (response.status !== 204) {
      const contentType = response.headers['content-type'] || ''
      if (!contentType.includes('application/json')) {
        throw new ApiError('The server returned an unexpected response.', response.status)
      }
    }
    return response
  },
  (error) => {
    if (error.response) {
      const { data, status } = error.response
      if (status === 401 && typeof window !== 'undefined') {
        window.dispatchEvent(new Event('auth:session-expired'))
      }
      return Promise.reject(new ApiError(
        data?.error || 'The request could not be completed.',
        status,
        data,
      ))
    }
    return Promise.reject(new ApiError('Unable to reach the server. Please try again.', 0))
  },
)

export const api = {
  async get(url, config) {
    const response = await client.get(url, config)
    return response.status === 204 ? null : response.data
  },
  async post(url, body) {
    const response = await client.post(url, body)
    return response.status === 204 ? null : response.data
  },
  async put(url, body) {
    const response = await client.put(url, body)
    return response.status === 204 ? null : response.data
  },
  async patch(url, body) {
    const response = await client.patch(url, body)
    return response.status === 204 ? null : response.data
  },
  async delete(url, config) {
    const response = await client.delete(url, config)
    return response.status === 204 ? null : response.data
  },
}
