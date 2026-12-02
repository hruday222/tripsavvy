import { Link, Typography } from '@mui/material';

// OpenStreetMap's licence (ODbL) requires crediting the data; Geoapify asks to be credited as the provider.
export default function Attribution({ sx }) {
  return (
    <Typography variant="caption" color="text.secondary" component="p" sx={{ textAlign: 'center', ...sx }}>
      Place data ©{' '}
      <Link href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer" color="inherit">OpenStreetMap contributors</Link>
      {' · '}powered by{' '}
      <Link href="https://www.geoapify.com/" target="_blank" rel="noopener noreferrer" color="inherit">Geoapify</Link>
    </Typography>
  );
}
