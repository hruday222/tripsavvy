import { Box, Paper, Typography } from '@mui/material';

export default function AuthLayout({ title, subtitle, children, footer }) {
  return (
    <Box sx={{ minHeight: '100vh', display: 'grid', placeItems: 'center', p: 2 }}>
      <Box sx={{ width: '100%', maxWidth: 420 }}>
        <Typography variant="h4" component="div" sx={{ color: 'primary.main', mb: 3, textAlign: 'center' }}>Trip Savvy</Typography>
        <Paper variant="outlined" sx={{ p: 4 }}>
          <Typography variant="h5" component="h1">{title}</Typography>
          {subtitle && <Typography color="text.secondary" sx={{ mb: 2 }}>{subtitle}</Typography>}
          {children}
        </Paper>
        {footer && <Typography variant="body2" sx={{ textAlign: 'center', mt: 2 }}>{footer}</Typography>}
      </Box>
    </Box>
  );
}
