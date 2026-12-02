import { useState } from 'react';
import { Link as RouterLink } from 'react-router-dom';
import { Alert, Button, Link, Stack, TextField } from '@mui/material';
import AuthLayout from '../components/AuthLayout';
import { useAuth } from '../context/AuthContext';
import { mapAuthError } from '../utils/authErrors';

export default function ForgotPassword() {
  const { resetPassword } = useAuth();
  const [email, setEmail] = useState('');
  const [status, setStatus] = useState({ type: '', message: '' });
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      await resetPassword(email.trim());
      setStatus({ type: 'success', message: 'If an account exists for that email, a reset link is on its way.' });
    } catch (err) {
      setStatus({ type: 'error', message: mapAuthError(err) ?? '' });
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthLayout title="Reset your password" subtitle="We'll email you a reset link." footer={<Link component={RouterLink} to="/login">Back to log in</Link>}>
      <Stack component="form" spacing={2} onSubmit={submit}>
        {status.message && <Alert severity={status.type}>{status.message}</Alert>}
        <TextField label="Email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} required fullWidth />
        <Button type="submit" variant="contained" size="large" disabled={busy}>Send reset link</Button>
      </Stack>
    </AuthLayout>
  );
}
