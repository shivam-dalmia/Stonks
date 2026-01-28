"use client"
import { JSX} from "react";
import { PortfolioHoldingProps} from "../types/types";


export function StockHolding(props: PortfolioHoldingProps): JSX.Element {
    const formatMarketCap = (v?: number | null) => {
        if (!v) return '—';
        if (v >= 1e12) return (v / 1e12).toFixed(2) + 'T';
        if (v >= 1e9) return (v / 1e9).toFixed(2) + 'B';
        if (v >= 1e6) return (v / 1e6).toFixed(2) + 'M';
        return `$${v}`;
    };
    
    const tdClass: string = "text-white p-3 text-center";
    const buttonClass: string ="text-white text-base bg-[#3044FF] rounded-md px-2 m-1 hover:bg-[#645DFF] transition-colors";
    const quantity = Number.isFinite(props.quantity) ? props.quantity : 0;
    const value = Number.isFinite(props.value) ? props.value : 0;

    
    const marketCap = props.marketCap ?? null;
    const change = props.change ?? 0;
    const allocation = props.allocation ?? 0;

    return (
        <tr className="text-black hover:bg-[#4C4C4C] transition-colors rounded-md border-t border-white" data-cy={props.portfolio_id}>
            <td className={tdClass}><p>{props.ticker}</p></td>
            <td className={tdClass}><p>{quantity !== -1 ? quantity.toLocaleString("en-US") : "—"}</p></td>
            <td className={tdClass}><p>{value !== -1 ? "$" + value.toLocaleString("en-US"): "—"}</p></td>
            <td className={tdClass}><p>{marketCap !== -1 ? "$" + formatMarketCap(marketCap) : "—"}</p></td>
            <td className={tdClass}>
                <p className={change > 0 ? "text-green-500" : "text-red-500"}>
                    {change > 0 ? "+" : ""}
                    {change.toLocaleString("en-US")}% 
                </p>
                </td>
            <td className={tdClass}><p>{allocation > 0 ? allocation.toLocaleString("en-US"): "—"}%</p></td>
            <td className={tdClass}>
                <button className={buttonClass} onClick={() => {props.onBuyClick(props.ticker, value)}}>Buy</button>
                <button className={buttonClass} onClick={() => {props.onSellClick(props.ticker, value)}}>Sell</button>
            </td>
        </tr>
    )
}
