import { useState } from 'react';
import { Link as RouterLink } from 'react-router-dom';
import { Alert, Button, Divider, Link, Stack, TextField } from '@mui/material';
import GoogleIcon from '@mui/icons-material/Google';
import AuthLayout from '../components/AuthLayout';
import PasswordField from '../components/PasswordField';
import { useAuth } from '../context/AuthContext';
import { mapAuthError } from '../utils/authErrors';

export default function Login() {
  const { logIn, googleSignIn } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const run = async (action) => {
    setError('');
    setBusy(true);
    try {
      await action();
      // RedirectIfAuthed navigates once Firebase reports the session.
    } catch (err) {
      setError(mapAuthError(err) ?? '');
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthLayout
      title="Welcome back"
      subtitle="Log in to see your saved places."
      footer={<>New here? <Link component={RouterLink} to="/signup">Create an account</Link></>}
    >
      <Stack component="form" spacing={2} onSubmit={(e) => { e.preventDefault(); run(() => logIn(email.trim(), password)); }}>
        {error && <Alert severity="error">{error}</Alert>}
        <TextField label="Email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} required fullWidth />
        <PasswordField autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} />
        <Link component={RouterLink} to="/forgot-password" variant="body2" sx={{ alignSelf: 'flex-end' }}>Forgot password?</Link>
        <Button type="submit" variant="contained" size="large" disabled={busy}>Log in</Button>
        <Divider>or</Divider>
        <Button variant="outlined" size="large" startIcon={<GoogleIcon />} disabled={busy} onClick={() => run(googleSignIn)}>
          Continue with Google
        </Button>
      </Stack>
    </AuthLayout>
  );
}
