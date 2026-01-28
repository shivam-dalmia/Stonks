import {ReactNode, useCallback, useEffect, useState } from "react";
import { renameWallet } from "@/api/stockApi";
import { useNavbar } from "@/components/navbarContext";

interface RenameModalProps {
  isOpen: boolean;
  onClose: () => void;
  portfolioId: string;
  portfolioName: string;
}

export default function RenameModal({ isOpen, onClose, portfolioId, portfolioName }: RenameModalProps): ReactNode {
    const [newName, setNewName] = useState<string>(portfolioName);
    const [isExecuting, setIsExecuting] = useState(false);
    const {updateWallets} = useNavbar();

    // Reset form when modal opens/closes
    useEffect(() => {
    if (isOpen) {
        setNewName(portfolioName);
        setIsExecuting(false);
    }
    }, [isOpen, portfolioName]);

    const onInputChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
        setNewName(e.target.value);
        console.log("Rename Modal State:", 
            {newName: newName, portfolioId: portfolioId, portfolioName: portfolioName, isExecuting: isExecuting, test: portfolioId !== null}
        )
    }, [isExecuting, newName, portfolioId, portfolioName]);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setIsExecuting(true);

        try {
            if (!portfolioId || !portfolioName || !newName) {
                throw new Error('Invalid portfolio data');
            } else if (portfolioName === newName) {
                onClose();
                return;
            }

            // Mock response - in real implementation, this would be the actual API response
            console.log(`Rename request placed:`, {
                portfolioId: portfolioId,
                portfolioName: portfolioName,
                newName: newName
            });


            // TODO: Replace with actual API call when backend is ready
            // Mock API call - simulate network delay
            const ok = await renameWallet(portfolioId, newName);

            if (!ok) {
                throw new Error('API call failed');
            }
           

            const ok2 = await updateWallets();
            if (!ok2) {
                throw new Error('Failed to update wallets after renaming');
            }
            // Show success message (you could add a toast notification here)
            alert(`Portfolio ${portfolioName} renamed to ${newName} successfully!`);
            onClose();
        } catch (error) {
            console.error('Rename execution error:', error);
            alert('Failed to place order. Please try again.');
        } finally {
            setIsExecuting(false);
        }
    };

    if (!isOpen) return null;

    return (
    <div className="fixed inset-0 bg-black/20 backdrop-blur-sm flex items-center justify-center z-50" data-cy="rename-modal-overlay">
        <div className="bg-white/95 backdrop-blur-md rounded-lg p-6 w-full max-w-md mx-4 shadow-2xl border border-white/20" data-cy="rename-modal">
            <div className="flex justify-between items-center mb-4">
                <h2 className="text-2xl font-bold" data-cy="rename-modal-title">
                    Rename
                </h2>
                <button
                    onClick={onClose}
                    className="text-gray-500 hover:text-gray-700 text-2xl"
                    disabled={isExecuting}
                    data-cy="rename-modal-close"
                >
                    x
                </button>
            </div>
            <form onSubmit={handleSubmit} className="space-y-4">

                {/* New Name Input */}
                <div>
                    <label htmlFor="New Name" className="block text-sm font-medium text-gray-700 mb-2">
                    New Name
                    </label>
                    <input
                    type="text"
                    id="rwename"
                    value={newName}
                    onChange={onInputChange}
                    placeholder="Enter new portfolio name"
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                    required
                    disabled={isExecuting}
                    data-cy="portfolio-rename-input"
                    />
                </div>

                {/* Action Buttons */}
                <div className="flex gap-3 pt-4">
                    <button
                    type="button"
                    onClick={onClose}
                    className="flex-1 px-4 py-2 border border-gray-300 rounded-md text-gray-700 hover:bg-gray-50"
                    disabled={isExecuting}
                    data-cy="rename-cancel"
                    >
                    Cancel
                    </button>
                    <button
                    type="submit"
                    className={`flex-1 px-4 py-2 rounded-md text-white font-semibold bg-blue-600 hover:bg-blue-700 
                        ${
                        isExecuting || !newName || !portfolioId || !portfolioName
                        ? 'opacity-50 cursor-not-allowed' 
                        : ''
                    }`}
                    disabled={isExecuting || !newName || !portfolioId || !portfolioName}
                    data-cy="rename-submit"
                    >
                    {isExecuting ? 'Executing...' : "Rename"}
                    </button>
                </div>
            </form>
        </div>
    </div>
    );
}
