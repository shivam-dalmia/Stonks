"use client"
import {ArrowUpIcon, ArrowDownIcon} from "@heroicons/react/24/solid"
import {ReactNode, useCallback } from "react";
import { useNavbar } from "@/components/navbarContext";
import { PencilIcon } from '@heroicons/react/24/outline';
import RenameModal from "./renameModal";
import DeleteModal from "./deleteModal";

import { useDashboard } from "./dashboardContext";

export default function PortfolioOverview(): ReactNode {
  const {getActivePortfolio} = useNavbar();
  const {isRenameModalOpen, setIsRenameModalOpen, isDeleteModalOpen, setIsDeleteModalOpen} = useDashboard();
  const portfolio = getActivePortfolio();
  console.log("Overview Percentage:", portfolio?.percentage, portfolio?.percentage.toLocaleString("en-US"));

  const onRenameClick = useCallback(() => {
    setIsRenameModalOpen(true);
  }, [setIsRenameModalOpen]);

  const onDeleteClick = useCallback(() => {
    setIsDeleteModalOpen(true);
  }, [setIsDeleteModalOpen]);
  return (
  <div className="
      bg-[#121212]
      border-black 
      border-1 
      rounded-md 
      text-white
      w-1/3
      p-2
      "
      data-cy="portfolio-overview"
      >
      {portfolio ? 
      <div className="flex flex-col w-full h-full">
        <div className="text-black">
          <RenameModal 
                isOpen={isRenameModalOpen}
                onClose={() => setIsRenameModalOpen(false)}
                portfolioId={portfolio.id}
                portfolioName={portfolio.name}
          />
          <DeleteModal 
                isOpen={isDeleteModalOpen}
                onClose={() => setIsDeleteModalOpen(false)}
                portfolioId={portfolio.id}
                portfolioName={portfolio.name}
          />
        </div>
        <div className="flex flex-row justify-between items-center">
          <p className="text-lg">{portfolio.name}</p>
          <button onClick={onRenameClick}
            data-cy="rename-portfolio-button"
          >
            <PencilIcon className="w-7 h-full inline pb-1 hover:text-gray-400 cursor-pointer"/>
          </button>
        </div>
        <p className="text-7xl">${portfolio.value.toLocaleString("en-US")}</p>
        <div className="flex flex-col justify-end flex-1">
          <p className="text-base">Available Balance</p>
          <div className="flex">
            <p className="text-4xl">${portfolio.balance.toLocaleString("en-US")}</p>
            <p className={portfolio.percentage > 0 ? "text-2xl text-green-500 ml-10" : "text-2xl text-red-500 ml-10"}>
              {portfolio.percentage > 0 ? <ArrowUpIcon className="w-7 h-7 inline"/>: <ArrowDownIcon className="w-7 h-7 inline"/>}
              {portfolio.percentage > 0 ? "+": ""}
              {portfolio.percentage != -1 ? portfolio.percentage.toLocaleString("en-US") + "%" : "—"}
            </p>
          </div>
        </div>
        <div className="flex justify-end mt-4">
          <button 
            className="text-white text-base bg-red-600 hover:bg-red-700 rounded-md px-2 m-1 transition-colors"
            onClick={onDeleteClick}
            data-cy="delete-portfolio-button"
            >
           Delete
          </button>
        </div>
      </div>
      :
      /**Replace this buy selecting a default portfolio for the user */
      <div className="text-7xl w-full h-full">No Portfolio Selected</div>
      }  
  </div>
  );
  
}
