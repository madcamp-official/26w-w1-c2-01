import { Routes, Route } from 'react-router'

import { AuthLayout, ProtectedRoute } from './components/AuthLayout'
import MainLayout from './components/layout/MainLayout'

import HomePage from './pages/HomePage'
import LoginPage from './pages/LoginPage'
import CreatePage from './pages/CreatePage'
import MatchPage from './pages/MatchPage'
import VotePage from './pages/VotePage'
import ResultPage from './pages/ResultPage'
import ArchivePage from './pages/ArchivePage'
import CaseListPage from './pages/CaseListPage'
import ReplayPage from './pages/ReplayPage'
import ActivityPage from './pages/ActivityPage'
import NotFoundPage from './pages/NotFoundPage'

function App() {
  return (
    <Routes>
      <Route element={<AuthLayout />}>
        <Route element={<MainLayout />}>
          <Route path="/" element={<HomePage />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/archive" element={<ArchivePage />} />
          <Route path="/records" element={<CaseListPage />} />
          <Route path="/archive/:id" element={<ReplayPage />} />
          <Route path="/result/:id" element={<ResultPage />} />
          <Route element={<ProtectedRoute />}>
            <Route path="/create" element={<CreatePage />} />
            <Route path="/match" element={<MatchPage />} />
            <Route path="/vote/:id" element={<VotePage />} />
            <Route path="/activity" element={<ActivityPage />} />
          </Route>
          <Route path="*" element={<NotFoundPage />} />
        </Route>
      </Route>
    </Routes>
  )
}

export default App