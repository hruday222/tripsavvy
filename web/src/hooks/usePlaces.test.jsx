import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react';
import { fetchPlaces } from '../services/placesApi';
import { usePlaces } from './usePlaces';

vi.mock('../services/placesApi', () => ({
    fetchPlaces: vi.fn(),
}));

const bounds = {
    sw: { lat: 19.04, lng: 72.82 },
    ne: { lat: 19.12, lng: 72.92 },
};

function setup() {
    const queryClient = new QueryClient({
        defaultOptions: { queries: { retry: false, gcTime: Infinity } },
    });
    const wrapper = ({ children }) => (
        <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
    );
    const hook = renderHook(() => usePlaces('restaurants', bounds), { wrapper });
    return { ...hook, queryClient };
}

const response = (tilesPending, total = 0, ids = []) => ({
    data: ids.map((id) => ({ id })),
    meta: { total, limit: 200, offset: 0, tilesPending, tilesFailed: 0, providerPaused: false },
});

describe('usePlaces pending-tile continuation', () => {
    afterEach(() => {
        vi.clearAllMocks();
        vi.restoreAllMocks();
    });

    it('requests the same viewport again until no tiles are pending', async () => {
        fetchPlaces
            .mockResolvedValueOnce(response(2))
            .mockResolvedValueOnce(response(0));

        const { result } = setup();

        await waitFor(() => expect(result.current.data?.meta.tilesPending).toBe(2));
        expect(result.current.isAutoLoading).toBe(true);

        await waitFor(() => expect(fetchPlaces).toHaveBeenCalledTimes(2), { timeout: 1500 });
        await waitFor(() => expect(result.current.data?.meta.tilesPending).toBe(0));

        expect(fetchPlaces).toHaveBeenCalledTimes(2);
        expect(fetchPlaces.mock.calls[0][0]).toMatchObject({ type: 'restaurants', offset: 0, limit: 200 });
        expect(fetchPlaces.mock.calls[1][0]).toMatchObject({ type: 'restaurants', offset: 0, limit: 200 });
        expect(result.current.isAutoLoading).toBe(false);
    });

    it('does not auto-continue when the provider is paused', async () => {
        fetchPlaces.mockResolvedValue({
            data: [],
            meta: { total: 0, limit: 200, offset: 0, tilesPending: 3, tilesFailed: 0, providerPaused: true },
        });
        const { result } = setup();
        await waitFor(() => expect(result.current.data?.meta.providerPaused).toBe(true));
        await act(async () => {
            await new Promise((resolve) => window.setTimeout(resolve, 600));
        });
        expect(fetchPlaces).toHaveBeenCalledTimes(1);
        expect(result.current.isAutoLoading).toBe(false);
    });

    it('stops after five continuation rounds', async () => {
        fetchPlaces.mockImplementation(() => Promise.resolve(response(1)));

        setup();

        await waitFor(() => expect(fetchPlaces).toHaveBeenCalledTimes(6), { timeout: 4500 });
        await act(async () => {
            await new Promise((resolve) => window.setTimeout(resolve, 550));
        });

        expect(fetchPlaces).toHaveBeenCalledTimes(6); // Initial request + five continuations.
    });

    it('does not continue after an API error', async () => {
        const error = Object.assign(new Error('Bad request'), { status: 400 });
        fetchPlaces.mockRejectedValue(error);

        const { result } = setup();

        await waitFor(() => expect(result.current.error).toBe(error));
        await act(async () => {
            await new Promise((resolve) => window.setTimeout(resolve, 550));
        });

        expect(fetchPlaces).toHaveBeenCalledTimes(1);
        expect(result.current.isAutoLoading).toBe(false);
    });

    it('appends the next page and stops when all results are loaded', async () => {
        fetchPlaces
            .mockResolvedValueOnce({ data: [{ id: 'a' }, { id: 'b' }], meta: { total: 3, limit: 2, offset: 0, tilesPending: 0, tilesFailed: 0 } })
            .mockResolvedValueOnce({ data: [{ id: 'c' }], meta: { total: 3, limit: 2, offset: 2, tilesPending: 0, tilesFailed: 0 } });

        const { result } = setup();
        await waitFor(() => expect(result.current.data?.data.map((p) => p.id)).toEqual(['a', 'b']));
        expect(result.current.hasMore).toBe(true);
        await act(async () => { await result.current.loadMore(); });
        await waitFor(() => expect(result.current.data?.data.map((p) => p.id)).toEqual(['a', 'b', 'c']));
        expect(result.current.hasMore).toBe(false);
        expect(fetchPlaces.mock.calls[1][0].offset).toBe(2);
    });

    it('cancels a scheduled continuation when the document becomes hidden', async () => {
        const visibility = Object.getOwnPropertyDescriptor(document, 'visibilityState');
        Object.defineProperty(document, 'visibilityState', { configurable: true, value: 'visible' });
        fetchPlaces.mockResolvedValue(response(2));

        try {
            const { result } = setup();
            await waitFor(() => expect(result.current.data?.meta.tilesPending).toBe(2));
            expect(result.current.isAutoLoading).toBe(true);

            Object.defineProperty(document, 'visibilityState', { configurable: true, value: 'hidden' });
            act(() => document.dispatchEvent(new Event('visibilitychange')));
            await act(async () => {
                await new Promise((resolve) => window.setTimeout(resolve, 550));
            });

            expect(fetchPlaces).toHaveBeenCalledTimes(1);
            expect(result.current.isAutoLoading).toBe(false);
        } finally {
            if (visibility) Object.defineProperty(document, 'visibilityState', visibility);
            else delete document.visibilityState;
        }
    });
});
