
import { memo, useEffect, useRef } from 'react';
import {
  Box,
  Button,
  Card,
  CardActionArea,
  Chip,
  IconButton,
  Stack,
  Tooltip,
  Typography,
} from '@mui/material';
import Favorite from '@mui/icons-material/Favorite';
import FavoriteBorder from '@mui/icons-material/FavoriteBorder';
import PlaceOutlined from '@mui/icons-material/PlaceOutlined';
import ScheduleOutlined from '@mui/icons-material/ScheduleOutlined';
import { TYPE_META } from './typeMeta';
import { placeTags } from '../utils/places';
import { normalizeWebsiteUrl } from '../utils/websiteUrl';

function PlaceCard({
  place,
  selected = false,
  saved = false,
  onToggleSave,
  onSelect,
}) {
  const ref = useRef(null);
  const meta = TYPE_META[place.type] ?? TYPE_META.attractions;
  const Icon = meta.Icon;
  const tags = placeTags(place);
  const addressLine = [place.address, place.city].filter(Boolean).join(', ');
  const websiteUrl = normalizeWebsiteUrl(place.website);

  useEffect(() => {
    if (selected) {
      ref.current?.scrollIntoView?.({
        behavior: 'smooth',
        block: 'nearest',
      });
    }
  }, [selected]);

  return (
    <Card
      ref={ref}
      variant="outlined"
      sx={{
        minWidth: 0,
        overflow: 'hidden',
        borderColor: selected ? 'primary.main' : 'divider',
        borderWidth: selected ? 2 : 1,
      }}
    >
      {/* Main content and wishlist action */}
      <Box sx={{ display: 'flex', alignItems: 'stretch', minWidth: 0 }}>
        <CardActionArea
          onClick={() => onSelect?.(place)}
          disabled={!onSelect}
          sx={{
            display: 'flex',
            alignItems: 'stretch',
            justifyContent: 'flex-start',
            flex: 1,
            minWidth: 0,
            '&.Mui-disabled': { opacity: 1 },
          }}
        >
          {/* Category illustration until real place photos are integrated. */}
          <Box
            aria-hidden
            sx={{
              width: 72,
              minHeight: 116,
              flexShrink: 0,
              display: 'grid',
              placeItems: 'center',
              bgcolor: meta.color,
              color: '#fff',
            }}
          >
            <Icon fontSize="large" />
          </Box>

          <Box
            sx={{
              p: 1.5,
              minWidth: 0,
              flex: 1,
              display: 'flex',
              flexDirection: 'column',
              gap: 0.5,
              justifyContent: 'center',
            }}
          >
            <Typography
              variant="subtitle1"
              sx={{
                fontWeight: 700,
                lineHeight: 1.3,
                overflowWrap: 'anywhere',
              }}
              title={place.name}
            >
              {place.name}
            </Typography>

            <Typography variant="caption" color="text.secondary">
              {meta.label}
            </Typography>

            {tags.length > 0 && (
              <Stack
                direction="row"
                spacing={0.5}
                useFlexGap
                sx={{
                  mt: 0.25,
                  flexWrap: 'wrap',
                  minWidth: 0,
                }}
              >
                {tags.map((tag) => (
                  <Chip
                    key={tag}
                    label={tag}
                    size="small"
                    variant="outlined"
                    sx={{ maxWidth: '100%' }}
                  />
                ))}
              </Stack>
            )}

            {addressLine && (
              <Stack
                direction="row"
                spacing={0.5}
                sx={{ minWidth: 0, mt: 0.25, alignItems: 'flex-start', }}
              >
                <PlaceOutlined
                  sx={{
                    fontSize: 15,
                    mt: '2px',
                    flexShrink: 0,
                    color: 'text.secondary',
                  }}
                />
                <Typography
                  variant="caption"
                  color="text.secondary"
                  sx={{
                    minWidth: 0,
                    whiteSpace: 'normal',
                    overflowWrap: 'anywhere',
                    display: '-webkit-box',
                    WebkitBoxOrient: 'vertical',
                    WebkitLineClamp: 2,
                    overflow: 'hidden',
                  }}
                  title={addressLine}
                >
                  {addressLine}
                </Typography>
              </Stack>
            )}

            {place.openingHours && (
              <Stack
                direction="row"
                spacing={0.5}
                sx={{ minWidth: 0, alignItems: 'flex-start' }}
              >
                <ScheduleOutlined
                  sx={{
                    fontSize: 15,
                    mt: '2px',
                    flexShrink: 0,
                    color: 'text.secondary',
                  }}
                />
                <Typography
                  variant="caption"
                  color="text.secondary"
                  sx={{
                    minWidth: 0,
                    whiteSpace: 'normal',
                    overflowWrap: 'anywhere',
                    display: '-webkit-box',
                    WebkitBoxOrient: 'vertical',
                    WebkitLineClamp: 2,
                    overflow: 'hidden',
                  }}
                  title={place.openingHours}
                >
                  {place.openingHours}
                </Typography>
              </Stack>
            )}
          </Box>
        </CardActionArea>

        {/* Keep the wishlist action outside the clickable card body. */}
        <Box
          sx={{
            width: 44,
            flexShrink: 0,
            display: 'flex',
            justifyContent: 'center',
            alignItems: 'flex-start',
            pt: 0.5,
          }}
        >
          <Tooltip title={saved ? 'Remove from wishlist' : 'Save to wishlist'}>
            <IconButton
              onClick={() => onToggleSave?.(place)}
              aria-label={
                saved
                  ? `Remove ${place.name} from wishlist`
                  : `Save ${place.name} to wishlist`
              }
              aria-pressed={saved}
              size="small"
              sx={{
                color: saved ? 'secondary.main' : 'text.secondary',
              }}
            >
              {saved ? <Favorite /> : <FavoriteBorder />}
            </IconButton>
          </Tooltip>
        </Box>
      </Box>

      {/* Separate action row: never overlays the place information. */}
      {websiteUrl && (
        <Box
          sx={{
            display: 'flex',
            justifyContent: 'flex-end',
            px: 1,
            pb: 0.75,
          }}
        >
          <Button
            size="small"
            component="a"
            href={websiteUrl}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={`Visit ${place.name} website (opens in a new tab)`}
            onClick={(event) => event.stopPropagation()}
          >
            Website
          </Button>
        </Box>
      )}
    </Card>
  );
}

export default memo(PlaceCard);
