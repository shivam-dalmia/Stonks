import { ReactNode, useState, useCallback } from "react";
import { PlusIcon } from "@heroicons/react/24/solid";
import { useNavbar } from "../navbarContext";
import { createWallet } from "@/api/stockApi";
import AddPortfolioModal from "./AddPortfolioModal";

export default function AddPortfolioButton(): ReactNode {
    const { updateWallets } = useNavbar();
    const [isModalOpen, setIsModalOpen] = useState<boolean>(false);
    const [errorMsg, setErrorMsg] = useState<string>("");

    const onAddPortfolioSubmit = useCallback(async (name: string, startingCash: number) => {
        try {
            await createWallet(name, startingCash);
            await updateWallets();
            setIsModalOpen(false);
            setErrorMsg(""); // Clear error on success
        } catch (error) {
            // error message for creating wallet
            const message = error instanceof Error ? error.message : 'Failed to create wallet';
            setErrorMsg(message);
        }
    }, [updateWallets]);

    return (
        <>
            <li className="w-full h-full">
                <button
                    onClick={() => {
                        setIsModalOpen(true);
                        setErrorMsg(""); // Clear error when opening modal
                    }}
                    className="rounded-md w-full h-full flex items-center hover:bg-[#4C4C4C] transition-colors py-2 hover:cursor-pointer"
                >
                    <span className="ml-5">
                        <PlusIcon className="w-4 h-full inline pb-1" />
                    </span>
                    <span className="ml-5 text-lg font-semibold text-gray-300">Add Portfolio</span>
                </button>
                {errorMsg ? <p className="text-red-500">Error creating wallet: {errorMsg}</p> : <></>}
            </li>

            {isModalOpen && (
                <AddPortfolioModal
                    onClose={() => setIsModalOpen(false)}
                    onSubmit={onAddPortfolioSubmit}
                />
            )}
        </>
    );
}

