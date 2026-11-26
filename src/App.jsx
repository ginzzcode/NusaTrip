import { lazy } from 'react'
import { Route, Routes } from 'react-router-dom'
import RootLayout from './layouts/RootLayout'
import LandingPage from './pages/LandingPage'
import ProtectedRoute from './components/auth/ProtectedRoute'

const ExplorePage = lazy(() => import('./pages/ExplorePage'))
const TripBuilderPage = lazy(() => import('./pages/TripBuilderPage'))
const RecommendationsPage = lazy(() => import('./pages/RecommendationsPage'))
const ItineraryPage = lazy(() => import('./pages/ItineraryPage'))
const MyTripsPage = lazy(() => import('./pages/MyTripsPage'))
const LoginPage = lazy(() => import('./pages/LoginPage'))
const AuthCallbackPage = lazy(() => import('./pages/AuthCallbackPage'))
const AdaptiveOnboardingPage = lazy(() => import('./pages/AdaptiveOnboardingPage'))
const NotFoundPage = lazy(() => import('./pages/NotFoundPage'))
const AboutPage = lazy(() => import('./pages/AboutPage'))
const AdminPage = lazy(() => import('./pages/AdminPage'))

export default function App() {
  return (
    <Routes>
      <Route element={<RootLayout />}>
        {/* Public Routes */}
        <Route index element={<LandingPage />} />
        <Route path="login" element={<LoginPage />} />
        <Route path="auth/callback" element={<AuthCallbackPage />} />
        <Route path="jelajah" element={<ExplorePage />} />
        <Route path="tentang-kami" element={<AboutPage />} />

        {/* Global Authentication Gate: Protected Routes */}
        <Route
          path="onboarding"
          element={
            <ProtectedRoute>
              <AdaptiveOnboardingPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="rencana"
          element={
            <ProtectedRoute>
              <TripBuilderPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="rekomendasi"
          element={
            <ProtectedRoute>
              <RecommendationsPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="itinerary/:id"
          element={
            <ProtectedRoute>
              <ItineraryPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="perjalanan"
          element={
            <ProtectedRoute>
              <MyTripsPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="admin"
          element={
            <ProtectedRoute>
              <AdminPage />
            </ProtectedRoute>
          }
        />
        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  )
}
