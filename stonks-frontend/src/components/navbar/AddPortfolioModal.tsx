import { ReactNode, useState } from "react";

export default function AddPortfolioModal({
    onClose,
    onSubmit,
}: {
    onClose: () => void;
    onSubmit: (name: string, startingCash: number) => void;
}): ReactNode {
    const [portfolioName, setPortfolioName] = useState("");
    const [startingCash, setStartingCash] = useState("10000");
    const [error, setError] = useState("");

    const handleSubmit = () => {
        // Validation
        if (!portfolioName.trim()) {
            setError("Portfolio name is required");
            return;
        }

        const cashAmount = parseFloat(startingCash);
        if (isNaN(cashAmount) || cashAmount < 0) {
            setError("Starting cash must be a positive number");
            return;
        }

        onSubmit(portfolioName.trim(), cashAmount);
    };

    return (
        <div className="fixed inset-0 flex items-center justify-center bg-black/50 z-50">
            <div className="bg-white rounded-lg p-6 w-96 max-w-md">
                <div className="flex justify-between items-center mb-4">
                    <h2 className="text-xl font-bold text-black">Create New Portfolio</h2>
                    <button
                        onClick={onClose}
                        className="text-gray-500 hover:text-gray-700 text-2xl"
                    >
                        ×
                    </button>
                </div>

                <div className="mb-4">
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                        Portfolio Name
                    </label>
                    <input
                        type="text"
                        value={portfolioName}
                        onChange={(e) => {
                            setPortfolioName(e.target.value);
                            setError("");
                        }}
                        placeholder="Portfolio name..."
                        className="w-full p-2 border border-gray-300 rounded-md text-black focus:outline-none focus:ring-2 focus:ring-blue-500"
                        autoFocus
                    />
                </div>

                <div className="mb-4">
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                        Starting Cash ($)
                    </label>
                    <input
                        type="number"
                        value={startingCash}
                        onChange={(e) => {
                            setStartingCash(e.target.value);
                            setError("");
                        }}
                        placeholder="10000"
                        min="0"
                        step="100"
                        className="w-full p-2 border border-gray-300 rounded-md text-black focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                </div>

                {error && (
                    <div className="mb-4 text-sm text-red-600">
                        {error}
                    </div>
                )}

                <div className="flex gap-2">
                    <button
                        onClick={handleSubmit}
                        className="flex-1 bg-blue-500 text-white px-4 py-2 rounded-md hover:bg-blue-600 transition-colors"
                    >
                        Create Portfolio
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

