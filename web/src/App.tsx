import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { Layout } from './components/Layout';
import { ScrollToHash } from './components/ScrollToHash';
import { DashboardPage } from './pages/DashboardPage';
import { LandingPage } from './pages/LandingPage';
import { LoginPage } from './pages/LoginPage';
import { SignUpPage } from './pages/SignUpPage';

function PlaceholderPage({ title }: { title: string }) {
  return (
    <Layout>
      <section className="mx-auto max-w-4xl px-space-6 py-space-24 text-center">
        <h1 className="text-h2-section font-bold text-ink">{title}</h1>
        <p className="mt-space-4 text-body-lg text-ink-secondary">
          This route is wired to the shared payNEXT layout.
        </p>
      </section>
    </Layout>
  );
}

export function App() {
  return (
    <BrowserRouter>
      <ScrollToHash />
      <Routes>
        <Route path="/" element={<LandingPage />} />
        <Route path="/signup" element={<SignUpPage />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/dashboard" element={<DashboardPage />} />
        <Route path="/terms" element={<PlaceholderPage title="Terms of Service" />} />
        <Route path="/privacy" element={<PlaceholderPage title="Privacy Policy" />} />
        <Route path="/licenses" element={<PlaceholderPage title="Licenses" />} />
        <Route path="*" element={<PlaceholderPage title="Page not found" />} />
      </Routes>
    </BrowserRouter>
  );
}
