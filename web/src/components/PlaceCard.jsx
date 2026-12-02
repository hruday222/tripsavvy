import { memo, useEffect, useRef } from 'react';
import { Box, Button, Card, CardActionArea, Chip, IconButton, Stack, Tooltip, Typography } from '@mui/material';
import Favorite from '@mui/icons-material/Favorite';
import FavoriteBorder from '@mui/icons-material/FavoriteBorder';
import PlaceOutlined from '@mui/icons-material/PlaceOutlined';
import ScheduleOutlined from '@mui/icons-material/ScheduleOutlined';
import { TYPE_META } from './typeMeta';
import { placeTags } from '../utils/places';
import { normalizeWebsiteUrl } from '../utils/websiteUrl';

function PlaceCard({ place, selected = false, saved = false, onToggleSave, onSelect }) {
  const ref = useRef(null);
  const meta = TYPE_META[place.type] ?? TYPE_META.attractions;
  const Icon = meta.Icon;
  const tags = placeTags(place);
  const addressLine = [place.address, place.city].filter(Boolean).join(', ');
  const websiteUrl = normalizeWebsiteUrl(place.website);

  useEffect(() => {
    if (selected) ref.current?.scrollIntoView?.({ behavior: 'smooth', block: 'nearest' });
  }, [selected]);

  return (
    <Card
      ref={ref}
      variant="outlined"
      sx={{ display: 'flex', borderColor: selected ? 'primary.main' : 'divider', borderWidth: selected ? 2 : 1, position: 'relative' }}
    >
      <CardActionArea
        onClick={() => onSelect?.(place)}
        disabled={!onSelect}
        sx={{ display: 'flex', alignItems: 'stretch', justifyContent: 'flex-start', flexGrow: 1, '&.Mui-disabled': { opacity: 1 } }}
      >
        {/* No photos in the data: a per-category colour block keeps the three types visually distinct. */}
        <Box aria-hidden sx={{ width: 72, minHeight: 112, flexShrink: 0, display: 'grid', placeItems: 'center', bgcolor: meta.color, color: '#fff' }}>
          <Icon fontSize="large" />
        </Box>
        <Box sx={{ p: 1.5, pr: 5, minWidth: 0, flexGrow: 1 }}>
          <Typography variant="subtitle1" sx={{ fontWeight: 700, lineHeight: 1.25 }} noWrap title={place.name}>
            {place.name}
          </Typography>
          <Typography variant="caption" color="text.secondary">{meta.label}</Typography>
          {tags.length > 0 && (
            <Stack direction="row" spacing={0.5} sx={{ mt: 0.5, overflow: 'hidden' }}>
              {tags.map((t) => <Chip key={t} label={t} size="small" variant="outlined" />)}
            </Stack>
          )}
          {addressLine && (
            <Typography variant="caption" color="text.secondary" sx={{ display: 'flex', alignItems: 'center', mt: 0.5 }} noWrap>
              <PlaceOutlined sx={{ fontSize: 14, mr: 0.25, flexShrink: 0 }} />
              <span style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>{addressLine}</span>
            </Typography>
          )}
          {place.openingHours && (
            <Typography variant="caption" color="text.secondary" sx={{ display: 'flex', alignItems: 'center' }} noWrap>
              <ScheduleOutlined sx={{ fontSize: 14, mr: 0.25, flexShrink: 0 }} />
              <span style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>{place.openingHours}</span>
            </Typography>
          )}
        </Box>
      </CardActionArea>

      <Tooltip title={saved ? 'Remove from wishlist' : 'Save to wishlist'}>
        <IconButton
          onClick={() => onToggleSave?.(place)}
          aria-label={saved ? `Remove ${place.name} from wishlist` : `Save ${place.name} to wishlist`}
          aria-pressed={saved}
          sx={{ position: 'absolute', top: 4, right: 4, color: saved ? 'secondary.main' : 'text.secondary' }}
        >
          {saved ? <Favorite /> : <FavoriteBorder />}
        </IconButton>
      </Tooltip>

      {websiteUrl && (
      <Button
        size="small"
        component="a"
        href={websiteUrl}
        target="_blank"
        rel="noopener noreferrer"
        aria-label={`Visit ${place.name} website (opens in a new tab)`}
        sx={{ position: 'absolute', right: 8, bottom: 6 }}
        onClick={(event) => event.stopPropagation()}
      >
        Website
      </Button>
    )}
    </Card>
  );
}

export default memo(PlaceCard);
