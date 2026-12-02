import { useState } from 'react';
import { Link as RouterLink } from 'react-router-dom';
import { Alert, Button, Link, Stack, TextField } from '@mui/material';
import AuthLayout from '../components/AuthLayout';
import PasswordField from '../components/PasswordField';
import { useAuth } from '../context/AuthContext';
import { mapAuthError } from '../utils/authErrors';

export default function Signup() {
  const { signUp } = useAuth();
  const [form, setForm] = useState({ name: '', email: '', password: '', confirm: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));
  const mismatch = form.confirm !== '' && form.confirm !== form.password;

  const submit = async (e) => {
    e.preventDefault();
    if (mismatch) return;
    setError('');
    setBusy(true);
    try {
      await signUp(form.name.trim(), form.email.trim(), form.password);
    } catch (err) {
      setError(mapAuthError(err) ?? '');
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthLayout title="Create your account" footer={<>Already have an account? <Link component={RouterLink} to="/login">Log in</Link></>}>
      <Stack component="form" spacing={2} onSubmit={submit} sx={{ mt: 2 }}>
        {error && <Alert severity="error">{error}</Alert>}
        <TextField label="Name" autoComplete="name" value={form.name} onChange={set('name')} fullWidth />
        <TextField label="Email" type="email" autoComplete="email" value={form.email} onChange={set('email')} required fullWidth />
        <PasswordField autoComplete="new-password" value={form.password} onChange={set('password')} helperText="At least 6 characters" />
        <PasswordField label="Confirm password" autoComplete="new-password" value={form.confirm} onChange={set('confirm')} error={mismatch} helperText={mismatch ? 'Passwords do not match' : ' '} />
        <Button type="submit" variant="contained" size="large" disabled={busy || mismatch}>Sign up</Button>
      </Stack>
    </AuthLayout>
  );
}
