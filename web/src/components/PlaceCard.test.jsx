import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import PlaceCard from './PlaceCard';

const place = {
  id: 'restaurants:abc', type: 'restaurants', name: 'Seeds Lounge', lat: 19.07, lng: 72.87,
  categories: ['catering.restaurant'], address: '1 Lake Rd', city: 'Mumbai', website: null, phone: null,
  openingHours: 'Mo-Su 09:00-22:00', cuisine: ['thai'], quality: 3,
};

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
    render(<PlaceCard place={place} saved onToggleSave={() => { }} />);
    expect(screen.getByRole('button', { name: /remove seeds lounge/i })).toHaveAttribute('aria-pressed', 'true');
  });
  it('shows what the data has and tolerates what it lacks', () => {
    const bare = { ...place, id: 'hotels:x', type: 'hotels', cuisine: [], categories: ['accommodation.hotel'], address: null, city: null, openingHours: null };
    render(<PlaceCard place={bare} />);
    expect(screen.getByText('Hotel', { selector: 'span.MuiChip-label' })).toBeInTheDocument();
    expect(screen.queryByText(/Lake Rd/)).not.toBeInTheDocument();
  });
  it('selects the place when the card body is clicked', async () => {
    const onSelect = vi.fn();
    render(<PlaceCard place={place} onSelect={onSelect} />);
    await userEvent.click(screen.getByText('Seeds Lounge'));
    expect(onSelect).toHaveBeenCalledWith(place);
  });
  it('normalizes a bare website domain into an external HTTPS link', () => {
    render(
      <PlaceCard
        place={{ ...place, website: 'www.example.com' }}
      />,
    );

    const link = screen.getByRole('link', {
      name: /visit seeds lounge website/i,
    });

    expect(link).toHaveAttribute('href', 'https://www.example.com/');
    expect(link).toHaveAttribute('target', '_blank');
    expect(link).toHaveAttribute('rel', 'noopener noreferrer');
  });

  it('does not render a website link for an unsafe URL', () => {
    render(
      <PlaceCard
        place={{ ...place, website: 'javascript:alert(1)' }}
      />,
    );

    expect(screen.queryByRole('link', { name: /visit seeds lounge website/i }))
      .not.toBeInTheDocument();
  });

  it('does not render a website link when the provider has no website', () => {
    render(
      <PlaceCard
        place={{ ...place, website: null }}
      />,
    );

    expect(screen.queryByRole('link', { name: /visit seeds lounge website/i }))
      .not.toBeInTheDocument();
  });


  it('renders long place names without applying single-line truncation', () => {
    const longName = 'The Very Interesting Restaurant With A Long Business Name';

    render(
      <PlaceCard
        place={{ ...place, name: longName }}
      />,
    );

    const heading = screen.getByText(longName);

    expect(heading).toBeInTheDocument();
    expect(heading).not.toHaveClass('MuiTypography-noWrap');
  });

  it('renders long addresses and opening hours without single-line truncation', () => {
    const longAddress = 'Building 12, Floor 4, Western Express Highway, Goregaon East, Mumbai';
    const longHours = 'Monday to Sunday, 09:00 AM to 11:30 PM, including public holidays';

    render(
      <PlaceCard
        place={{
          ...place,
          address: longAddress,
          city: '',
          openingHours: longHours,
        }}
      />,
    );

    expect(screen.getByText(longAddress)).not.toHaveClass('MuiTypography-noWrap');
    expect(screen.getByText(longHours)).not.toHaveClass('MuiTypography-noWrap');
  });

  it('wraps category tags instead of hiding overflowing tags', () => {
    render(
      <PlaceCard
        place={{
          ...place,
          cuisine: ['thai', 'indian', 'chinese'],
        }}
      />,
    );

    expect(screen.getByText('thai')).toBeInTheDocument();
    expect(screen.getByText('indian')).toBeInTheDocument();
    expect(screen.getByText('chinese')).toBeInTheDocument();
  });
});
