import { useCallback, useState } from 'react';
import { ApiError, fetchAir } from '../api/client';
import type { AirReading, LocationInput } from '../types';

export function useAir() {
  const [air, setAir] = useState<AirReading | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadAir = useCallback(async (location: LocationInput): Promise<AirReading | null> => {
    setLoading(true);
    setError(null);
    try {
      const reading = await fetchAir(location);
      setAir(reading);
      return reading;
    } catch (err) {
      const message =
        err instanceof ApiError ? err.message : 'Unable to fetch air quality readings right now.';
      setError(message);
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  return { air, setAir, loading, error, loadAir };
}
