'use client';

import { useEffect, useState } from 'react';
import { getStockNews, StockNewsItem } from '@/api/stockApi';

interface StockNewsFeedProps {
  ticker: string;
  limit?: number;
}

export default function StockNewsFeed({ ticker, limit = 10 }: StockNewsFeedProps) {
  const [news, setNews] = useState<StockNewsItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);

    getStockNews(ticker, limit)
      .then(items => {
        if (!cancelled) setNews(items);
      })
      .catch(err => {
        console.error('Failed to fetch news:', err);
        if (!cancelled) setError('Unable to load news.');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [ticker, limit]);

  if (loading) {
    return <div className="mt-10 text-gray-500">Loading news…</div>;
  }

  if (error) {
    return <div className="mt-10 text-red-500 text-sm">{error}</div>;
  }

  if (!news.length) {
    return (
      <div className="mt-10 text-gray-500 text-sm">
        No recent news available.
      </div>
    );
  }

  const formatDate = (unixSeconds: number) => {
    if (!unixSeconds) return '';
    const d = new Date(unixSeconds * 1000);
    return d.toLocaleDateString(undefined, {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
  };

  return (
    <section className="mt-12 w-full max-w-6xl">
      <h2 className="text-2xl font-semibold mb-4">News</h2>

      {/* Only this box scrolls horizontally; it is narrower than the page */}
      <div className="w-full max-w-10xl mx-auto overflow-x-auto pb-2">
        {/* w-max so the inner row grows only as wide as its content */}
        <div className="flex gap-4 w-max">
          {news.map((item, idx) => (
            <a
              key={idx}
              href={item.link || '#'}
              target="_blank"
              rel="noreferrer"
              className="min-w-[220px] max-w-[260px] flex-shrink-0 bg-gray-100 rounded-xl border border-gray-200 hover:border-blue-500 hover:shadow-md transition-transform hover:-translate-y-0.5"
            >
              <div className="p-4 flex flex-col h-full">
                {item.thumbnail && (
                <img
                    src={item.thumbnail}
                    alt={item.title}
                    className="w-full h-24 object-cover rounded-lg mb-3"
                    loading="lazy"
                />
                )}

                <div className="text-xs text-gray-500 mb-1 flex justify-between gap-2">
                  <span className="font-medium truncate">
                    {item.publisher}
                  </span>
                  {item.published_time ? (
                    <span className="shrink-0">
                      {formatDate(item.published_time)}
                    </span>
                  ) : null}
                </div>

                <h3 className="text-sm font-semibold text-gray-900 mb-2 line-clamp-2">
                  {item.title}
                </h3>

                {item.summary && (
                  <p className="text-xs text-gray-600 line-clamp-3">
                    {item.summary}
                  </p>
                )}
              </div>
            </a>
          ))}
        </div>
      </div>
    </section>
  );
}
