import Restaurant from '@mui/icons-material/Restaurant';
import Hotel from '@mui/icons-material/Hotel';
import AccountBalance from '@mui/icons-material/AccountBalance';

// Shared by cards and map pins so a place looks the same in both.
export const TYPE_META = {
  restaurants: { label: 'Restaurant', Icon: Restaurant, color: '#c4572e' },
  hotels: { label: 'Hotel', Icon: Hotel, color: '#2f6f8f' },
  attractions: { label: 'Attraction', Icon: AccountBalance, color: '#5c7f3a' },
};
