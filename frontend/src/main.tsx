import React from 'react'
import ReactDOM from 'react-dom/client'
import { createBrowserRouter, Navigate, RouterProvider } from 'react-router-dom'
import App from './App.tsx'
import Dashboard from './pages/Dashboard.tsx'
import ZoneDetail from './pages/ZoneDetail.tsx'
import Schedules from './pages/Schedules.tsx'
import Simulator from './pages/Simulator.tsx'
import Events from './pages/Events.tsx'
import Users from './pages/Users.tsx'
import Login from './pages/Login.tsx'
import { isAdmin, isAuthenticated } from './auth'
import './index.css'

function RequireAuth({ children }: { children: React.ReactNode }) {
  return isAuthenticated() ? <>{children}</> : <Navigate to="/login" replace />;
}

function RequireAdmin({ children }: { children: React.ReactNode }) {
  return isAdmin() ? <>{children}</> : <Navigate to="/" replace />;
}

const router = createBrowserRouter([
  {
    path: '/login',
    element: <Login />,
  },
  {
    path: '/',
    element: <RequireAuth><App /></RequireAuth>,
    children: [
      { index: true, element: <Dashboard /> },
      { path: 'zones/:id', element: <ZoneDetail /> },
      { path: 'schedules', element: <Schedules /> },
      { path: 'simulator', element: <RequireAdmin><Simulator /></RequireAdmin> },
      { path: 'events', element: <Events /> },
      { path: 'users', element: <RequireAdmin><Users /></RequireAdmin> },
    ],
  },
])

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <RouterProvider router={router} />
  </React.StrictMode>,
)
