import { useEffect, useState } from 'react';
import { Autocomplete, InputAdornment, TextField } from '@mui/material';
import SearchIcon from '@mui/icons-material/Search';
import { useDebounce } from '../hooks/useDebounce';
import { searchLocations } from '../services/geocoding';
import { config } from '../config';

export default function SearchBox({ onPick }) {
  const [input, setInput] = useState('');
  const [options, setOptions] = useState([]);
  const [loading, setLoading] = useState(false);
  const query = useDebounce(input, 300);

  useEffect(() => {
    if (query.trim().length < 2) return undefined;
    const controller = new AbortController();
    searchLocations(query, controller.signal)
      .then((res) => { setOptions(res); setLoading(false); })
      .catch((err) => { if (err.name !== 'AbortError') setLoading(false); });
    return () => controller.abort();
  }, [query]);

  return (
    <Autocomplete
      size="small"
      options={options}
      loading={loading}
      disabled={!config.mapboxToken}
      filterOptions={(x) => x}
      getOptionLabel={(o) => o.label}
      isOptionEqualToValue={(a, b) => a.id === b.id}
      noOptionsText={input.trim().length < 2 ? 'Type a city or address' : 'No matches'}
      onInputChange={(_, v, reason) => {
        setInput(v);
        if (reason === 'input') setLoading(v.trim().length >= 2);
      }}
      onChange={(_, value) => value && onPick(value)}
      renderInput={(params) => (
        <TextField
          {...params}
          placeholder="Search a city or address"
          slotProps={{
            ...params.slotProps,
            input: {
              ...params.slotProps?.input,
              startAdornment: (
                <>
                  <InputAdornment position="start"><SearchIcon fontSize="small" /></InputAdornment>
                  {params.slotProps?.input?.startAdornment}
                </>
              ),
            },
          }}
        />
      )}
    />
  );
}
