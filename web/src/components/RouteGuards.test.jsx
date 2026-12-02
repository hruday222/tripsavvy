import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { RedirectIfAuthed, RequireAuth } from './RouteGuards';
import { useAuth } from '../context/AuthContext';

vi.mock('../context/AuthContext', () => ({ useAuth: vi.fn() }));

const renderAt = (path) =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route element={<RedirectIfAuthed />}><Route path="/login" element={<div>login page</div>} /></Route>
        <Route element={<RequireAuth />}><Route path="/explore" element={<div>explore page</div>} /></Route>
      </Routes>
    </MemoryRouter>,
  );

describe('route guards', () => {
  it('shows a spinner (not the login page) while auth state is loading', () => {
    useAuth.mockReturnValue({ user: null, loading: true });
    renderAt('/explore');
    expect(screen.getByLabelText('Loading')).toBeInTheDocument();
    expect(screen.queryByText('login page')).not.toBeInTheDocument();
  });
  it('redirects anonymous users to /login', () => {
    useAuth.mockReturnValue({ user: null, loading: false });
    renderAt('/explore');
    expect(screen.getByText('login page')).toBeInTheDocument();
  });
  it('lets signed-in users through and bounces them off /login', () => {
    useAuth.mockReturnValue({ user: { uid: 'u1' }, loading: false });
    renderAt('/explore');
    expect(screen.getByText('explore page')).toBeInTheDocument();
  });
  it('redirects signed-in users away from /login', () => {
    useAuth.mockReturnValue({ user: { uid: 'u1' }, loading: false });
    renderAt('/login');
    expect(screen.getByText('explore page')).toBeInTheDocument();
  });
});
