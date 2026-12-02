import { memo, useEffect, useRef } from 'react';
import { Box, Button, Card, CardActionArea, Chip, IconButton, Rating, Stack, Tooltip, Typography } from '@mui/material';
import Favorite from '@mui/icons-material/Favorite';
import FavoriteBorder from '@mui/icons-material/FavoriteBorder';
import PlaceOutlined from '@mui/icons-material/PlaceOutlined';

const FALLBACK_IMG = 'data:image/svg+xml;utf8,' + encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" width="240" height="240"><rect width="100%" height="100%" fill="#cfc8bb"/><text x="50%" y="52%" text-anchor="middle" font-size="64">🧭</text></svg>',
);

function PlaceCard({ place, selected = false, saved = false, onToggleSave, onSelect }) {
  const ref = useRef(null);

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
        <Box
          component="img"
          src={place.photo || FALLBACK_IMG}
          alt=""
          loading="lazy"
          onError={(e) => { e.currentTarget.src = FALLBACK_IMG; }}
          sx={{ width: 120, minHeight: 140, objectFit: 'cover', flexShrink: 0 }}
        />
        <Box sx={{ p: 1.5, pr: 5, minWidth: 0, flexGrow: 1 }}>
          <Typography variant="subtitle1" sx={{ fontWeight: 700, lineHeight: 1.25 }} noWrap title={place.name}>
            {place.name}
          </Typography>
          <Stack direction="row" spacing={0.75} sx={{ my: 0.25, alignItems: 'center' }}>
            <Rating value={place.rating} precision={0.5} size="small" readOnly />
            <Typography variant="caption" color="text.secondary">{place.reviews.toLocaleString()} reviews</Typography>
          </Stack>
          <Typography variant="body2" color="text.secondary" noWrap>
            {[place.price, place.ranking].filter(Boolean).join(' · ')}
          </Typography>
          {place.cuisines.length > 0 && (
            <Stack direction="row" spacing={0.5} sx={{ mt: 0.5, overflow: 'hidden' }}>
              {place.cuisines.slice(0, 3).map((c) => <Chip key={c} label={c} size="small" variant="outlined" />)}
            </Stack>
          )}
          {place.address && (
            <Typography variant="caption" color="text.secondary" sx={{ display: 'flex', alignItems: 'center', mt: 0.5 }} noWrap>
              <PlaceOutlined sx={{ fontSize: 14, mr: 0.25, flexShrink: 0 }} />
              <span style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>{place.address}</span>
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

      {(place.webUrl || place.website) && (
        <Stack direction="row" sx={{ position: 'absolute', right: 8, bottom: 6 }}>
          {place.webUrl && <Button size="small" href={place.webUrl} target="_blank" rel="noopener noreferrer">Tripadvisor</Button>}
          {place.website && <Button size="small" href={place.website} target="_blank" rel="noopener noreferrer">Website</Button>}
        </Stack>
      )}
    </Card>
  );
}

export default memo(PlaceCard);
