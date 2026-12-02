import { ToggleButton, ToggleButtonGroup } from '@mui/material';
import { TYPE_META } from './typeMeta';

export default function PlaceFilters({ type, onType }) {
  return (
    <ToggleButtonGroup value={type} exclusive fullWidth size="small" color="primary" onChange={(_, v) => v && onType(v)} aria-label="Place type">
      {Object.entries(TYPE_META).map(([value, m]) => <ToggleButton key={value} value={value}>{m.label}s</ToggleButton>)}
    </ToggleButtonGroup>
  );
}
