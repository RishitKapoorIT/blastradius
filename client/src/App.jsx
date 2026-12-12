import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext.jsx';
import { ThemeProvider } from './context/ThemeContext.jsx';
import { Layout } from './components/Layout.jsx';
import { LoginPage } from './pages/LoginPage.jsx';
import { WelcomePage } from './pages/WelcomePage.jsx';
import { OverviewPage } from './pages/OverviewPage.jsx';
import { ServicesPage } from './pages/ServicesPage.jsx';
import { ServiceDetailPage } from './pages/ServiceDetailPage.jsx';
import { DeploymentsPage } from './pages/DeploymentsPage.jsx';

function ProtectedRoute({ children }) {
  const { user, loading } = useAuth();

  if (loading) {
    return <div className="container muted">Loading session...</div>;
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  return children;
}

function HomeGate() {
  const { user, loading } = useAuth();

  if (loading) {
    return <div className="container muted">Loading session...</div>;
  }

  if (!user) {
    return <WelcomePage />;
  }

  return <Layout />;
}

export default function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <BrowserRouter>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route element={<HomeGate />}>
            <Route path="/" element={<OverviewPage />} />
          </Route>
          <Route
            element={
              <ProtectedRoute>
                <Layout />
              </ProtectedRoute>
            }
          >
            <Route path="/services" element={<ServicesPage />} />
            <Route path="/services/:id" element={<ServiceDetailPage />} />
            <Route path="/deployments" element={<DeploymentsPage />} />
          </Route>
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
    </ThemeProvider>
  );
}
