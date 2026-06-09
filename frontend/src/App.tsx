import { useState, useEffect } from 'react'
import axios from 'axios'
import './App.css'

interface User {
  id: number
  name: string
}

function App() {
  const [users, setUsers] = useState<User[]>([])
  const [name, setName] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  // API Base URL - will use backend service endpoint
  const API_URL = '/api'

  // Fetch users from backend
  const fetchUsers = async () => {
    try {
      setLoading(true)
      setError('')
      const response = await axios.get(`${API_URL}/users`)
      setUsers(response.data)
    } catch (err) {
      setError('Failed to fetch users. Make sure the backend is running.')
      console.error('Error fetching users:', err)
    } finally {
      setLoading(false)
    }
  }

  // Create a new user
  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!name.trim()) {
      setError('Name cannot be empty')
      return
    }

    try {
      setError('')
      const response = await axios.post(`${API_URL}/users`, { name })
      setUsers([...users, response.data])
      setName('')
    } catch (err) {
      setError('Failed to create user')
      console.error('Error creating user:', err)
    }
  }

  // Fetch users on component mount
  useEffect(() => {
    fetchUsers()
  }, [])

  return (
    <div className="container">
      <div className="header">
        <h1>User Management</h1>
        <p>Frontend connecting to Express Backend</p>
      </div>

      <div className="card">
        <h2>Add New User</h2>
        <form onSubmit={handleCreateUser}>
          <div className="form-group">
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Enter user name"
              className="input"
            />
            <button type="submit" className="button">
              Add User
            </button>
          </div>
        </form>
      </div>

      {error && <div className="error">{error}</div>}

      <div className="card">
        <h2>Users List</h2>
        {loading ? (
          <p className="loading">Loading...</p>
        ) : users.length === 0 ? (
          <p className="empty">No users found. Create one to get started!</p>
        ) : (
          <ul className="users-list">
            {users.map((user) => (
              <li key={user.id} className="user-item">
                <span className="user-id">#{user.id}</span>
                <span className="user-name">{user.name}</span>
              </li>
            ))}
          </ul>
        )}
      </div>

    </div>
  )
}

export default App
