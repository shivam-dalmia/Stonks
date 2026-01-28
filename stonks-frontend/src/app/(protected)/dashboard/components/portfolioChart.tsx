'use client';

import React, { useEffect, useState, useCallback } from 'react';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import { getPortfolioPerformance, PortfolioPerformanceResponse } from '@/api/stockApi';

type TimeFrame = '1d' | '1w' | '1m' | '1y';

interface PortfolioChartProps {
  portfolioId: string;
  portfolioValue?: number;
  showControls?: boolean;
  defaultTimeframe?: TimeFrame;
  height?: string;
}

interface ChartDataPoint {
  time: number;
  value: number;
  displayValue: number;
}

export default function PortfolioChart({
  portfolioId,
  portfolioValue = 100000,
  showControls = true,
  defaultTimeframe = '1d',
  height = '280px',
}: PortfolioChartProps) {
  const [timeframe, setTimeframe] = useState<TimeFrame>(defaultTimeframe);
  const [chartData, setChartData] = useState<ChartDataPoint[]>([]);
  const [priceRange, setPriceRange] = useState<{ min: number; max: number }>({ min: 0, max: 100 });

  const loadPortfolioData = useCallback(async () => {
    try {
      const data: PortfolioPerformanceResponse = await getPortfolioPerformance(
        portfolioId,
        timeframe,
        portfolioValue
      );

      // brute force solution
      if (!data) return;
      if (!data.time) return;
      if (!data.time.length) return;

      const minValue = Math.min(...data.value);
      const maxValue = Math.max(...data.value);
      const range = maxValue - minValue;

      setPriceRange({ min: minValue, max: maxValue });

      const transformed: ChartDataPoint[] = data.time.map((t, i) => ({
        time: t,
        value: range > 0 ? ((data.value[i] - minValue) / range) * 100 : 50,
        displayValue: data.value[i],
      }));

      setChartData(transformed);
    } catch (err) {
      console.error('Error loading portfolio data:', err);
    }
  }, [portfolioId, timeframe, portfolioValue]);

  useEffect(() => {
    loadPortfolioData();
  }, [loadPortfolioData]);

  const timeframes: { label: string; value: TimeFrame }[] = [
    { label: '1D', value: '1d' },
    { label: '1W', value: '1w' },
    { label: '1M', value: '1m' },
    { label: '1Y', value: '1y' },
  ];

  const formatXAxis = (timestamp: number) => {
    const date = new Date(timestamp * 1000);
    if (timeframe === '1d') {
      return date.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });
    }
    if (timeframe === '1w') {
      return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
    }
    return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  };

  const formatYAxis = (value: number) => {
    const range = priceRange.max - priceRange.min;
    const actualValue = (value / 100) * range + priceRange.min;
    return `$${(actualValue / 1000).toFixed(0)}k`;
  };

  const getLineColor = () => {
    if (chartData.length < 2) return '#3b82f6';
    const firstValue = chartData[0].displayValue;
    const lastValue = chartData[chartData.length - 1].displayValue;
    return lastValue >= firstValue ? '#10b981' : '#ef4444';
  };

  const calculateChange = () => {
    if (chartData.length < 2) return { amount: 0, percentage: 0 };
    const firstValue = chartData[0].displayValue;
    const lastValue = chartData[chartData.length - 1].displayValue;
    const amount = lastValue - firstValue;
    const percentage = (amount / firstValue) * 100;
    return { amount, percentage };
  };

  const change = calculateChange();

  return (
    <div className="w-full bg-black rounded-lg shadow-sm border border-gray-800">
      {showControls && (
        <div className="flex items-center justify-between p-2 px-4 border-b border-gray-700">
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
          <div className="text-right">
            {chartData.length > 0 ? (
              <div>
                <div className="text-2xl font-bold text-white">
                  ${chartData[chartData.length - 1].displayValue.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </div>
                <div className={`text-sm font-medium ${change.amount >= 0 ? 'text-green-400' : 'text-red-400'}`}>
                  {change.amount >= 0 ? '+' : ''}{change.amount.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  {' '}({change.percentage >= 0 ? '+' : ''}{change.percentage.toFixed(2)}%)
                </div>
              </div>
            ) : (
              <div className="h-[52px]" />
            )}
          </div>
        </div>
      )}

      <div style={{ height }} className="relative p-4">
        {chartData.length > 0 && (
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={chartData}>
              <CartesianGrid strokeDasharray="3 3" stroke="#4b5563" />
              <XAxis 
                dataKey="time" 
                tickFormatter={formatXAxis} 
                stroke="#6b7280"
                tick={{ fontSize: 12, fill: '#9ca3af' }}
              />
              <YAxis 
                domain={[0, 100]} 
                tickFormatter={formatYAxis} 
                stroke="#6b7280"
                tick={{ fontSize: 12, fill: '#9ca3af' }}
              />
              <Tooltip
                content={({ active, payload }) => {
                  if (active && payload && payload[0]) {
                    const data = payload[0].payload;
                    return (
                      <div className="bg-black p-3 border border-gray-700 rounded shadow-lg">
                        <p className="text-sm text-gray-400 mb-1">
                          {new Date(data.time * 1000).toLocaleString()}
                        </p>
                        <p className="text-lg font-semibold text-white">
                          ${data.displayValue.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                        </p>
                      </div>
                    );
                  }
                  return null;
                }}
              />
              <Line 
                type="monotone" 
                dataKey="value" 
                stroke={getLineColor()}
                strokeWidth={2}
                dot={false}
                animationDuration={300}
              />
            </LineChart>
          </ResponsiveContainer>
        )}
      </div>
    </div>
  );
}
