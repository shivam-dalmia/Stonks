// components/StockChart.tsx
'use client';

import React, { useEffect, useState, useCallback, useRef } from 'react';
import { ComposedChart, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Bar, Line } from 'recharts';
import { getHistoricalOHLCV, getCurrentData, TIMEFRAME_CONFIG, GRANULARITY_SECONDS, timeframeStartEnd } from '@/api/stockApi';

type TimeFrame = '1d' | '1w' | '1m' | '1y';

interface StockChartProps {
  ticker: string;
  showControls?: boolean;
  defaultTimeframe?: TimeFrame;
  height?: string;
  onPriceUpdate?: (price: number) => void;
  onBaselineUpdate?: (baseline: number) => void;

}

interface ChartDataPoint {
  time: number;
  open: number;
  high: number;
  low: number;
  close: number;
  actualOpen: number;
  actualHigh: number;
  actualLow: number;
  actualClose: number;
}

interface CandlePayload {
  open: number;
  close: number;
  high: number;
  low: number;
}

interface CandleProps {
  x: number;
  y: number;
  width: number;
  height: number;
  payload: CandlePayload;
}

type CandlestickBarProps = Partial<CandleProps> & {
  payload?: CandlePayload | null;
};



// Candlestick shape
const CandlestickBar = (props: CandlestickBarProps): React.ReactElement | null => {
  const {
    x = 0,
    y = 0,
    width = 0,
    height = 0,
    payload,
  } = props;

  if (!payload) return null;

  const { open, close, high, low } = payload;

  // Guard against bad data
  const nums = [open, close, high, low, height];
  if (nums.some((v) => typeof v !== 'number' || !Number.isFinite(v))) {
    return null;
  }

  const isRising = close > open;
  const color = isRising ? "#26a69a" : "#ef5350";
  const centerX = x + width / 2;
  const wickWidth = 2;

  return (
    <g>
      <line
        x1={centerX}
        y1={y + (100 - high) * height / 100}
        x2={centerX}
        y2={y + (100 - Math.max(open, close)) * height / 100}
        stroke={color}
        strokeWidth={wickWidth}
      />
      <rect
        x={x + width * 0.2}
        y={y + (100 - Math.max(open, close)) * height / 100}
        width={width * 0.6}
        height={Math.abs(close - open) * height / 100}
        fill={color}
      />
      <line
        x1={centerX}
        y1={y + (100 - Math.min(open, close)) * height / 100}
        x2={centerX}
        y2={y + (100 - low) * height / 100}
        stroke={color}
        strokeWidth={wickWidth}
      />
    </g>
  );
};

export default function StockChart({
  ticker,
  showControls = true,
  defaultTimeframe = '1d',
  height = '500px',
  onPriceUpdate,
  onBaselineUpdate,
}: StockChartProps) {
  const [timeframe, setTimeframe] = useState<TimeFrame>(() => {
    const day = new Date().getDay();
    const isWeekend = day === 0 || day === 6;
    return isWeekend ? '1w' : defaultTimeframe;
  });
  const [chartData, setChartData] = useState<ChartDataPoint[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [lastUpdateTime, setLastUpdateTime] = useState<Date | null>(null);
  const [showLine, setShowLine] = useState(false);

  const updateIntervalRef = useRef<NodeJS.Timeout | null>(null);
  const priceRangeRef = useRef<{ min: number; max: number } | null>(null);

  const anchorRef = useRef<number | null>(null);
  const stepRef = useRef<number | null>(null);

  // Load historical data only once per ticker/timeframe change
 // --- when you load historical ---
const loadHistoricalData = useCallback(async () => {
  setIsLoading(true);
  setError(null);
  try {
    const { start } = timeframeStartEnd(timeframe);               // <— use same helper
    const gran = TIMEFRAME_CONFIG[timeframe].granularity;
    const step = GRANULARITY_SECONDS[gran];

    anchorRef.current = start;                                    // <— fixed anchor
    stepRef.current = step;

    const data = await getHistoricalOHLCV(ticker, timeframe);
    if (!data.time.length) {
      setError('No data available for this timeframe.');
      setChartData([]);
      setIsLoading(false);
      return;
    }

    // 1) Quantize history to SAME buckets (prevents day duplicates later)
    const quantize = (t: number) => start + Math.floor((t - start) / step) * step;
    const timesQ = data.time.map(quantize);

    // 2) Compute min/max using actuals (unchanged)
    const allPrices = [...data.open, ...data.high, ...data.low, ...data.close];
    const minPrice = Math.min(...allPrices);
    const maxPrice = Math.max(...allPrices);
    const priceRange = Math.max(1e-9, maxPrice - minPrice);
    priceRangeRef.current = { min: minPrice, max: maxPrice };

    // 3) Build chart rows with quantized time
    const transformed: ChartDataPoint[] = timesQ.map((t, i) => ({
      time: t,
      open: ((data.open[i]  - minPrice) / priceRange) * 100,
      high: ((data.high[i]  - minPrice) / priceRange) * 100,
      low:  ((data.low[i]   - minPrice) / priceRange) * 100,
      close:((data.close[i] - minPrice) / priceRange) * 100,
      actualOpen:  data.open[i],
      actualHigh:  data.high[i],
      actualLow:   data.low[i],
      actualClose: data.close[i],
    }));

    setChartData(transformed);
    setLastUpdateTime(new Date());

    if (onBaselineUpdate && transformed.length > 0) {
      const first = transformed[0];
      onBaselineUpdate(first.actualClose);   // baseline for this timeframe
    }
    if (onPriceUpdate && transformed.length > 0)
      onPriceUpdate(transformed[transformed.length - 1].actualClose);
  } catch (err) {
    const isNoBarData = err instanceof Error && err.message === 'No bar data returned';
    const dayOfWeek = new Date().getDay();
    const isWeekend = dayOfWeek === 0 || dayOfWeek === 6; // Sunday or Saturday

    // Get current hour in EST (market time)
    const now = new Date();
    const estDateStr = now.toLocaleString("en-US", { timeZone: "America/New_York" });
    const estDate = new Date(estDateStr);
    const estHour = estDate.getHours();

    // Check if it's Monday before market open (e.g. before 9:30 AM or just generally morning)
    const isMondayMorning = dayOfWeek === 1 && estHour < 10; 

    if (isNoBarData && (isWeekend || isMondayMorning)) {
      setError('Market is closed. No daily data available right now!');
    } else {
      setError(err instanceof Error ? err.message : 'Failed to load chart data');
      console.error('Error loading historical data:', err);
    }
  } finally {
    setIsLoading(false);
  }
}, [ticker, timeframe, onPriceUpdate, onBaselineUpdate]);

// --- in your 20s updater, use the same anchor + step ---
const updateCurrentData = useCallback(async () => {
    if (!priceRangeRef.current || !anchorRef.current || !stepRef.current) return;


  try {
    const quote = await getCurrentData(ticker);
    // We only need one quote; backend returns latest only
    if (!quote.time.length || !quote.close.length) return;

    const qTs    = quote.time[0];
    const qOpen  = quote.open[0];
    const qHigh  = quote.high[0];
    const qLow   = quote.low[0];
    const qClose = quote.close[0];

    const anchor = anchorRef.current;   // same as history
    const step   = stepRef.current;     // minute/hour/day
    const bucketStart = anchor + Math.floor((qTs - anchor) / step) * step;

    setChartData(prev => {
      if (prev.length === 0) return prev;

      const last = prev[prev.length - 1];
      const { min, max } = priceRangeRef.current!;
      const priceRange = Math.max(1e-9, max - min);
      const toPct = (p: number) => ((p - min) / priceRange) * 100;

      // Ignore stale quotes
      if (bucketStart < last.time) return prev;

      // Pct-versions from backend OHLC
      const pctOpen  = toPct(qOpen);
      const pctHigh  = toPct(qHigh);
      const pctLow   = toPct(qLow);
      const pctClose = toPct(qClose);

      // Same bucket -> REPLACE the last candle with backend’s OHLC
      if (bucketStart === last.time) {
        return [
          ...prev.slice(0, -1),
          {
            ...last,
            time: bucketStart,
            open:  pctOpen,
            high:  pctHigh,
            low:   pctLow,
            close: pctClose,
            actualOpen:  qOpen,
            actualHigh:  qHigh,
            actualLow:   qLow,
            actualClose: qClose,
          },
        ];
      }

      // New bucket: backfill any skipped buckets with last close, then append real bar
      const filled = [...prev];
      let t = last.time + step;
      while (t < bucketStart) {
        const lc  = filled[filled.length - 1].actualClose;
        const pct = toPct(lc);
        filled.push({
          time: t,
          open: pct,
          high: pct,
          low:  pct,
          close: pct,
          actualOpen:  lc,
          actualHigh:  lc,
          actualLow:   lc,
          actualClose: lc,
        });
        t += step;
      }

      // Append the new backend candle
      filled.push({
        time: bucketStart,
        open:  pctOpen,
        high:  pctHigh,
        low:   pctLow,
        close: pctClose,
        actualOpen:  qOpen,
        actualHigh:  qHigh,
        actualLow:   qLow,
        actualClose: qClose,
      });

      return filled;
    });

    // Keep the “current price” callbacks using the backend close
    if (onPriceUpdate) onPriceUpdate(qClose);
    setLastUpdateTime(new Date());
  } catch (err) {
    console.error('Error updating current data:', err);
  }
}, [ticker, onPriceUpdate]);


// 1) Load historical bars when ticker/timeframe change
useEffect(() => {
  loadHistoricalData();
}, [ticker, timeframe, loadHistoricalData]);

// 2) Poll quotes every 20s
useEffect(() => {
  if (updateIntervalRef.current) {
    clearInterval(updateIntervalRef.current);
  }

  const id = setInterval(() => {
    updateCurrentData();
  }, 20_000);

  updateIntervalRef.current = id;

  return () => {
    clearInterval(id);
  };
}, [ticker, timeframe, updateCurrentData]);


  const timeframes: { label: string; value: TimeFrame }[] = [
    { label: '1D',   value: '1d' },
    { label: '1W',   value: '1w' },
    { label: '1M',   value: '1m' },
    { label: '1Y',   value: '1y' },
  ];

  const formatXAxis = (timestamp: number) => {
    const date = new Date(timestamp * 1000);
    if (timeframe === '1d') {
      return date.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });
    }
    if (timeframe === '1w') {
      return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', hour: '2-digit' });
    }
    return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  };

  const formatYAxis = (value: number) => {
    if (!priceRangeRef.current) return '';
    const { min, max } = priceRangeRef.current;
    const priceRange = Math.max(1e-9, max - min);
    const actualPrice = (value / 100) * priceRange + min;
    return `$${actualPrice.toFixed(2)}`;
  };

  return (
    <div className="w-full bg-black rounded-lg shadow-sm border border-gray-800">
      {showControls && (
        <div className="flex items-center justify-between p-4 border-b border-gray-700">
          <div className="flex gap-2">
            {timeframes.map((tf) => (
              <button
                key={tf.value}
                onClick={() => setTimeframe(tf.value)}
                className={`px-4 py-2 rounded-md text-sm font-medium transition-colors ${
                  timeframe === tf.value
                    ? 'bg-blue-600 text-white'
                    : 'bg-gray-800 text-gray-300 hover:bg-gray-700'
                }`}
              >
                {tf.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-4">
            <label className="flex items-center gap-2 text-sm text-gray-400 cursor-pointer">
              <input 
                type="checkbox" 
                checked={showLine} 
                onChange={(e) => setShowLine(e.target.checked)}
                className="w-4 h-4 text-blue-600 rounded focus:ring-2 focus:ring-blue-500"
              />
              <span>Line Chart</span>
            </label>

            {lastUpdateTime && (
              <div className="text-xs text-gray-400">
                Updated: {lastUpdateTime.toLocaleTimeString()}
              </div>
            )}
          </div>
        </div>
      )}

      <div style={{ height }} className="relative p-4">
        {isLoading && (
          <div className="absolute inset-0 flex items-center justify-center bg-black bg-opacity-75 z-10">
            <div className="text-gray-400">Loading chart...</div>
          </div>
        )}

        {error && (
          <div className="absolute inset-0 flex items-center justify-center">
            <div className="text-red-400">{error}</div>
          </div>
        )}

        {!isLoading && !error && chartData.length > 0 && (
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={chartData}>
              <CartesianGrid strokeDasharray="3 3" stroke="#4b5563" />
              <XAxis 
                dataKey="time" 
                tickFormatter={formatXAxis} 
                stroke="#6b7280"
                style={{ fontSize: '12px' }}
                tick={{ fill: '#9ca3af' }}
              />
              <YAxis 
                domain={[0, 100]} 
                tickFormatter={formatYAxis} 
                stroke="#6b7280"
                style={{ fontSize: '12px' }}
                tick={{ fill: '#9ca3af' }}
              />
              <Tooltip
                content={({ active, payload }) => {
                  if (!active || !payload || !payload.length) return null;

                  const d = payload[0]?.payload as Partial<ChartDataPoint> | undefined;
                  if (!d) return null;

                  const fmt = (n: number | undefined) =>
                    typeof n === 'number' && Number.isFinite(n) ? n.toFixed(2) : '--';

                  return (
                    <div className="bg-black p-3 border border-gray-700 rounded shadow-lg">
                      {typeof d.time === 'number' && (
                        <p className="text-sm text-gray-400 font-medium mb-1">
                          {new Date(d.time * 1000).toLocaleString()}
                        </p>
                      )}
                      <div className="space-y-0.5 text-white">
                        <p className="text-xs">
                          O:{' '}
                          <span className="font-semibold">
                            ${fmt(d.actualOpen)}
                          </span>
                        </p>
                        <p className="text-xs">
                          H:{' '}
                          <span className="font-semibold">
                            ${fmt(d.actualHigh)}
                          </span>
                        </p>
                        <p className="text-xs">
                          L:{' '}
                          <span className="font-semibold">
                            ${fmt(d.actualLow)}
                          </span>
                        </p>
                        <p className="text-xs">
                          C:{' '}
                          <span className="font-semibold">
                            ${fmt(d.actualClose)}
                          </span>
                        </p>
                      </div>
                    </div>
                  );
                }}
              />

              {showLine ? (
                <Line 
                  type="monotone" 
                  dataKey="close" 
                  stroke="#2563eb"
                  strokeWidth={2}
                  dot={false}
                  isAnimationActive={false}
                />
              ) : (
                <Bar 
                  dataKey="open" 
                  shape={<CandlestickBar />}
                  isAnimationActive={false}
                />
              )}
            </ComposedChart>
          </ResponsiveContainer>
        )}
      </div>
    </div>
  );
}
