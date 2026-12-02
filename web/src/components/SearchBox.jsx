
import { useEffect, useState } from 'react';
import { Autocomplete, InputAdornment, TextField } from '@mui/material';
import SearchIcon from '@mui/icons-material/Search';
import { useDebounce } from '../hooks/useDebounce';
import { searchLocations } from '../services/geocoding';
import { config } from '../config';

export default function SearchBox({ onPick, value = '', onValueChange }) {
  const [result, setResult] = useState({ query: '', options: [] });
  const query = useDebounce(value, 300);

  const currentQuery = value.trim();
  const debouncedQuery = query.trim();
  const hasSearchQuery = currentQuery.length >= 2;
  const queryIsSettled = currentQuery === debouncedQuery;

  const isLoading = hasSearchQuery
    && (!queryIsSettled || result.query !== debouncedQuery);

  const visibleOptions = hasSearchQuery
    && queryIsSettled
    && result.query === debouncedQuery
      ? result.options
      : [];

  useEffect(() => {
    if (debouncedQuery.length < 2) return undefined;

    const controller = new AbortController();

    searchLocations(debouncedQuery, controller.signal)
      .then((options) => {
        if (!controller.signal.aborted) {
          setResult({ query: debouncedQuery, options });
        }
      })
      .catch((err) => {
        if (!controller.signal.aborted && err.name !== 'AbortError') {
          setResult({ query: debouncedQuery, options: [] });
        }
      });

    return () => controller.abort();
  }, [debouncedQuery]);

  return (
    <Autocomplete
      size="small"
      options={visibleOptions}
      loading={isLoading}
      disabled={!config.mapboxToken}
      filterOptions={(options) => options}
      inputValue={value}
      getOptionLabel={(option) => typeof option === 'string' ? option : option.label}
      isOptionEqualToValue={(a, b) => a.id === b.id}
      noOptionsText={
        currentQuery.length < 2
          ? 'Type a city or address'
          : 'No matches'
      }
      onInputChange={(_, nextValue, reason) => {
  if (reason === 'input' || reason === 'clear') {
    onValueChange?.(nextValue);
  }
}}
      onChange={(_, selected) => {
        if (selected) onPick(selected);
      }}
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
                  <InputAdornment position="start">
                    <SearchIcon fontSize="small" />
                  </InputAdornment>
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
