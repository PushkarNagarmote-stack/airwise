import { useCallback, useState } from 'react';
import { ApiError, createPlan } from '../api/client';
import type { BannerState, PlanRequest, PlanResponse } from '../types';

function mapApiErrorToBanner(err: unknown): BannerState {
  if (err instanceof ApiError) {
    if (err.code === 'offline') {
      return { tone: 'error', code: 'offline', message: 'You appear to be offline.' };
    }
    if (err.code === 'no_station') {
      return {
        tone: 'warning',
        code: 'no_station',
        message: "We couldn't find a monitoring station close to you. Try a nearby city.",
      };
    }
    if (err.code === 'rate_limited' || err.status === 429) {
      return {
        tone: 'warning',
        code: 'rate_limited',
        message: 'Too many requests, try again in a minute.',
      };
    }
    return { tone: 'error', code: err.code, message: err.message };
  }
  return {
    tone: 'error',
    code: 'unknown',
    message: 'Something went wrong while building your plan. Please try again.',
  };
}

export function usePlan() {
  const [data, setData] = useState<PlanResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [errorBanner, setErrorBanner] = useState<BannerState | null>(null);

  const generatePlan = useCallback(async (request: PlanRequest): Promise<PlanResponse | null> => {
    setLoading(true);
    setErrorBanner(null);
    try {
      const response = await createPlan(request);
      setData(response);
      return response;
    } catch (err) {
      setErrorBanner(mapApiErrorToBanner(err));
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  const clearError = useCallback(() => {
    setErrorBanner(null);
  }, []);

  return { data, loading, errorBanner, generatePlan, clearError };
}
