'use client';

import { useState, useEffect } from 'react';
import { buyStock, sellStock, getWallets } from '@/api/stockApi';
import { Holding, Wallet } from '@/api/types';
import { useNavbar } from './navbarContext';

interface TradeModalProps {
  isOpen: boolean;
  onClose: () => void;
  type: 'buy' | 'sell';
  ticker: string;
  currentPrice: number | null;
  walletId?: string; // Optional wallet ID, defaults to first available wallet
}

export default function TradeModal({ isOpen, onClose, type, ticker, currentPrice, walletId }: TradeModalProps) {
  const [quantity, setQuantity] = useState<string>('');
  const [isExecuting, setIsExecuting] = useState(false);
  const [isTradingHours, setIsTradingHours] = useState(true); // For now, always true
  const [wallets, setWallets] = useState<Wallet[]>([]);
  const [selectedWalletId, setSelectedWalletId] = useState<string>('');
  const [isLoadingWallets, setIsLoadingWallets] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const { updateWallets } = useNavbar();

  // Fetch wallets when modal opens
  useEffect(() => {
    const fetchWallets = async () => {
      if (isOpen) {
        setIsLoadingWallets(true);
        try {
          const fetchedWallets = await getWallets();
          if (fetchedWallets && fetchedWallets.length > 0) {
            setWallets(fetchedWallets);
            // Set default wallet: use provided walletId, or first wallet, or empty
            if (walletId) {
              setSelectedWalletId(walletId);
            } else {
              setSelectedWalletId(fetchedWallets[0].wallet_uuid);
            }
          }
        } catch (error) {
          console.error('Error fetching wallets:', error);
          setError('Failed to load wallets. Please try again.');
        } finally {
          setIsLoadingWallets(false);
        }
      }
    };

    fetchWallets();
  }, [isOpen, walletId]);

  // Reset form when modal opens/closes
  useEffect(() => {
    if (isOpen) {
      setQuantity('');
      setIsExecuting(false);
      setError(null);
      setSuccess(null);
    }
  }, [isOpen, ticker]);

  // TODO: Implement actual trading hours check
  // This should check if current time is within market hours (9:30 AM - 4:00 PM ET, Monday-Friday)
  // For now, we'll assume we're always in trading hours
  useEffect(() => {
    // Example implementation:
    // const now = new Date();
    // const dayOfWeek = now.getDay(); // 0 = Sunday, 1 = Monday, ..., 6 = Saturday
    // const hour = now.getHours();
    // const minute = now.getMinutes();
    // const isWeekday = dayOfWeek >= 1 && dayOfWeek <= 5;
    // const isMarketOpen = isWeekday && ((hour === 9 && minute >= 30) || (hour >= 10 && hour < 16));
    // setIsTradingHours(isMarketOpen);

    // For now, always assume trading hours
    setIsTradingHours(true);
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccess(null);

    if (!quantity || !currentPrice || !selectedWalletId) return;

    const numQuantity = parseFloat(quantity);
    if (numQuantity <= 0) return;

    // Local validation: cash/holdings checks
    const selectedWallet = wallets.find(w => w.wallet_uuid === selectedWalletId);
    const availableCash = selectedWallet?.cash ?? 0;
    const holdings = selectedWallet?.current_holdings;
    const availableQty = (() => {
      if (!holdings) return 0;
      if (Array.isArray(holdings)) {
        const h = holdings.find((h: Holding) => h.symbol === ticker);
        if (!h) return 0;
        return h.quantity;
      }
      const entry = (holdings as Record<string, unknown>)[ticker];
      if (!entry || typeof entry !== "object") return 0;
      const q = (entry as { quantity?: number }).quantity;
      if (typeof q === "number") return q;
      const q2 = (entry as { qty?: number }).qty;
      return typeof q2 === "number" ? q2 : 0;
    })();
    const totalCost = numQuantity * currentPrice;
    if (type === 'buy' && totalCost > availableCash + 1e-9) {
      setError('Insufficient cash to execute buy.');
      return;
    }
    if (type === 'sell' && numQuantity > availableQty + 1e-9) {
      setError('Insufficient shares to sell.');
      return;
    }

    setIsExecuting(true);

    try {
      // Call the appropriate API endpoint based on type
      let response;
      if (type === 'buy') {
        response = await buyStock(selectedWalletId, ticker, numQuantity);
      } else {
        response = await sellStock(selectedWalletId, ticker, numQuantity);
      }

      console.log(`${type.toUpperCase()} order placed:`, {
        ticker,
        quantity: numQuantity,
        price: response.price_per_share,
        total: numQuantity * response.price_per_share,
        message: response.message,
        timestamp: new Date().toISOString()
      });

      // Show success message
      setSuccess(response.message || `${type.toUpperCase()} order placed successfully!`);

      // Refresh wallets after trade so UI reflects new balances/holdings
      try {
        await updateWallets();
        const refreshed = await getWallets();
        if (refreshed) setWallets(refreshed);
      } catch (err) {
        console.error('Failed to refresh wallets after trade:', err);
      }

      // Close modal after a short delay
      setTimeout(() => {
        onClose();
      }, 1500);

    } catch (error) {
      console.error('Trade execution error:', error);
      const errorMessage = error instanceof Error ? error.message : 'Failed to place order';
      setError(errorMessage);
    } finally {
      setIsExecuting(false);
    }
  };

  const totalValue = quantity && currentPrice ? parseFloat(quantity) * currentPrice : 0;

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black/20 backdrop-blur-sm flex items-center justify-center z-50" data-cy="trade-modal-overlay">
      <div className="bg-white/95 backdrop-blur-md rounded-lg p-6 w-full max-w-md mx-4 shadow-2xl border border-white/20" data-cy="trade-modal">
        <div className="flex justify-between items-center mb-4">
          <h2 className="text-2xl font-bold text-black" data-cy="trade-modal-title">
            {type === 'buy' ? 'Buy' : 'Sell'} {ticker}
          </h2>
          <button
            onClick={onClose}
            className="text-gray-500 hover:text-gray-700 text-2xl"
            disabled={isExecuting}
            data-cy="trade-modal-close"
          >
            ×
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Error Message */}
          {error && (
            <div className="bg-red-50 border border-red-200 p-3 rounded-lg flex justify-between items-center">
              <div className="text-sm text-red-800">
                {error}
              </div>
              <button
                type="button"
                onClick={() => setError(null)}
                className="text-red-500 hover:text-red-700"
              >
                ×
              </button>
            </div>
          )}

          {/* Success Message */}
          {success && (
            <div className="bg-green-50 border border-green-200 p-3 rounded-lg flex justify-between items-center">
              <div className="text-sm text-green-800">
                {success}
              </div>
              <button
                type="button"
                onClick={() => setSuccess(null)}
                className="text-green-500 hover:text-green-700"
                data-cy="success-close"
              >
                ×
              </button>
            </div>
          )}

          {/* Current Price Display */}
          <div className="bg-gray-50 p-4 rounded-lg">
            <div className="text-sm text-gray-600 mb-1">Current Price</div>
            <div className="text-2xl font-bold text-black">
              {currentPrice ? `$${currentPrice.toFixed(2)}` : 'Loading...'}
            </div>
          </div>

          {/* Wallet Selection */}
          <div>
            <label htmlFor="wallet" className="block text-sm font-medium text-black mb-2">
              Select Account/Wallet
            </label>
            <select
              id="wallet"
              value={selectedWalletId}
              onChange={(e) => setSelectedWalletId(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-md text-black focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              required
              disabled={isExecuting || isLoadingWallets}
              data-cy="trade-wallet-select"
            >
              {isLoadingWallets ? (
                <option value="">Loading wallets...</option>
              ) : wallets.length === 0 ? (
                <option value="">No wallets available</option>
              ) : (
                wallets.map((wallet) => (
                  <option key={wallet.wallet_uuid} value={wallet.wallet_uuid}>
                    {wallet.name} - ${wallet.cash.toFixed(2)} available
                  </option>
                ))
              )}
            </select>
            {selectedWalletId && wallets.length > 0 && (
              <div className="mt-2 text-xs text-gray-600">
                Available cash: ${wallets.find(w => w.wallet_uuid === selectedWalletId)?.cash.toFixed(2) || '0.00'}
              </div>
            )}
          </div>

          {/* Quantity Input */}
          <div>
            <label htmlFor="quantity" className="block text-sm font-medium text-black mb-2">
              Quantity
            </label>
            <input
              type="number"
              id="quantity"
              value={quantity}
              onChange={(e) => setQuantity(e.target.value)}
              placeholder="Enter quantity"
              min="0"
              step="0.01"
              className="w-full px-3 py-2 border border-gray-300 rounded-md text-black focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              required
              disabled={isExecuting || !currentPrice}
              data-cy="trade-quantity"
            />
          </div>

          {/* Total Value Display */}
          {quantity && currentPrice && (
            <div className="bg-blue-50 p-4 rounded-lg">
              <div className="text-sm text-gray-600 mb-1">Total Value</div>
              <div className="text-xl font-bold text-blue-600">
                ${totalValue.toFixed(2)}
              </div>
            </div>
          )}

          {/* Trading Hours Warning */}
          {!isTradingHours && (
            <div className="bg-yellow-50 border border-yellow-200 p-3 rounded-lg">
              <div className="text-sm text-yellow-800">
                ⚠️ Market is currently closed. Orders will be placed when market opens.
              </div>
            </div>
          )}

          {/* Action Buttons */}
          <div className="flex gap-3 pt-4">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 px-4 py-2 border border-gray-300 rounded-md text-black hover:bg-gray-50"
              disabled={isExecuting}
              data-cy="trade-cancel"
            >
              Cancel
            </button>
            <button
              type="submit"
              className={`flex-1 px-4 py-2 rounded-md text-white font-semibold ${type === 'buy'
                ? 'bg-blue-600 hover:bg-blue-700'
                : 'bg-red-600 hover:bg-red-700'
                } ${isExecuting || !quantity || !currentPrice || !isTradingHours || !selectedWalletId || isLoadingWallets
                  ? 'opacity-50 cursor-not-allowed'
                  : ''
                }`}
              disabled={isExecuting || !quantity || !currentPrice || !isTradingHours || !selectedWalletId || isLoadingWallets}
              data-cy="trade-submit"
            >
              {isExecuting ? 'Executing...' : `${type === 'buy' ? 'Buy' : 'Sell'} ${ticker}`}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
