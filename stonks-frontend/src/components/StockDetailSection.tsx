'use client';

import React from 'react'; 
import { useEffect, useState } from 'react';
import { getStockDetail, StockDetail } from '@/api/stockApi';

interface Props {
  ticker: string;
}

export default function StockDetailSection({ ticker }: Props) {
  const [detail, setDetail] = useState<StockDetail | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    getStockDetail(ticker)
      .then((res) => setDetail(res))
      .finally(() => setLoading(false));
  }, [ticker]);

  if (loading) {
    return <div className="mt-10 text-gray-400">Loading stock details…</div>;
  }

  if (!detail) {
    return <div className="mt-10 text-red-400">Failed to load stock details.</div>;
  }

  const headquarters = [detail.city, detail.state, detail.country]
    .filter(Boolean)
    .join(', ') || '—';

  const formatNum = (v?: number | null) => 
  (v !== null && v !== undefined) ? v.toString() : '—';
  const formatCurrency = (v?: number | null) =>
    v || v === 0 ? `$${v.toFixed(2)}` : '—';
  const formatMarketCap = (v?: number | null) => {
    if (!v) return '—';
    if (v >= 1e12) return (v / 1e12).toFixed(2) + 'T';
    if (v >= 1e9) return (v / 1e9).toFixed(2) + 'B';
    if (v >= 1e6) return (v / 1e6).toFixed(2) + 'M';
    return `$${v}`;
  };

  return (
    <div className="mt-12 text-white">

      {/* ---------- TABLE ---------- */}
      <div className="grid grid-cols-1 md:grid-cols-2 bg-gray-800 rounded-xl overflow-hidden shadow-lg">

        <div className="p-5 space-y-3 border-b md:border-b-0 md:border-r border-gray-700">
          <Row label="Previous Close" value={formatCurrency(detail.previous_close)} />
          <Row label="Open" value={formatCurrency(detail.today_open)} />
          <Row label="Dividend Yield" value={detail.dividend_yield ? (detail.dividend_yield * 100).toFixed(2) + '%' : '—'} />
          <Row label="52 Week Low" value={formatCurrency(detail.year_low)} />
          <Row label="52 Week High" value={formatCurrency(detail.year_high)} />
        </div>

        <div className="p-5 space-y-3">
          <Row label="Market Cap" value={formatMarketCap(detail.market_cap)} />
          <Row label="Beta" value={formatNum(detail.beta)} />
          <Row label="PE Ratio" value={formatNum(detail.pe_ratio)} />
          <Row label="EPS" value={formatNum(detail.eps)} />
          <Row
            label="Sector / Industry"
            value={
              detail.sector || detail.industry
                ? `${detail.sector ?? ''}${detail.industry ? ' • ' + detail.industry : ''}`
                : '—'
            }
          />
        </div>

      </div>

      {/* ---------- ABOUT SECTION ---------- */}
      <div className="mt-10">
        <h2 className="text-2xl font-semibold mb-4">About</h2>

        {detail.description && (
          <p className="text-gray-300 mb-6 leading-relaxed text-sm">
            {detail.description}
          </p>
        )}

        <div className="grid grid-cols-1 md:grid-cols-4 gap-6 text-sm">

          <InfoBlock label="CEO" value={detail.ceo || '—'} />

          <InfoBlock
            label="Employees"
            value={detail.employees ? detail.employees.toLocaleString() : '—'}
          />

          <InfoBlock label="Headquarters" value={headquarters} />

          <InfoBlock
            label="Website"
            value={
              detail.website ? (
                <a
                  href={detail.website}
                  target="_blank"
                  rel="noreferrer"
                  className="text-blue-400 hover:underline"
                >
                  {detail.website}
                </a>
              ) : '—'
            }
          />

        </div>

      </div>
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between text-gray-200">
      <span className="text-xs uppercase text-gray-400">{label}</span>
      <span className="font-medium">{value}</span>
    </div>
  );
}

function InfoBlock({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div>
      <div className="text-xs uppercase text-gray-400 mb-1">{label}</div>
      <div className="text-gray-100">{value}</div>
    </div>
  );
}
