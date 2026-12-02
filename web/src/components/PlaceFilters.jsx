import { FormControl, InputLabel, MenuItem, Select, Stack, ToggleButton, ToggleButtonGroup } from '@mui/material';
import { SORT_OPTIONS } from '../utils/places';

const PLACE_TYPES = [
  { value: 'restaurants', label: 'Restaurants' },
  { value: 'hotels', label: 'Hotels' },
  { value: 'attractions', label: 'Attractions' },
];

const RATINGS = [
  { value: 0, label: 'Any rating' },
  { value: 3, label: '3.0+' },
  { value: 4, label: '4.0+' },
  { value: 4.5, label: '4.5+' },
];

export default function PlaceFilters({ type, onType, minRating, onMinRating, sort, onSort }) {
  return (
    <Stack spacing={1.5}>
      <ToggleButtonGroup value={type} exclusive fullWidth size="small" color="primary" onChange={(_, v) => v && onType(v)} aria-label="Place type">
        {PLACE_TYPES.map((t) => <ToggleButton key={t.value} value={t.value}>{t.label}</ToggleButton>)}
      </ToggleButtonGroup>
      <Stack direction="row" spacing={1}>
        <FormControl size="small" fullWidth>
          <InputLabel id="rating-label">Rating</InputLabel>
          <Select labelId="rating-label" label="Rating" value={minRating} onChange={(e) => onMinRating(e.target.value)}>
            {RATINGS.map((r) => <MenuItem key={r.value} value={r.value}>{r.label}</MenuItem>)}
          </Select>
        </FormControl>
        <FormControl size="small" fullWidth>
          <InputLabel id="sort-label">Sort</InputLabel>
          <Select labelId="sort-label" label="Sort" value={sort} onChange={(e) => onSort(e.target.value)}>
            {Object.entries(SORT_OPTIONS).map(([v, l]) => <MenuItem key={v} value={v}>{l}</MenuItem>)}
          </Select>
        </FormControl>
      </Stack>
    </Stack>
  );
}
