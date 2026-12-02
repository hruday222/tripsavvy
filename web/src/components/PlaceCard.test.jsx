import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import PlaceCard from './PlaceCard';

const place = { id: '1', name: 'Seeds Lounge', rating: 4.5, reviews: 410, price: '$$', ranking: '#3 of 100', photo: null, address: '1 Lake Rd', cuisines: ['Thai'], webUrl: null, website: null };

describe('PlaceCard', () => {
  it('toggles the wishlist with an accessible, stateful button', async () => {
    const onToggleSave = vi.fn();
    render(<PlaceCard place={place} saved={false} onToggleSave={onToggleSave} />);
    const btn = screen.getByRole('button', { name: /save seeds lounge/i });
    expect(btn).toHaveAttribute('aria-pressed', 'false');
    await userEvent.click(btn);
    expect(onToggleSave).toHaveBeenCalledWith(place);
  });
  it('reflects the saved state', () => {
    render(<PlaceCard place={place} saved onToggleSave={() => {}} />);
    expect(screen.getByRole('button', { name: /remove seeds lounge/i })).toHaveAttribute('aria-pressed', 'true');
  });
});
