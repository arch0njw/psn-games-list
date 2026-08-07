import { Routes, Route } from 'react-router-dom';
import LoginPage from './features/auth/LoginPage';
import { useAuthStatus } from './features/auth/useAuthStatus';

function LibraryPlaceholder() {
  return <div className="p-4">You&apos;re connected. Library view coming soon.</div>;
}

export default function App() {
  const { data: authStatus, isLoading } = useAuthStatus();

  if (isLoading) {
    return <div className="p-4">Loading…</div>;
  }

  return (
    <Routes>
      <Route
        path="/"
        element={authStatus?.authenticated ? <LibraryPlaceholder /> : <LoginPage />}
      />
    </Routes>
  );
}
