"use client"
import { ReactNode, useCallback, useState } from "react";
import { PortfolioHoldingProps } from "../types/types";
import { PortfolioHolding } from "@/api/types";
import { StockHolding } from "./stockHolding";
import { useDashboard } from "./dashboardContext";
import { useNavbar } from "@/components/navbarContext";

import TradeModal from '@/components/TradeModal'

export default function StockHoldings(): ReactNode {
    const {isBuyModalOpen, isSellModalOpen, setIsBuyModalOpen, setIsSellModalOpen} = useDashboard();
    const [activeTicker, setActiveTicker] = useState<string | null>(null);
    const [activePrice, setActivePrice] = useState<number | null>(null);
    const {getActiveHoldings, currentPortfolioId} = useNavbar();
    const thClass: string = "p-3 font-bold bg-[#242424]";
    
    const holdings = getActiveHoldings();
    // Dynamically render stock holdings based on the current portfolio's holdings held in the navbar context.
     const onBuyClick = useCallback((ticker: string, price: number) => {
        setActiveTicker(ticker);
        setActivePrice(price);
        setIsBuyModalOpen(true);
    }, [setIsBuyModalOpen]);

    const onSellClick = useCallback((ticker: string, price: number) => {
        setActiveTicker(ticker);
        setActivePrice(price);
        setIsSellModalOpen(true);
    }, [setIsSellModalOpen]);

    const stockHoldings = holdings?.map((myStock: PortfolioHolding) => {
        if (!currentPortfolioId) throw Error('currentPortfolioId is null');
        const props: PortfolioHoldingProps = {...myStock, portfolio_id: currentPortfolioId, onBuyClick: onBuyClick, onSellClick: onSellClick}
        return <StockHolding key={myStock.ticker} {...props}/>
    })

    return (
    <div className="
        bg-[#121212]
        rounded-md 
        text-white
        w-full
        h-full
        p-2
    "
    data-cy="stock-holdings"
    >
        <div className="text-black">
            <TradeModal
                isOpen={isBuyModalOpen}
                onClose={() => setIsBuyModalOpen(false)}
                type="buy"
                ticker={activeTicker ? activeTicker: ""}
                currentPrice={activePrice}
                walletId={currentPortfolioId ?? undefined}
            />
            <TradeModal
                isOpen={isSellModalOpen}
                onClose={() => setIsSellModalOpen(false)}
                type="sell"
                ticker={activeTicker ? activeTicker: ""}
                currentPrice={activePrice}
                walletId={currentPortfolioId ?? undefined}
            />
        </div>
        
        <p className="text-lg">Stock Holdings</p>
        <div className="h-2/3 max-h-[45vh] w-full bg-[#242424] overflow-y-auto rounded-md">
            <table className="
            bg-[#242424]
            rounded-md 
            w-full
            h-full
            table-fixed
            "
            data-cy="stock-holdings-table"
            >
                <thead className="sticky top-0">
                    {/* Table header with button column */}
                    <tr>
                        <th className={thClass}><p>Ticker</p></th>
                        <th className={thClass}><p>Quantity</p></th>
                        <th className={thClass}><p>Value</p></th>
                        <th className={thClass}><p>Market Cap</p></th>
                        <th className={thClass}><p>Change</p></th>
                        <th className={thClass}><p>Allocation</p></th>
                        <th className={thClass}></th>
                    </tr>
                </thead>
                <tbody className="bg-[#242424]">
                    {stockHoldings}
                </tbody>
            </table>
        </div>
    </div>
    );
}
