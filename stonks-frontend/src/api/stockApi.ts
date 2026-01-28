// api/stockApi.ts
import { 
  HistoricalDataResponse, 
  OHLCVDataResponse, 
  Stock,
  TransactionRequest,
  TransactionResponse,
  ErrorResponse,
  Wallet,
  Holding,
} from './types';

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000';
const USE_MOCK_DATA = false; // Set to false when backend is ready

// === Granularity per your spec ===
// Day (minute), Week (hour), Month (day), Year (day)
export const TIMEFRAME_CONFIG = {
  '1d': { granularity: 'minute' as const, updateInterval: 20_000 },
  '1w': { granularity: 'hour'   as const, updateInterval: 20_000 },
  '1m': { granularity: 'day'    as const, updateInterval: 20_000 },
  '1y': { granularity: 'day'    as const, updateInterval: 20_000 },
} as const;

type Timeframe = keyof typeof TIMEFRAME_CONFIG;

export const GRANULARITY_SECONDS: Record<'minute'|'hour'|'day', number> = {
  minute: 60,
  hour:   3600,
  day:    86400,
};

// Live quote with full OHLCV
export interface LiveQuoteResponse {
  time: number[];
  open: number[];
  high: number[];
  low: number[];
  close: number[];
  volume: number[];
}


// --- Helper functions to get start times ---
const getTodayMarketOpen = () => new Date(new Date().setHours(8, 30, 0, 0));

const getWeekStart = () => {
  const today = new Date();
//   const daysToMonday = today.getDay() === 0 ? 6 : today.getDay() - 1;
  const d = new Date(today);
  d.setDate(today.getDate() - 7);
  d.setHours(9, 30, 0, 0);
  return d;
};

const getMonthStart = () => new Date(new Date().getFullYear(), new Date().getMonth()-1, new Date().getDate(), 9, 30, 0, 0);
const getYearStart = () => new Date(new Date().getFullYear()-1, new Date().getMonth(), new Date().getDate(), 9, 30, 0, 0);


export function timeframeStartEnd(tf: Timeframe): { start: number; end: number } {
  const now = Math.floor(Date.now() / 1000);
  switch (tf) {
    case '1d':   return { start: Math.floor(getTodayMarketOpen().getTime()/1000), end: now };
    case '1w':   return { start: Math.floor(getWeekStart().getTime()/1000),                 end: now };
    case '1m':   return { start: Math.floor(getMonthStart().getTime()/1000),               end: now };
    case '1y':   return { start: Math.floor(getYearStart().getTime()/1000),                end: now };
  }
}


// === MOCKS
function mockQuote(): LiveQuoteResponse {
  const nowFlooredMin = Math.floor(Date.now() / 60000) * 60; // seconds at minute boundary
  const price = 150 + (Math.random() - 0.5) * 2.5;

  // For mock, just set all OHLC the same; volume 0
  return { 
    time:   [nowFlooredMin],
    open:   [price],
    high:   [price],
    low:    [price],
    close:  [price],
    volume: [0],
  };
}

type BackendBar = {
  timestamp: number;
  opening_price: number;
  highest_price: number;
  lowest_price: number;
  closing_price: number;
  volume: number;
};

type BackendBarsResponse = {
  symbol: string;
  bars: BackendBar[];
};

const WINDOW_MAP: Record<Timeframe, "day" | "week" | "month" | "ytd"> = {
  "1d": "day",
  "1w": "week",
  "1m": "month",
  "1y": "ytd",
};

// GET /market/bars?symbols=AAPL&window=day|week|month|ytd
async function fetchBars(
  ticker: string,
  timeframe: Timeframe
): Promise<OHLCVDataResponse> {
//   const { start, end } = timeframeStartEnd(timeframe);
//   const granularity = TIMEFRAME_CONFIG[timeframe].granularity;

//   if (USE_MOCK_DATA) {
//     return new Promise((res) =>
//       setTimeout(() => res(generateMockOHLCV(start, end, granularity)), 250)
//     );
//   }

  const window = WINDOW_MAP[timeframe];
  const qs = new URLSearchParams({
    symbols: ticker,
    window,
  });

  const res = await fetch(`${API_BASE_URL}/market/bars?${qs.toString()}`, {
    method: "GET",
    headers: { "Content-Type": "application/json" },
    credentials: "include",
  });
  if (!res.ok) {
    const detail = await res.json().catch(() => ({}));
    throw new Error(detail.detail || "Failed to fetch bars");
  }

  const data = (await res.json()) as BackendBarsResponse[];
  const first = data?.[0];
  if (!first || !first.bars || first.bars.length === 0) {
    throw new Error("No bar data returned");
  }

  // Convert backend shape to the frontend OHLCV shape
  const time: number[] = [];
  const open: number[] = [];
  const high: number[] = [];
  const low: number[] = [];
  const close: number[] = [];
  const volume: number[] = [];

  first.bars.forEach((b) => {
    time.push(b.timestamp);
    open.push(b.opening_price);
    high.push(b.highest_price);
    low.push(b.lowest_price);
    close.push(b.closing_price);
    volume.push(b.volume);
  });

  return { time, open, high, low, close, volume };
}

async function fetchQuote(ticker: string): Promise<LiveQuoteResponse> {
  if (USE_MOCK_DATA) {
    return new Promise((res) => setTimeout(() => res(mockQuote()), 120));
  }

  const qs = new URLSearchParams({ symbols: ticker });
  const res = await fetch(`${API_BASE_URL}/market/quotes?${qs.toString()}`, {
    method: "GET",
    headers: { "Content-Type": "application/json" },
    credentials: "include",
  });

  if (!res.ok) {
    const detail = await res.json().catch(() => ({}));
    throw new Error(detail.detail || "Failed to fetch quote");
  }

  const arr = await res.json();
  const first = Array.isArray(arr) ? arr[0] : null;

  if (!first) {
  // Return empty; caller will just not update the chart
  return {
    time: [],
    open: [],
    high: [],
    low: [],
    close: [],
    volume: [],
  };
}


  // map the real fields:
  const {
    timestamp,
    opening_price,
    highest_price,
    lowest_price,
    closing_price,
    volume,
  } = first as {
    timestamp: number;
    opening_price: number;
    highest_price: number;
    lowest_price: number;
    closing_price: number;
    volume: number;
  };

  return {
    time:   [timestamp],
    open:   [opening_price],
    high:   [highest_price],
    low:    [lowest_price],
    close:  [closing_price],
    volume: [volume],
  };
}


// === Public API (same names/signatures you already use) ===
export async function getHistoricalOHLCV(
  ticker: string,
  timeframe: Timeframe
): Promise<OHLCVDataResponse> {
  return fetchBars(ticker, timeframe);
}

// export async function getCurrentData(ticker: string): Promise<HistoricalDataResponse> {
//   return fetchQuote(ticker);
// }
export async function getCurrentData(ticker: string): Promise<LiveQuoteResponse> {
  return fetchQuote(ticker);
}


// Convenience for a line series (close only)
export async function getHistoricalData(ticker: string, timeframe: Timeframe): Promise<HistoricalDataResponse> {
  const ohlcv = await getHistoricalOHLCV(ticker, timeframe);
  return { time: ohlcv.time, price: ohlcv.close };
}


// --- Portfolio Performance ---
export interface PortfolioPerformanceResponse {
  time: number[];
  value: number[];
}

// function generateMockPortfolioPerformance(timeframe: Timeframe, startingValue: number = 100000): PortfolioPerformanceResponse {
// //   const config = TIMEFRAME_CONFIG[timeframe];
// //   const now = Math.floor(Date.now() / 1000);
//   // const startTime = Math.floor(startTimes[timeframe]().getTime() / 1000);
//   // const interval = granularitySeconds[config.granularity];
//   // let points = Math.floor((timeframe === 'live' ? config.lookbackSeconds! : now - startTime) / interval);
//   const { start, end } = timeframeStartEnd(timeframe);
//   const interval = GRANULARITY_SECONDS[TIMEFRAME_CONFIG[timeframe].granularity];

//   // number of points from start→end at the chosen granularity
//   let points = Math.floor((end - start) / interval) + 1;
//   if (points <= 0) points = 1;

//   const times: number[] = [];
//   const values: number[] = [];
//   let previousValue = startingValue;

//   for (let i = 0; i < points; i++) {
//     // const timestamp = startTime + i * interval;
//     const timestamp = start + i * interval;

//     // Generate random walk with slight upward trend
//     const trend = i * (startingValue * 0.05 / points); // 5% total growth over period
//     const randomChange = (Math.random() - 0.48) * (startingValue * 0.02); // ±2% random variation (slightly bullish)
//     const newValue = previousValue + randomChange + trend;
    
//     times.push(timestamp);
//     values.push(Math.max(0, newValue)); // Ensure non-negative
    
//     previousValue = newValue;
//   }

//   return { time: times, value: values };
// }

export async function getPortfolioPerformance(
  portfolioId: string, 
  timeframe: Timeframe,
  startingValue?: number
): Promise<PortfolioPerformanceResponse> {
//   if (USE_MOCK_DATA) {
//     return new Promise(res => 
//       setTimeout(() => res(generateMockPortfolioPerformance(timeframe, startingValue)), 300)
//     );
//   }
  console.log(startingValue);
  // Backend implementation would go here
  const params = new URLSearchParams({ 
    portfolio_id: portfolioId,
    timeframe 
  });
  const res = await fetch(`${API_BASE_URL}/api/portfolio/performance?${params}`, {
    method: 'GET',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'include'
  });
  
  // TODO: silence this error for now
  if (!res.ok) console.log("no portfolio found") // throw new Error((await res.json()).detail || 'Failed to fetch portfolio performance');
  return res.json();
}

/**
 * Execute a buy transaction
 * POST /buy
 */
export async function buyStock(
  walletId: string,
  symbol: string,
  quantity: number
): Promise<TransactionResponse> {
  if (USE_MOCK_DATA) {
    // Simulate network delay
    await new Promise(resolve => setTimeout(resolve, 1000));
    
    // Mock successful buy
    return {
      message: `Successfully bought ${quantity} shares of ${symbol} for $150.00 per share.`,
      transaction_type: 'BUY',
      symbol,
      quantity,
      price_per_share: 150.00
    };
  }
  
  // REAL IMPLEMENTATION - Uses backend endpoint POST /buy
  try {
    const response = await fetch(`${API_BASE_URL}/buy`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      credentials: 'include',
      body: JSON.stringify({
        wallet_uuid: walletId,
        symbol,
        qty: quantity
      } as TransactionRequest)
    });
    
    if (!response.ok) {
      const error: ErrorResponse = await response.json();
      throw new Error(error.detail || 'Failed to execute buy order');
    }
    
    const data: TransactionResponse = await response.json();
    return data;
  } catch (error) {
    console.error('Error executing buy order:', error);
    throw error;
  }
}

/**
 * Execute a sell transaction
 * POST /sell
 */
export async function sellStock(
  walletId: string,
  symbol: string,
  quantity: number
): Promise<TransactionResponse> {
  if (USE_MOCK_DATA) {
    // Simulate network delay
    await new Promise(resolve => setTimeout(resolve, 1000));
    
    // Mock successful sell
    return {
      message: `Successfully sold ${quantity} shares of ${symbol} for $150.00 per share.`,
      transaction_type: 'SELL',
      symbol,
      quantity,
      price_per_share: 150.00
    };
  }
  
  // REAL IMPLEMENTATION - Uses backend endpoint POST /sell
  try {
    const response = await fetch(`${API_BASE_URL}/sell`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      credentials: 'include',
      body: JSON.stringify({
        wallet_uuid: walletId,
        symbol,
        qty: quantity
      } as TransactionRequest)
    });
    
    if (!response.ok) {
      const error: ErrorResponse = await response.json();
      throw new Error(error.detail || 'Failed to execute sell order');
    }
    
    const data: TransactionResponse = await response.json();
    return data;
  } catch (error) {
    console.error('Error executing sell order:', error);
    throw error;
  }
}

// --- Available stocks ---
export const AVAILABLE_STOCKS: Stock[] = [
  { ticker: 'AAPL', name: 'Apple Inc.' },
  { ticker: 'GOOGL', name: 'Alphabet Inc.' },
  { ticker: 'MSFT', name: 'Microsoft Corporation' },
  { ticker: 'AMZN', name: 'Amazon.com Inc.' },
  { ticker: 'TSLA', name: 'Tesla Inc.' },
  { ticker: 'META', name: 'Meta Platforms Inc.' },
  { ticker: 'NVDA', name: 'NVIDIA Corporation' },
  { ticker: 'JPM', name: 'JPMorgan Chase & Co.' },
  { ticker: 'V', name: 'Visa Inc.' },
  { ticker: 'WMT', name: 'Walmart Inc.' },
  { ticker: 'JNJ', name: 'Johnson & Johnson' },
  { ticker: 'PG', name: 'Procter & Gamble Co.' },
  { ticker: 'MA', name: 'Mastercard Inc.' },
  { ticker: 'HD', name: 'Home Depot Inc.' },
  { ticker: 'BAC', name: 'Bank of America Corp.' },
  { ticker: 'XOM', name: 'Exxon Mobil Corporation' },
  { ticker: 'CVX', name: 'Chevron Corporation' },
  { ticker: 'ABBV', name: 'AbbVie Inc.' },
  { ticker: 'KO', name: 'Coca-Cola Company' },
  { ticker: 'PEP', name: 'PepsiCo Inc.' },
  { ticker: 'COST', name: 'Costco Wholesale Corp.' },
  { ticker: 'AVGO', name: 'Broadcom Inc.' },
  { ticker: 'TMO', name: 'Thermo Fisher Scientific' },
  { ticker: 'NKE', name: 'Nike Inc.' },
  { ticker: 'DIS', name: 'Walt Disney Company' },
  { ticker: 'CSCO', name: 'Cisco Systems Inc.' },
  { ticker: 'INTC', name: 'Intel Corporation' },
  { ticker: 'ADBE', name: 'Adobe Inc.' },
  { ticker: 'NFLX', name: 'Netflix Inc.' },
  { ticker: 'CRM', name: 'Salesforce Inc.' },
];

// --- Dashboard mock Data ---
// const CURRENT_WALLET1: Wallet = {
//   wallet_uuid: "0",
//   name: "Wallet 1",
//   starting_cash: 10000,
//   cash: 500,
//   total_market_value: 50000,
//   time_of_last_update: "140",
//   current_holdings: {
//     "RTX": {
//         qty: 5,
//         price: 3000,
//       },
//       "ALI": {
//         qty: 5,
//         price: 3000,
//       },
//       'MSFT': {
//         qty: 5,
//         price: 3000,
//       },
//   }

// }

// const CURRENT_WALLET2: Wallet = {
//   wallet_uuid: "1",
//   name: "Wallet 2",
//   starting_cash: 10000,
//   cash: 40000,
//   total_market_value: 10000,
//   time_of_last_update: "300",
//   current_holdings: {
//     "RTX": {
//         qty: 5,
//         price: 3000,
//       },
//     'TSLA': {
//         qty: 5,
//         price: 3000,
//       },
//       'BA': {
//         qty: 5,
//         price: 3000,
//       },
//   }

// }

//let wallets = [CURRENT_WALLET1, CURRENT_WALLET2]; 

// Fetches all the user wallets from the backend.
export async function getWallets(): Promise<Wallet[] | null> {
//   if (USE_MOCK_DATA) {
//     await new Promise(resolve => setTimeout(resolve, 100));
//     return wallets;
//   }

  try {
    // Fetch wallets from backend
    const response = await fetch(`${API_BASE_URL}/wallets`, {
      credentials: 'include',
    });

    // Handle non-OK responses
    if (!response.ok) {
      const error = await response.json();
      throw new Error(error.detail || 'Failed to fetch current data');
    }
    
    // Parse and validate response
    const raw: Wallet[] | null = await response.json();
    if(!raw || raw.length == 0) {
      throw new Error(`No wallet data`);
    }
    // Normalize numeric fields and holdings shape
    const data = raw.map((w) => ({
      ...w,
      cash: typeof w.cash === "string" ? parseFloat(w.cash) : w.cash,
      starting_cash: typeof w.starting_cash === "string" ? parseFloat(w.starting_cash) : w.starting_cash,
      total_market_value: typeof w.total_market_value === "string" ? parseFloat(w.total_market_value) : w.total_market_value,
      current_holdings: normalizeHoldings(w.current_holdings),
    })) as Wallet[];
    
    // Additional check to ensure wallet_uuid exists
    if (!data[0].wallet_uuid) {
      throw new Error(`No wallet data`);
    }
    
    return data;
  } catch (error) {
    // Handle fetch or parsing errors
    console.error('Error fetching wallets:', error);
    throw error;
  }
}

// Normalize holdings into an array of {symbol, quantity, market_value, ...}
type HoldingInput = Partial<Holding> & {
  qty?: number | string;
  ticker?: string;
  price?: number | string;
  cost?: number | string;
  value?: number | string;
};

type HoldingMap = Record<string, HoldingInput>;

function normalizeHoldings(raw: unknown): Holding[] {
  const toNumber = (val: unknown): number => {
    if (typeof val === "number" && Number.isFinite(val)) return val;
    if (typeof val === "string") {
      const n = parseFloat(val);
      return Number.isFinite(n) ? n : 0;
    }
    return 0;
  };

  if (!raw) return [];

  if (Array.isArray(raw)) {
    return (raw as HoldingInput[]).map((h) => {
      const qty = toNumber(h.quantity ?? h.qty);
      const price = toNumber(h.avg_cost ?? h.price ?? h.cost);
      const mv = toNumber(h.market_value ?? h.value);
      const value = mv > 0 ? mv : qty * price;
      return {
        symbol: h.symbol ?? h.ticker ?? "",
        quantity: qty,
        market_value: value,
        avg_cost: toNumber(h.avg_cost ?? h.price ?? h.cost) || undefined,
      };
    });
  }

  if (typeof raw === "object") {
    return Object.entries(raw as HoldingMap).map(([symbol, info]) => {
      const qty = toNumber(info.quantity ?? info.qty);
      const price = toNumber(info.avg_cost ?? info.price ?? info.cost);
      const mv = toNumber(info.market_value ?? info.value);
      const value = mv > 0 ? mv : qty * price;
      return {
        symbol,
        quantity: qty,
        market_value: value,
        avg_cost: toNumber(info.avg_cost ?? info.price ?? info.cost) || undefined,
      };
    });
  }

  return [];
}

// NOTE: Not sure if I should change the state manually or refetch the wallets after renaming.
// Currently, just refetching after renaming in the UI.
// Renames a wallet/portfolio with the given ID to the new name.
export async function renameWallet(portfolioId: string, newName: string): Promise<boolean> {
//   if (USE_MOCK_DATA) {
//     await new Promise(resolve => setTimeout(resolve, 100));
//     const wallet: Wallet = wallets.find(item => item.wallet_id === portfolioId) as Wallet;
//     wallet.name = newName;
//     return true;
//   }

  try {
    // Send rename request to backend
    const response = await fetch(`${API_BASE_URL}/wallets`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify({ wallet_uuid: portfolioId, new_name: newName }),
    });

    // Handle non-OK responses
    if (!response.ok) {
      const error = await response.json();
      throw new Error(error.detail || 'Failed to rename portfolio');
    }
    // If successful, return true
    return true;
  } catch (error) {
    console.error('Error renaming portfolio:', error);
    throw error;
  }
}

// NOTE: Not sure if I should change the state manually or refetch the wallets after deleting. 
// Currently, just refetching after deleting in the UI.
// Deletes a wallet/portfolio with the given ID.
export async function deleteWallet(portfolioId: string): Promise<boolean> {
//   if (USE_MOCK_DATA) {
//     await new Promise(resolve => setTimeout(resolve, 100));
//     wallets = wallets.filter(w => w.wallet_id !== portfolioId);
//     return true;
//   }
  try {
    // Send delete request to backend
    const qs = new URLSearchParams({ wallet_uuid: portfolioId });
    const response = await fetch(`${API_BASE_URL}/wallets?${qs.toString()}`, {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
    });
    // Handle non-OK responses
    if (!response.ok) {
      const error = await response.json();
      throw new Error(error.detail || 'Failed to delete portfolio');
    }
    // If successful, return true
    return true;
  } catch (error) {
    console.error('Error deleting portfolio:', error);
    throw error;
  }
}

// ---- Stock detail ----
export interface StockDetail {
  symbol: string;
  previous_close?: number | null;
  today_open?: number | null;
  market_cap?: number | null;
  beta?: number | null;
  pe_ratio?: number | null;
  eps?: number | null;
  dividend_yield?: number | null;
  year_high?: number | null;
  year_low?: number | null;
  sector?: string | null;
  industry?: string | null;
  description?: string | null;
  employees?: number | null;
  city?: string | null;
  state?: string | null;
  country?: string | null;
  website?: string | null;
  ceo?: string | null;
}

export async function getStockDetail(ticker: string): Promise<StockDetail> {
  const qs = new URLSearchParams({ symbol: ticker });

  const res = await fetch(`${API_BASE_URL}/market/detail?${qs.toString()}`, {
    method: 'GET',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'include',
  });

  if (!res.ok) {
    const detail = await res.json().catch(() => ({}));
    throw new Error(detail.detail || 'Failed to fetch stock detail');
  }

  return (await res.json()) as StockDetail;
}

// ---- Stock news ----
export interface StockNewsItem {
  title: string;
  publisher: string;
  link: string;
  published_time: number;
  thumbnail?: string | null;
  summary?: string | null;
}

interface StockNewsResponse {
  symbol: string;
  news: StockNewsItem[];
}

export async function getStockNews(
  ticker: string,
  limit: number = 10
): Promise<StockNewsItem[]> {
  const qs = new URLSearchParams({
    symbol: ticker,
    limit: String(limit),
  });

  const res = await fetch(`${API_BASE_URL}/market/news?${qs.toString()}`, {
    method: 'GET',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'include',
  });

  if (!res.ok) {
    const detail = await res.json().catch(() => ({}));
    throw new Error(detail.detail || 'Failed to fetch stock news');
  }

  const data = (await res.json()) as StockNewsResponse;
  return data.news ?? [];
}

export async function createWallet(
  name: string,
  startingCash: number
): Promise<Wallet> {
  try {
    const res = await fetch(`${API_BASE_URL}/wallets`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify({
        name: name,
        starting_cash: startingCash
      })
    });

    if (!res.ok) {
      const error = await res.json();
      throw new Error(error.detail || `Error ${error.status}: Failed to create wallet`);
    }

    const raw = await res.json();

    const normalized = {
      ...raw,
      cash: typeof raw.cash === "string" ? parseFloat(raw.cash) : raw.cash,
      starting_cash: typeof raw.starting_cash === "string" ? parseFloat(raw.starting_cash) : raw.starting_cash,
      total_market_value: typeof raw.total_market_value === "string" ? parseFloat(raw.total_market_value) : raw.total_market_value,
      time_of_last_update: typeof raw.time_of_last_update === "number" ? String(raw.time_of_last_update) : raw.time_of_last_update,
      current_holdings: normalizeHoldings(raw.current_holdings),
    } as Wallet;    

    return normalized;
  } catch (error) {
    console.error('Error creating wallet: ', error);
    if (error instanceof Error) {
      throw error;
    }
    throw new Error('Failed to create wallet');
  }
}