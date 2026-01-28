"use client";
import { Holding, PortfolioHolding, PortfolioOveriew, Wallet } from "@/api/types";
import { createContext, useContext, useState, ReactNode, useCallback, useEffect } from "react";
import { getWallets, getStockDetail } from "@/api/stockApi";

type NavbarContextType = {
    currentPortfolioId: string | null;
    setCurrentPortfolioId: (overview: string) => void;

    wallets: Wallet[];

    getActivePortfolio: () => PortfolioOveriew | null;
    getActiveHoldings: () => PortfolioHolding[];

    updateWallets: () => Promise<boolean>;
};

const NavbarContext = createContext<NavbarContextType | undefined>(undefined);

// NOTE: Navbar might try to fetch wallets before the user logs in or signs up.
// NOTE: CurrentHoldings may not have all the agreed upon attributes for display.
// NOTE: Not sure how to get the percentage allocation here yet.
// NOTE: Not sure if I should prevent the user from having no portfolios.

export default function NavbarProvider({children}: {children: ReactNode}): ReactNode {
    const [currentPortfolioId, setCurrentPortfolioId] = useState<string | null>(null);
    const [wallets, setWallets] = useState<Wallet[]>([]);
    const [lastRefresh, setLastRefresh] = useState<number>(0);
    console.log(lastRefresh);
    useEffect(() => {
        // Fetch wallets from backend on initial load
        const load = async () => {
            const wallets = await getWallets();
            if (!wallets || wallets.length == 0) {
                setCurrentPortfolioId(null);
                setWallets([]);
                throw new Error("No wallets found");
            }

            const allFetches: Promise<void>[] = [];
            wallets.forEach(w => {
            w.current_holdings.forEach(h => {
                const p = getStockDetail(h.symbol).then(detail => {
                h.marketCap = detail?.market_cap ?? -1;
                h.previous_close = detail?.previous_close ?? -1;
                });
                allFetches.push(p);
            });
            });

            await Promise.all(allFetches);  // ← wait for ALL details

            setWallets([...wallets]);  // only update state after everything is ready
        };

        load();
    }, []);

    // Sets the portfolioId on wallet change or currentPortfolioId change
    useEffect(() => {

        if (wallets.length !== 0 && (currentPortfolioId == null || !wallets.some(w => w.wallet_uuid === currentPortfolioId))) {
            const firstWallet = wallets[0];
            setCurrentPortfolioId(firstWallet.wallet_uuid);
        }
    }, [wallets, currentPortfolioId]);

    // Function to refresh wallets from backend
    const updateWallets = useCallback(async () => {
        // Fetch wallets from backend
        const wallets = await getWallets();
        if (!wallets || wallets.length == 0) {
            setCurrentPortfolioId(null);
            setWallets([]);
            throw new Error("No wallets found");
        }

        const allFetches: Promise<void>[] = [];
        wallets.forEach(w => {
        w.current_holdings.forEach(h => {
            const p = getStockDetail(h.symbol).then(detail => {
            h.marketCap = detail?.market_cap ?? -1;
            h.previous_close = detail?.previous_close ?? -1;
            });
            allFetches.push(p);
        });
        });

        await Promise.all(allFetches);  // ← wait for ALL details

        setWallets([...wallets]);  // only update state after everything is ready
        return wallets.length > 0;
    }, []);

    // Get the active portfolio based on currentPortfolioId
    const getActivePortfolio = useCallback(() => {
        const activeWallet = wallets?.find(w => w.wallet_uuid === currentPortfolioId) ?? null;
        if (!activeWallet) return null;
        const total_money_invested = activeWallet.starting_cash - activeWallet.cash;
        const total_return_percent = ((activeWallet.total_market_value - total_money_invested) / total_money_invested) * 100
        const activePortfolio: PortfolioOveriew = {
            id: activeWallet.wallet_uuid,
            name: activeWallet.name,
            value: activeWallet.total_market_value,
            balance: activeWallet.cash,
            percentage: isNaN(total_return_percent) ? 0 : total_return_percent,
        }
        return activePortfolio
    }, [wallets, currentPortfolioId]);

    // Get the active holdings based on currentPortfolioId
    const getActiveHoldings = useCallback(() => {
        const activeWallet = wallets?.find(w => w.wallet_uuid === currentPortfolioId) ?? null;
        let activeHoldings: PortfolioHolding[] = [];
        if (activeWallet) {
            const raw = activeWallet.current_holdings;
            activeHoldings = raw.map((h: Holding) => {
                const qty = h.quantity ?? -1;
                const price = h.avg_cost ?? -1;
                const value = h.market_value ?? qty * price;
                const allocation = value / activeWallet.total_market_value * 100;
                const marketCap = h.marketCap ?? -1;
                const change = h.previous_close != null ? ((price - h.previous_close) / h.previous_close) * 100 : 0;
                console.log("Allocation for", h.symbol, ":", allocation);
                return {
                    ticker: h.symbol,
                    quantity: qty,
                    value: value,
                    marketCap: marketCap,
                    change: change,
                    allocation: allocation,
                };
            });
        }
        return activeHoldings;
    }, [wallets, currentPortfolioId]);

    return (
        <NavbarContext.Provider
        value={{
            currentPortfolioId,
            setCurrentPortfolioId,
            wallets,
            updateWallets,
            getActivePortfolio,
            getActiveHoldings,
        }}
        >
        {children}
        </NavbarContext.Provider>
    );
};

export function useNavbar(): NavbarContextType {
  const context = useContext(NavbarContext);
  if (!context) throw new Error("useNavbar must be used within NavbarProvider");
  return context;
};
