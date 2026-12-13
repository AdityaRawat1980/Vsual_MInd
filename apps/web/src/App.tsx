import { useEffect } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { ProtectedRoute } from '@/components/auth/ProtectedRoute';
import { LandingPage } from '@/pages/LandingPage';
import { LoginPage } from '@/pages/LoginPage';
import { RegisterPage } from '@/pages/RegisterPage';
import { WorkspacePage } from '@/pages/WorkspacePage';
import { useAuthStore } from '@/store/authStore';
import { applyThemeToDocument, useUiStore } from '@/store/uiStore';

function HomeRoute() {
  const { user, initialized } = useAuthStore();

  if (!initialized) {
    return (
      <div className="flex h-[100dvh] w-full items-center justify-center bg-background text-sm text-muted-foreground">
        Initializing session...
      </div>
    );
  }

  return user ? <WorkspacePage /> : <LandingPage />;
}

export function AppRoutes() {
  return (
    <Routes>
      <Route path="/" element={<HomeRoute />} />
      <Route path="/home" element={<LandingPage />} />
      <Route path="/login" element={<LoginPage />} />
      <Route path="/register" element={<RegisterPage />} />
      <Route
        path="/workspace"
        element={
          <ProtectedRoute>
            <WorkspacePage />
          </ProtectedRoute>
        }
      />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

export function App() {
  const initListener = useAuthStore((s) => s.initListener);
  const theme = useUiStore((s) => s.theme);

  useEffect(() => {
    const unsubscribe = initListener();
    return unsubscribe;
  }, [initListener]);

  useEffect(() => {
    applyThemeToDocument(theme);
  }, [theme]);

  return (
    <BrowserRouter>
      <AppRoutes />
    </BrowserRouter>
  );
}

export default App;
