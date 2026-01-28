import { ReactNode } from "react";
import PortfolioOveriew from "./components/portfolioOverview"
import StockPerformance from "./components/stockPerformance"
import StockHoldings from "./components/stockHoldings"
import DashboardProvider from "./components/dashboardContext";


export default function Dashboard(): ReactNode {

  return (
  <DashboardProvider>
    <div className="flex flex-col w-full h-full gap-1">
      <div className="flex w-full h-full gap-1">
        <PortfolioOveriew/>
        <StockPerformance/>
      </div>
      <StockHoldings/>
    </div>
  </DashboardProvider>
  );
}