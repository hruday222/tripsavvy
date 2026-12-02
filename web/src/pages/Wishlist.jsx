import { Link as RouterLink } from 'react-router-dom';
import { Box, Button, Container, Skeleton, Typography } from '@mui/material';
import Header from '../components/Header';
import PlaceCard from '../components/PlaceCard';
import { useToast } from '../context/ToastContext';
import { useWishlist } from '../hooks/useWishlist';

export default function Wishlist() {
  const { items, ids, loading, toggle } = useWishlist();
  const { notify } = useToast();

  const remove = async (place) => {
    try {
      await toggle(place);
      notify(`Removed ${place.name}`);
    } catch {
      notify('Could not remove that place. Please try again.', 'error');
    }
  };

  return (
    <>
      <Header wishlistCount={items.length} />
      <Container maxWidth="lg" sx={{ py: 4 }}>
        <Typography variant="h4" component="h1" gutterBottom>Your wishlist</Typography>

        {loading ? (
          <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: 'repeat(auto-fill, minmax(380px, 1fr))' }}>
            {[0, 1, 2].map((i) => <Skeleton key={i} variant="rounded" height={140} />)}
          </Box>
        ) : items.length === 0 ? (
          <Box sx={{ textAlign: 'center', py: 8 }}>
            <Typography variant="h6" gutterBottom>Nothing saved yet</Typography>
            <Typography color="text.secondary" sx={{ mb: 2 }}>Tap the heart on any place to keep it here.</Typography>
            <Button component={RouterLink} to="/explore" variant="contained">Explore places</Button>
          </Box>
        ) : (
          <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: 'repeat(auto-fill, minmax(380px, 1fr))' }}>
            {items.map((p) => (
              <PlaceCard key={p.id} place={{ cuisines: [], reviews: 0, rating: 0, ...p }} saved={ids.has(p.id)} onToggleSave={remove} />
            ))}
          </Box>
        )}
      </Container>
    </>
  );
}
