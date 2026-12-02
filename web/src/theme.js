import { createTheme } from '@mui/material/styles';

const display = '"Fraunces Variable", Georgia, serif';
const body = '"DM Sans", system-ui, -apple-system, "Segoe UI", sans-serif';

export function createAppTheme(mode) {
  const dark = mode === 'dark';
  return createTheme({
    palette: {
      mode,
      primary: { main: dark ? '#5fb8b0' : '#0f5c5c' },
      secondary: { main: dark ? '#e58a6b' : '#b5482a' },
      background: dark
        ? { default: '#10171a', paper: '#182126' }
        : { default: '#f6f1e9', paper: '#fffdf9' },
    },
    shape: { borderRadius: 10 },
    typography: {
      fontFamily: body,
      h1: { fontFamily: display, fontWeight: 600 },
      h2: { fontFamily: display, fontWeight: 600 },
      h3: { fontFamily: display, fontWeight: 600 },
      h4: { fontFamily: display, fontWeight: 600 },
      h5: { fontFamily: display, fontWeight: 600 },
      h6: { fontFamily: display, fontWeight: 600 },
      button: { textTransform: 'none', fontWeight: 600 },
    },
    components: {
      MuiAppBar: { defaultProps: { elevation: 0, color: 'inherit' } },
      MuiButton: { defaultProps: { disableElevation: true } },
    },
  });
}
