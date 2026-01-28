// lib/types.ts
export interface StockDataPoint {
  value: number;
  timestamp: number;
}

export interface Stock {
  ticker: string;
  name: string;
  currentPrice?: number;
  change?: number;
  changePercent?: number;
}

export interface HistoricalDataResponse {
  time: number[];
  price: number[];
}

export interface OHLCVDataResponse {
  time: number[];
  open: number[];
  high: number[];
  low: number[];
  close: number[];
  volume: number[];
}

// Needed for stock holdings display
// TODO: Move this since its not part of the API types?
export interface PortfolioHolding {
  ticker: string;
  quantity: number;
  value: number;
  marketCap: number;
  change: number;
  allocation: number;
}

// Needed for portfolio overview display
// TODO: Move this since its not part of the API types?
export interface PortfolioOveriew {
    id: string;
    name: string;
    value: number;
    balance: number;
    percentage: number; 
}

// Backend JSON response types
// frontend must match that contract so calls to /wallets and /api/wallets/{wallet_uuid}/timeseries work cleanly and types line up
export interface Holding {
  symbol: string;
  quantity: number;
  market_value: number;
  avg_cost?: number;
  marketCap?: number;
  previous_close?: number;
}

// NEW (changed shape vs old)
export interface Wallet {
  wallet_uuid: string;             //  (replaces wallet_id)
  name: string;
  starting_cash: number;
  cash: number;
  total_market_value: number;
  time_of_last_update: string;     //  prefer ISO string; convert if backend sends number
  current_holdings: Holding[];  // map keyed by symbol;     //  array instead of map
}


// Transaction types matching backend API
export interface TransactionRequest {
  wallet_uuid: string;
  symbol: string;
  qty: number;
}

export interface TransactionResponse {
  message: string;
  transaction_type: 'BUY' | 'SELL';
  symbol: string;
  quantity: number;
  price_per_share: number;
}

export interface TransactionHistoryItem {
  transaction_id: string;
  transaction_type: 'BUY' | 'SELL';
  symbol: string;
  quantity: number;
  price_per_share: number;
  transaction_time: number;
}

export interface ErrorResponse {
  detail: string;
}

export interface User {
  username: string;
  email: string;
  first_name: string;
  last_name: string;
  pfp_url?: string;
}
