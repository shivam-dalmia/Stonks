/// <reference types="cypress" />

// --- Shared mock user ---
export const mockUser = {
  username: 'cypress-user',
  email: 'cypress@example.com',
  pfp_url: '',
};

// --- Simple default mock wallet(s) (e.g. for stock page tests) ---
export const mockWallets = [
  {
    wallet_uuid: 'test-wallet-uuid',
    name: 'Test Wallet',
    starting_cash: 10000,
    cash: 9000,
    total_market_value: 11000,
    time_of_last_update: Math.floor(Date.now() / 1000),
    current_holdings: [
      {
        symbol: 'AAPL',
        quantity: 10,
        market_value: 1700,
        avg_cost: 150,
        marketCap: 250_000_000_000,
        change: 1.5,
        allocation: 10,
      },
    ],
  },
];

// --- Dashboard-specific wallets: Wallet 1 + Wallet 2 with realistic holdings ---
export const dashboardWallets = [
  {
    wallet_uuid: 'wallet-1',
    name: 'Wallet 1',
    starting_cash: 10000,
    cash: 8000,
    total_market_value: 12000,
    time_of_last_update: Math.floor(Date.now() / 1000),
    current_holdings: [
      {
        symbol: 'AAPL',
        quantity: 10,
        market_value: 1700,
        avg_cost: 150,
        marketCap: 250_000_000_000,
        change: 1.5,
        allocation: 10,
      },
      {
        symbol: 'MSFT',
        quantity: 5,
        market_value: 1500,
        avg_cost: 280,
        marketCap: 200_000_000_000,
        change: -0.8,
        allocation: 8,
      },
    ],
  },
  {
    wallet_uuid: 'wallet-2',
    name: 'Wallet 2',
    starting_cash: 20000,
    cash: 15000,
    total_market_value: 26000,
    time_of_last_update: Math.floor(Date.now() / 1000),
    current_holdings: [
      {
        symbol: 'GOOGL',
        quantity: 3,
        market_value: 9000,
        avg_cost: 2800,
        marketCap: 180_000_000_000,
        change: 2.3,
        allocation: 15,
      },
    ],
  },
];

// 🔹 Backend bar + response types
export interface BackendBar {
  timestamp: number;
  opening_price: number;
  highest_price: number;
  lowest_price: number;
  closing_price: number;
  volume: number;
}

export interface BackendBarsEnvelope {
  symbol: string;
  bars: BackendBar[];
}

export type BackendBarsResponse = BackendBarsEnvelope[];

// Backend-style bars: [{ symbol, bars: [{ timestamp, opening_price, ... }]}]
export function makeMockBars(symbol: string): BackendBarsResponse {
  const now = Math.floor(Date.now() / 1000);
  const bars: BackendBar[] = [];

  for (let i = 0; i < 20; i++) {
    const ts = now - (20 - i) * 60; // one-minute spacing
    const base = 150 + i * 0.5;

    bars.push({
      timestamp: ts,
      opening_price: base,
      highest_price: base + 1,
      lowest_price: base - 1,
      closing_price: base + 0.3,
      volume: 1_000_000,
    });
  }

  return [
    {
      symbol,
      bars,
    },
  ];
}

export const mockStockDetail = {
  symbol: 'AAPL',
  previous_close: 150,
  today_open: 151,
  market_cap: 250_000_000_000,
  beta: 1.1,
  pe_ratio: 30.5,
  eps: 5.21,
  dividend_yield: 0.0123,
  year_high: 180,
  year_low: 120,
  sector: 'Technology',
  industry: 'Consumer Electronics',
  description:
    'Apple Inc. designs, manufactures, and markets smartphones, personal computers, and more.',
  employees: 100000,
  city: 'Cupertino',
  state: 'CA',
  country: 'United States',
  website: 'https://www.apple.com',
  ceo: 'Tim Cook',
};

// Shape matches your backend StockNewsResponse
export function makeMockNews(symbol: string = 'AAPL') {
  return {
    symbol,
    news: [
      {
        title: `${symbol} releases new MacBook models`,
        publisher: 'TechCrunch',
        link: 'https://example.com/aapl-news-1',
        published_time: 1710000000,
        thumbnail: null,
        summary: `${symbol} has announced its latest line of laptops...`,
      },
      {
        title: `${symbol} stock hits new highs`,
        publisher: 'Bloomberg',
        link: 'https://example.com/aapl-news-2',
        published_time: 1710003600,
        thumbnail: null,
        summary: `Shares of ${symbol} climbed today as investors reacted to strong earnings...`,
      },
    ],
  };
}
