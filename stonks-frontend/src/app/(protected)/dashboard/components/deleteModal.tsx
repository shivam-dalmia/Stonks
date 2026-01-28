import {ReactNode, useEffect, useState } from "react";
import { deleteWallet } from "@/api/stockApi";
import { useNavbar } from "@/components/navbarContext";
// import { updateOptions } from "recharts/types/state/rootPropsSlice";


interface DeleteModalProps {
  isOpen: boolean;
  onClose: () => void;
  portfolioId: string;
  portfolioName: string;
}

export default function DeleteModal({ isOpen, onClose, portfolioId, portfolioName }: DeleteModalProps): ReactNode {
    const {updateWallets} = useNavbar();
    const [isExecuting, setIsExecuting] = useState(false);

    // Reset form when modal opens/closes
    useEffect(() => {
    if (isOpen) {
        setIsExecuting(false);
    }
    }, [isOpen]);


    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setIsExecuting(true);

        try {
            if (!portfolioId) {
                throw new Error('Invalid portfolio data');
            } 

            // TODO: Replace with actual API call when backend is ready
            // Mock API call - simulate network delay
            const ok = await deleteWallet(portfolioId);

            // Mock response - in real implementation, this would be the actual API response
            console.log(`Delete request placed:`, {
                portfolioId: portfolioId,
                portfolioName: portfolioName,
            });

            if (!ok) {   
                throw new Error('API call failed');
            }

            // Update UI accordingly
            await updateWallets();

            // Show success message (you could add a toast notification here)
            alert(`Successfully deleted portfolio: ${portfolioName}!`);
            onClose();
        } catch (error) {
            console.error('Delete execution error:', error);
            alert('Failed to place order. Please try again.');
        } finally {
            setIsExecuting(false);
        }
    };

    if (!isOpen) return null;

    return (
    <div className="fixed inset-0 bg-black/20 backdrop-blur-sm flex items-center justify-center z-50" data-cy="delete-modal-overlay">
        <div className="bg-white/95 backdrop-blur-md rounded-lg p-6 w-full max-w-xl mx-4 shadow-2xl border border-white/20" data-cy="delete-modal">
            <div className="flex justify-between items-center mb-4">
                <h2 className="text-2xl font-bold" data-cy="delete-modal-title">
                    You are about to delete portfolio: <span className="text-red-600">{portfolioName}</span>
                    <br/>
                    This action is irreversible. Are you sure?
                </h2>
                <button
                    onClick={onClose}
                    className="text-gray-500 hover:text-gray-700 text-2xl"
                    disabled={isExecuting}
                    data-cy="delete-modal-close"
                >
                    x
                </button>
            </div>
            <form onSubmit={handleSubmit} className="space-y-4">
                {/* Action Buttons */}
                <div className="flex gap-3 pt-4">
                    <button
                    type="button"
                    onClick={onClose}
                    className="flex-1 px-4 py-2 border border-gray-300 rounded-md text-gray-700 hover:bg-gray-50"
                    disabled={isExecuting}
                    data-cy="delete-cancel"
                    >
                    Cancel
                    </button>
                    <button
                    type="submit"
                    className={`flex-1 px-4 py-2 rounded-md text-white font-semibold bg-red-600 hover:bg-red-700 
                        ${
                        isExecuting || !portfolioId || !portfolioName
                        ? 'opacity-50 cursor-not-allowed' 
                        : ''
                    }`}
                    disabled={isExecuting || !portfolioId || !portfolioName}
                    data-cy="delete-submit"
                    >
                    {isExecuting ? 'Executing...' : "Delete"}
                    </button>
                </div>
            </form>
        </div>
    </div>
    );
}
