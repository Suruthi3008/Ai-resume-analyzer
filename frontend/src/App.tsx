import { ComponentType, lazy, Suspense } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { AppShell } from './components/layout/AppShell';
import { LoadingState } from './components/ui/StateMessages';
import { ProtectedRoute, PublicOnlyRoute } from './routes/ProtectedRoute';
import { LoginPage } from './pages/auth/LoginPage';
import { SignupPage } from './pages/auth/SignupPage';
import { NotFoundPage } from './pages/NotFoundPage';

// Each page is its own chunk, so charting code only loads on the screens that use it.
function lazyNamed(loader: () => Promise<Record<string, unknown>>, name: string) {
  return lazy(() => loader().then((module) => ({ default: module[name] as ComponentType })));
}

const DashboardPage = lazyNamed(() => import('./pages/DashboardPage'), 'DashboardPage');
const ApplicationsPage = lazyNamed(() => import('./pages/applications/ApplicationsPage'), 'ApplicationsPage');
const AddApplicationPage = lazyNamed(() => import('./pages/applications/AddApplicationPage'), 'AddApplicationPage');
const ApplicationDetailPage = lazyNamed(() => import('./pages/applications/ApplicationDetailPage'), 'ApplicationDetailPage');
const ResumePage = lazyNamed(() => import('./pages/resume/ResumePage'), 'ResumePage');
const AIAnalyzerPage = lazyNamed(() => import('./pages/ai/AIAnalyzerPage'), 'AIAnalyzerPage');
const InterviewPrepPage = lazyNamed(() => import('./pages/ai/InterviewPrepPage'), 'InterviewPrepPage');
const AnalyticsPage = lazyNamed(() => import('./pages/analytics/AnalyticsPage'), 'AnalyticsPage');
const CareerInsightsPage = lazyNamed(() => import('./pages/insights/CareerInsightsPage'), 'CareerInsightsPage');
const NotificationsPage = lazyNamed(() => import('./pages/notifications/NotificationsPage'), 'NotificationsPage');
const SettingsPage = lazyNamed(() => import('./pages/settings/SettingsPage'), 'SettingsPage');

export default function App() {
  return (
    <AuthProvider>
      <Suspense
        fallback={
          <div className="flex min-h-screen items-center justify-center">
            <LoadingState message="Loading..." />
          </div>
        }
      >
        <Routes>
          <Route element={<PublicOnlyRoute />}>
            <Route path="/login" element={<LoginPage />} />
            <Route path="/signup" element={<SignupPage />} />
          </Route>

          <Route element={<ProtectedRoute />}>
            <Route element={<AppShell />}>
              <Route path="/dashboard" element={<DashboardPage />} />
              <Route path="/applications" element={<ApplicationsPage />} />
              <Route path="/applications/new" element={<AddApplicationPage />} />
              <Route path="/applications/:id" element={<ApplicationDetailPage />} />
              <Route path="/resume" element={<ResumePage />} />
              <Route path="/ai-analyzer" element={<AIAnalyzerPage />} />
              <Route path="/interview-prep" element={<InterviewPrepPage />} />
              <Route path="/analytics" element={<AnalyticsPage />} />
              <Route path="/career-insights" element={<CareerInsightsPage />} />
              <Route path="/notifications" element={<NotificationsPage />} />
              <Route path="/settings" element={<SettingsPage />} />
            </Route>
          </Route>

          <Route path="/" element={<Navigate to="/dashboard" replace />} />
          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </Suspense>
    </AuthProvider>
  );
}
