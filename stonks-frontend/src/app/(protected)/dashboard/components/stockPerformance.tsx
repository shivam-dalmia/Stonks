"use client"

import { ReactNode, useState, useEffect } from "react"
import StockChart from "@/components/StockChart"
import PortfolioChart from "./portfolioChart"
import { useNavbar } from "@/components/navbarContext"

export default function StockPerformance(): ReactNode {
    const { getActivePortfolio, getActiveHoldings } = useNavbar();
    const portfolio = getActivePortfolio();
    const holdings = getActiveHoldings();
    
    const isDisabled = portfolio === null;
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [selectedTicker, setSelectedTicker] = useState<string>('');
    const [viewMode, setViewMode] = useState<'stock' | 'portfolio'>('portfolio');

    // Keep selected ticker in sync when holdings change and no ticker is chosen yet.
    useEffect(() => {
        if (!selectedTicker && holdings?.length) {
            setSelectedTicker(holdings[0].ticker);
        }
    }, [holdings, selectedTicker]);

    const handleStockSelect = (ticker: string) => {
        setSelectedTicker(ticker);
        setViewMode('stock');
        setIsModalOpen(false);
    };

    const handlePortfolioView = () => {
        setViewMode('portfolio');
    };

    return (
        <>
            <div className="p-2 bg-[#121212] text-white rounded-md border-black border-1 w-full">
                <div className="flex gap-2 justify-between">
                    <div className="flex flex-col w-1/3 gap-2">
                        <StockPerformanceButton 
                            text="View Stock Performance" 
                            onClick={() => setIsModalOpen(true)} 
                            disabled={isDisabled || !holdings?.length}
                            isActive={viewMode === 'stock'}
                        />
                        <StockPerformanceButton 
                            text="View Portfolio Performance" 
                            onClick={handlePortfolioView} 
                            disabled={isDisabled}
                            isActive={viewMode === 'portfolio'}
                        />
                    </div>
                    <div className="w-2/3">
                        {isDisabled ? (
                            <NoPortfolioMessage />
                        ) : viewMode === 'stock' ? (
                            <div>
                                <div className="px-4 py-2 bg-black rounded-t-lg border border-gray-800 border-b-0">
                                    <h3 className="text-lg font-semibold text-white">
                                        {selectedTicker || 'Select a stock'}
                                        <span className="text-sm font-normal text-gray-400 ml-2">Stock Performance</span>
                                    </h3>
                                </div>
                                <div className="[&>div]:rounded-t-none">
                                    {selectedTicker ? (
                                        <StockChart ticker={selectedTicker} height="280px" />
                                    ) : (
                                        <div className="w-full h-[280px] bg-black rounded-lg border border-gray-800 flex items-center justify-center text-gray-400">
                                            Select a stock from your holdings to view its chart.
                                        </div>
                                    )}
                                </div>
                            </div>
                        ) : (
                            <div>
                                <div className="px-4 py-2 bg-black rounded-t-lg border border-gray-800 border-b-0">
                                    <h3 className="text-lg font-semibold text-white">
                                        {portfolio?.name ?? 'Portfolio'}
                                        <span className="text-sm font-normal text-gray-400 ml-2">Portfolio Performance</span>
                                    </h3>
                                </div>
                                <div className="[&>div]:rounded-t-none">
                                    <PortfolioChart 
                                        portfolioId={portfolio?.id ?? 0}
                                        portfolioValue={portfolio?.value}
                                        height="280px"
                                        showControls={true}
                                    />
                                </div>
                            </div>
                        )}
                    </div>
                </div>
            </div>

            {/* Stock Selection Modal */}
            {isModalOpen && (
                <StockSelectionModal 
                    holdings={holdings}
                    currentTicker={selectedTicker}
                    onSelect={handleStockSelect}
                    onClose={() => setIsModalOpen(false)}
                />
            )}
        </>
    )
}

function NoPortfolioMessage(): ReactNode {
    return (
        <div className="w-full h-[280px] bg-black rounded-lg shadow-sm border border-gray-800 flex items-center justify-center">
            <div className="text-center p-8">
                <h3 className="text-lg font-semibold text-white mb-2">No Portfolio Selected</h3>
                <p className="text-sm text-gray-400">
                    Please select a portfolio from the sidebar to view performance charts
                </p>
            </div>
        </div>
    );
}

function StockPerformanceButton({text, onClick, disabled, isActive}: {text: string, onClick: () => void, disabled?: boolean, isActive?: boolean}): ReactNode {
    return (
        <button 
        className={`rounded-md px-2 py-1 text-md transition-colors ${
            disabled 
                ? 'bg-gray-400 text-gray-600 cursor-not-allowed'
                : isActive
                    ? 'bg-blue-500 text-white'
                    : 'bg-[#F9F9F9] text-black hover:bg-[#E0E0E0]'
        }`}
        onClick={onClick}
        disabled={disabled}
        >
            {text}
        </button>
    )
}

function StockSelectionModal({
    holdings,
    currentTicker,
    onSelect,
    onClose
}: {
    holdings: { ticker: string; quantity: number; value: number }[];
    currentTicker: string;
    onSelect: (ticker: string) => void;
    onClose: () => void;
}): ReactNode {
    const [selectedStock, setSelectedStock] = useState<string>(currentTicker);

    const handleSubmit = () => {
        if (selectedStock) {
            onSelect(selectedStock);
        }
    };

    return (
        <div className="fixed inset-0 flex items-center bg-black/40 justify-center z-50">
            <div className="bg-white rounded-lg p-6 w-96 max-w-md">
                <div className="flex justify-between items-center mb-4">
                    <h2 className="text-xl font-bold text-black">Select Stock</h2>
                    <button 
                        onClick={onClose}
                        className="text-gray-500 hover:text-gray-700 text-2xl"
                    >
                        ×
                    </button>
                </div>

                <div className="mb-4">
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                        Choose a stock from your portfolio:
                    </label>
                    <select
                        value={selectedStock}
                        onChange={(e) => setSelectedStock(e.target.value)}
                        className="w-full p-2 border border-gray-300 rounded-md text-black focus:outline-none focus:ring-2 focus:ring-blue-500"
                    >
                        {holdings.map((holding) => {
                            const qty = Number.isFinite(holding.quantity) ? holding.quantity : 0;
                            const val = Number.isFinite(holding.value) ? holding.value : 0;
                            return (
                                <option key={holding.ticker} value={holding.ticker}>
                                    {holding.ticker} - {qty} shares (${val.toLocaleString()})
                                </option>
                            );
                        })}
                    </select>
                </div>

                <div className="flex gap-2">
                    <button
                        onClick={handleSubmit}
                        className="flex-1 bg-blue-500 text-white px-4 py-2 rounded-md hover:bg-blue-600 transition-colors"
                    >
                        View Chart
                    </button>
                    <button
                        onClick={onClose}
                        className="flex-1 bg-gray-300 text-black px-4 py-2 rounded-md hover:bg-gray-400 transition-colors"
                    >
                        Cancel
                    </button>
                </div>
            </div>
        </div>
    );
}
