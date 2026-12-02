import { Link as RouterLink } from 'react-router-dom';
import { Box, Button, Typography } from '@mui/material';

export default function NotFound() {
  return (
    <Box sx={{ minHeight: '100vh', display: 'grid', placeItems: 'center', textAlign: 'center', p: 3 }}>
      <Box>
        <Typography variant="h3" gutterBottom>Lost?</Typography>
        <Typography color="text.secondary" sx={{ mb: 2 }}>That page doesn't exist.</Typography>
        <Button component={RouterLink} to="/explore" variant="contained">Back to Explore</Button>
      </Box>
    </Box>
  );
}
