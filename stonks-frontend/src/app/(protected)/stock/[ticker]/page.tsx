'use client';

import { use, useState, useCallback } from 'react';
import StockChart from '@/components/StockChart';
import TradeModal from '@/components/TradeModal';
import StockDetailSection from '@/components/StockDetailSection';
import StockNewsFeed from '@/components/StockNewsFeed';

export default function StockPage({ params }: { params: Promise<{ ticker: string }> }) {
  const { ticker } = use(params);
  const [currentPrice, setCurrentPrice] = useState<number | null>(null);
  const [baselinePrice, setBaselinePrice] = useState<number | null>(null);
  const [isBuyModalOpen, setIsBuyModalOpen] = useState(false);
  const [isSellModalOpen, setIsSellModalOpen] = useState(false);

  // latest price from chart (updated by live quotes)
  const handlePriceUpdate = useCallback((price: number | null | undefined) => {
    if (price == null || !Number.isFinite(price)) {
      return; // ignore invalid updates
    }
    setCurrentPrice(price);
  }, []);

  // baseline = first close in the current timeframe window
  const handleBaselineUpdate = useCallback((baseline: number | null | undefined) => {
    if (baseline == null || !Number.isFinite(baseline)) {
      return;
    }
    setBaselinePrice(baseline);
  }, []);

  const hasCurrentPrice =
    currentPrice != null && Number.isFinite(currentPrice);
  const hasBaseline =
    baselinePrice != null && Number.isFinite(baselinePrice);

  const priceChange =
    hasCurrentPrice && hasBaseline ? currentPrice! - baselinePrice! : null;

  const priceChangePercent =
    priceChange != null && hasBaseline && baselinePrice! !== 0
      ? (priceChange / baselinePrice!) * 100
      : null;

  return (
    <div className="p-8 w-full max-w-full overflow-x-hidden">
      {/* Stock Header */}
      <div className="mb-8">
        <h1 className="text-4xl font-bold mb-2">{ticker}</h1>

        {hasCurrentPrice ? (
          <div className="flex items-baseline gap-4">
            <span className="text-3xl font-semibold">
              ${currentPrice!.toFixed(2)}
            </span>
            {priceChange !== null && priceChangePercent !== null && (
              <span
                className={`text-lg ${
                  priceChange >= 0 ? 'text-green-600' : 'text-red-600'
                }`}
              >
                {priceChange >= 0 ? '+' : ''}
                {priceChange.toFixed(2)} ({priceChangePercent.toFixed(2)}%)
              </span>
            )}
          </div>
        ) : (
          <div className="text-gray-500">Loading price...</div>
        )}
      </div>

      {/* Main Chart */}
      <div className="mb-8">
        <StockChart
          ticker={ticker}
          showControls={true}
          defaultTimeframe="1d"
          height="500px"
          onPriceUpdate={handlePriceUpdate}
          onBaselineUpdate={handleBaselineUpdate}
        />
      </div>

      {/* Buy/Sell Actions */}
      <div className="flex gap-4">
        <button
          onClick={() => setIsBuyModalOpen(true)}
          className="px-8 py-3 bg-blue-600 text-white rounded-lg text-lg font-semibold hover:bg-blue-700"
          data-cy="open-buy-modal"
        >
          Buy
        </button>
        <button
          onClick={() => setIsSellModalOpen(true)}
          className="px-8 py-3 bg-gray-200 rounded-lg text-lg font-semibold hover:bg-gray-300 text-black"
          data-cy="open-sell-modal"
        >
          Sell
        </button>
      </div>

      {/* Stock Detail + About */}
      <StockDetailSection ticker={ticker} />

      {/* News Feed */}
      <StockNewsFeed ticker={ticker} />

      {/* Trade Modals */}
      <TradeModal
        isOpen={isBuyModalOpen}
        onClose={() => setIsBuyModalOpen(false)}
        type="buy"
        ticker={ticker}
        currentPrice={currentPrice}
      />
      <TradeModal
        isOpen={isSellModalOpen}
        onClose={() => setIsSellModalOpen(false)}
        type="sell"
        ticker={ticker}
        currentPrice={currentPrice}
      />
    </div>
  );
}
