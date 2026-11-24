import React, { createContext, useContext, useState, useEffect } from 'react'
import { login as apiLogin, logout as apiLogout } from '../lib/api'

const AuthContext = createContext(null)

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null)
  const [token, setToken] = useState(null)
  const [loading, setLoading] = useState(true)

  // Helper to parse JWT payload without external library
  const parseJwt = (tokenStr) => {
    try {
      const base64Url = tokenStr.split('.')[1]
      if (!base64Url) return null
      const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/')
      const jsonPayload = decodeURIComponent(
        atob(base64)
          .split('')
          .map((c) => '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2))
          .join('')
      )
      return JSON.parse(jsonPayload)
    } catch {
      return null
    }
  }

  // Check token and user on initial mount
  useEffect(() => {
    const initializeAuth = () => {
      try {
        const storedToken = localStorage.getItem('ems_token')
        const storedUser = localStorage.getItem('ems_user')

        if (storedToken) {
          const payload = parseJwt(storedToken)
          // If token has exp and is expired, clear auth
          if (payload && payload.exp && payload.exp * 1000 < Date.now()) {
            localStorage.removeItem('ems_token')
            localStorage.removeItem('ems_user')
            setUser(null)
            setToken(null)
          } else {
            setToken(storedToken)
            if (storedUser) {
              setUser(JSON.parse(storedUser))
            } else if (payload) {
              setUser({
                id: payload.id || payload.sub,
                username: payload.username || payload.email,
                role: payload.role || 'STAFF'
              })
            }
          }
        }
      } catch (err) {
        console.error('Failed to restore authentication state:', err)
        localStorage.removeItem('ems_token')
        localStorage.removeItem('ems_user')
      } finally {
        setLoading(false)
      }
    }

    initializeAuth()
  }, [])

  const login = async (credentials) => {
    const data = await apiLogin(credentials)
    // Server might return { token, user } or { accessToken, user } or { data: { token, user } }
    const authToken = data.token || data.accessToken || data.data?.token
    const authUser = data.user || data.data?.user || {
      username: credentials.username || credentials.email,
      role: 'STAFF'
    }

    if (authToken) {
      localStorage.setItem('ems_token', authToken)
      setToken(authToken)
    }
    if (authUser) {
      localStorage.setItem('ems_user', JSON.stringify(authUser))
      setUser(authUser)
    }

    return data
  }

  const logout = async () => {
    try {
      await apiLogout()
    } finally {
      localStorage.removeItem('ems_token')
      localStorage.removeItem('ems_user')
      setUser(null)
      setToken(null)
    }
  }

  const value = {
    user,
    token,
    isAuthenticated: Boolean(token && user),
    loading,
    login,
    logout
  }

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export const useAuth = () => {
  const context = useContext(AuthContext)
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider')
  }
  return context
}

export default AuthContext
