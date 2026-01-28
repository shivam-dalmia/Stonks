export type PortfolioHoldingProps = {
    portfolio_id: string;
    ticker: string;
    quantity: number;
    value: number;
    marketCap: number;
    change: number;
    allocation: number;
    onBuyClick: (ticker: string, price: number) => void;
    onSellClick: (ticker:string, price: number) => void;
}

export type BuyDetails = {
    p: number // Placeholder
}

export type SellDetails = {
    p: number // Placeholder
}
