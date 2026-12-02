import { Suspense, lazy } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { Box, CircularProgress } from '@mui/material';
import { RedirectIfAuthed, RequireAuth } from './components/RouteGuards';
import Login from './pages/Login';
import Signup from './pages/Signup';
import ForgotPassword from './pages/ForgotPassword';
import NotFound from './pages/NotFound';

// Pages are lazy so the login screen stays light. Browsing is public; only the wishlist needs an account.
const Explore = lazy(() => import('./pages/Explore'));
const Wishlist = lazy(() => import('./pages/Wishlist'));

const Fallback = (
  <Box sx={{ minHeight: '100vh', display: 'grid', placeItems: 'center' }}>
    <CircularProgress aria-label="Loading" />
  </Box>
);

export default function App() {
  return (
    <Suspense fallback={Fallback}>
      <Routes>
        <Route element={<RedirectIfAuthed />}>
          <Route path="/login" element={<Login />} />
          <Route path="/signup" element={<Signup />} />
          <Route path="/forgot-password" element={<ForgotPassword />} />
        </Route>
        <Route path="/explore" element={<Explore />} />
        <Route element={<RequireAuth />}>
          <Route path="/wishlist" element={<Wishlist />} />
        </Route>
        <Route path="/" element={<Navigate to="/explore" replace />} />
        <Route path="*" element={<NotFound />} />
      </Routes>
    </Suspense>
  );
}
