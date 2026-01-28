'use client';

import { useState } from 'react';
import Link from 'next/link';
import { AVAILABLE_STOCKS } from '@/api/stockApi';

export default function BuySellPage() {
  const [searchQuery, setSearchQuery] = useState('');

  const filteredStocks = AVAILABLE_STOCKS.filter(stock =>
    stock.ticker.toLowerCase().includes(searchQuery.toLowerCase()) ||
    stock.name.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div className="p-8">
      <div className="mb-6">
        <h1 className="text-4xl font-bold mb-4">Buy/Sell Stocks</h1>
        
        {/* Search */}
        <input
          type="text"
          placeholder="Search stocks..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          className="w-full max-w-md px-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 text-lg placeholder:text-white"
        />
      </div>

      {/* Stock Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {filteredStocks.map((stock) => (
          <Link
            key={stock.ticker}
            href={`/stock/${stock.ticker}`}
            className="block p-6 bg-[#8E8E8E] text-white rounded-lg hover:shadow-lg transition-shadow"
          >
            <div className="font-bold text-2xl mb-1 text-white">{stock.ticker}</div>
            <div className="text-white">{stock.name}</div>
          </Link>
        ))}
      </div>
    </div>
  );
}