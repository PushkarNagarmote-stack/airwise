import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from './App';
import { ErrorBoundary } from './components/ErrorBoundary';
import type { PlanResponse } from './types';

function mockPlanResponse(overrides?: Partial<PlanResponse>): PlanResponse {
  const twoHoursAgo = new Date(Date.now() - 2 * 3600 * 1000).toISOString();
  return {
    air: {
      station: 'RK Puram, Delhi',
      distance_km: 1.9,
      source: 'OpenAQ',
      measured_at: twoHoursAgo,
      is_stale: false,
      pollutants: { pm25: 112, pm10: 195, no2: 40 },
      aqi: 274,
      category: 'Poor',
      dominant: 'pm25',
    },
    plan: {
      summary: 'Air quality is Poor today; keep strenuous activity indoors.',
      routine: [
        {
          title: 'Wear N95 outdoors',
          action: 'Wear a fitted N95 mask on your ride.',
          why: 'PM2.5 is elevated along roads.',
          impact: 'Est. lowers particle exposure',
          impact_basis: 'N95 filtration rating when properly fitted.',
        },
      ],
      indoor_air: [
        {
          title: 'Ventilate kitchen',
          action: 'Use the exhaust fan while cooking.',
          why: 'Reduces indoor ultrafine spikes.',
          impact: 'Est. cuts kitchen NO2 spikes',
          impact_basis: 'WHO indoor ventilation guidance.',
        },
      ],
      swaps: [
        {
          title: 'Take the metro',
          action: 'Swap two-wheeler rides for the metro twice this week.',
          why: 'Reduces traffic exhaust exposure.',
          impact: 'Est. ~0.4–0.6 kg CO2/day saved',
          impact_basis: 'Indicative passenger-km transport factors.',
        },
      ],
      caution: 'Keep medication handy and consult a doctor if symptoms appear.',
    },
    generated_by: 'gemini',
    ...overrides,
  };
}

describe('AirWise App', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    window.localStorage.clear();
  });

  it('validates onboarding location before advancing', async () => {
    const user = userEvent.setup();
    render(<App />);

    const cityInput = screen.getByPlaceholderText(/Search city or neighborhood/i);
    await user.clear(cityInput);
    await user.click(screen.getByRole('button', { name: /Continue/i }));

    expect(screen.getByRole('alert')).toHaveTextContent(
      /Please enter a city or use your current location/i,
    );
  });

  it('submits onboarding, renders AirCard, PlanCards, and expands ImpactBadge basis', async () => {
    const user = userEvent.setup();
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(JSON.stringify(mockPlanResponse()), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      }),
    );

    render(<App />);
    await user.click(screen.getByRole('button', { name: /Continue/i }));
    await user.click(screen.getByRole('button', { name: /Continue/i }));
    await user.click(
      screen.getByRole('button', { name: /Activate Family Air Protection Plan/i }),
    );

    await waitFor(() => {
      expect(
        screen.getByRole('heading', { name: /Your AirWise Daily Guide/i }),
      ).toBeInTheDocument();
    });

    expect(screen.getByText('RK Puram, Delhi')).toBeInTheDocument();
    expect(screen.getAllByText('274').length).toBeGreaterThan(0);
    expect(screen.getByRole('heading', { name: 'Routine' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Indoor Air' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Greener Swaps' })).toBeInTheDocument();

    const basisBtn = screen.getAllByRole('button', { name: /How we estimated this/i })[0];
    await user.click(basisBtn);
    expect(screen.getByText(/N95 filtration rating when properly fitted/i)).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('shows stale data banner and fallback plan notice when applicable', async () => {
    const user = userEvent.setup();
    const staleDate = new Date(Date.now() - 4 * 3600 * 1000).toISOString();
    const base = mockPlanResponse();
    const stalePayload: PlanResponse = {
      ...base,
      air: { ...base.air, measured_at: staleDate, is_stale: true },
      generated_by: 'fallback',
    };

    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(JSON.stringify(stalePayload), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      }),
    );

    render(<App />);
    await user.click(screen.getByRole('button', { name: /Continue/i }));
    await user.click(screen.getByRole('button', { name: /Continue/i }));
    await user.click(
      screen.getByRole('button', { name: /Activate Family Air Protection Plan/i }),
    );

    await waitFor(() => {
      expect(screen.getByText(/This reading is from 4 hours ago/i)).toBeInTheDocument();
    });
    expect(screen.getByText(/Basic plan \(AI unavailable\)/i)).toBeInTheDocument();
  });

  it('shows honest error banner when no monitoring station is found', async () => {
    const user = userEvent.setup();
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(
        JSON.stringify({
          error: 'no_station',
          detail: 'No monitoring station near this location.',
        }),
        { status: 404, headers: { 'Content-Type': 'application/json' } },
      ),
    );

    render(<App />);
    await user.click(screen.getByRole('button', { name: /Continue/i }));
    await user.click(screen.getByRole('button', { name: /Continue/i }));
    await user.click(
      screen.getByRole('button', { name: /Activate Family Air Protection Plan/i }),
    );

    await waitFor(() => {
      expect(screen.getByRole('status')).toHaveTextContent(/Try a nearby city/i);
    });
  });

  it('handles chat follow-up replies and error state', async () => {
    const user = userEvent.setup();
    const fetchMock = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(
        new Response(JSON.stringify(mockPlanResponse()), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        }),
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ reply: 'Skip outdoor jogging while AQI is 274.' }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        }),
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ error: 'upstream_error', detail: 'Down' }), {
          status: 502,
          headers: { 'Content-Type': 'application/json' },
        }),
      );

    render(<App />);
    await user.click(screen.getByRole('button', { name: /Continue/i }));
    await user.click(screen.getByRole('button', { name: /Continue/i }));
    await user.click(
      screen.getByRole('button', { name: /Activate Family Air Protection Plan/i }),
    );

    await waitFor(() => {
      expect(screen.getByRole('button', { name: 'Is it safe to jog today?' })).toBeInTheDocument();
    });

    await user.click(screen.getByRole('button', { name: 'Is it safe to jog today?' }));
    await waitFor(() => {
      expect(screen.getByText('Skip outdoor jogging while AQI is 274.')).toBeInTheDocument();
    });

    const input = screen.getByLabelText(/Ask AirWise a question/i);
    await user.type(input, 'Open windows?');
    await user.click(screen.getByRole('button', { name: /Send question/i }));

    await waitFor(() => {
      expect(screen.getByText(/Couldn't answer right now. Try again./i)).toBeInTheDocument();
    });
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });

  it('tracks action progress and switches plan language from header', async () => {
    const user = userEvent.setup();
    const fetchMock = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValue(
        new Response(JSON.stringify(mockPlanResponse()), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        }),
      );

    render(<App />);
    await user.click(screen.getByRole('button', { name: /Continue/i }));
    await user.click(screen.getByRole('button', { name: /Continue/i }));
    await user.click(
      screen.getByRole('button', { name: /Activate Family Air Protection Plan/i }),
    );

    await waitFor(() => {
      expect(screen.getByText('0/3 Done')).toBeInTheDocument();
    });

    await user.click(screen.getByText('Add to Routine'));
    expect(screen.getByText('1/3 Done')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Hindi/i }));
    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledTimes(2);
    });
    expect(document.documentElement.lang).toBe('hi');
  });

  it('copies formatted plan to clipboard when Share Plan is clicked', async () => {
    const user = userEvent.setup();
    const writeTextMock = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText: writeTextMock },
      configurable: true,
    });

    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(JSON.stringify(mockPlanResponse()), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      }),
    );

    render(<App />);
    await user.click(screen.getByRole('button', { name: /Continue/i }));
    await user.click(screen.getByRole('button', { name: /Continue/i }));
    await user.click(
      screen.getByRole('button', { name: /Activate Family Air Protection Plan/i }),
    );

    await waitFor(() => {
      expect(screen.getByRole('button', { name: /Share Plan/i })).toBeInTheDocument();
    });

    await user.click(screen.getByRole('button', { name: /Share Plan/i }));
    await waitFor(() => {
      expect(writeTextMock).toHaveBeenCalledTimes(1);
    });
    expect(writeTextMock.mock.calls[0][0]).toContain('AirWise Daily Plan');
    expect(screen.getByText('Copied!')).toBeInTheDocument();
  });

  it('allows navigating back in onboarding and retrying after transient API error', async () => {
    const user = userEvent.setup();
    const fetchMock = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ error: 'upstream_error', detail: 'Temporary outage.' }), {
          status: 502,
          headers: { 'Content-Type': 'application/json' },
        }),
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify(mockPlanResponse()), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        }),
      );

    render(<App />);
    await user.click(screen.getByRole('button', { name: /Continue/i }));
    expect(screen.getByText(/Who are we protecting/i)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Back/i }));
    expect(screen.getByText(/Primary Household Location/i)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Continue/i }));
    await user.click(screen.getByRole('button', { name: /Continue/i }));
    await user.click(
      screen.getByRole('button', { name: /Activate Family Air Protection Plan/i }),
    );

    await waitFor(() => {
      expect(screen.getByRole('button', { name: 'Retry' })).toBeInTheDocument();
    });

    await user.click(screen.getByRole('button', { name: 'Retry' }));
    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /Your AirWise Daily Guide/i })).toBeInTheDocument();
    });
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('renders ErrorBoundary fallback when a child component throws', () => {
    const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    function Bomb(): never {
      throw new Error('Test render failure');
    }

    render(
      <ErrorBoundary>
        <Bomb />
      </ErrorBoundary>,
    );

    expect(screen.getByRole('alert')).toHaveTextContent(/Something went wrong/i);
    expect(screen.getByRole('button', { name: /Reload page/i })).toBeInTheDocument();
    consoleSpy.mockRestore();
  });
});
