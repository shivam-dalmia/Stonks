"use client";
import { ReactNode, useState, useCallback, useEffect, useMemo } from "react";
import {
    UserCircleIcon,
    ArrowRightIcon,
    ArrowLeftIcon,
    FolderIcon,
    ShoppingCartIcon,
} from "@heroicons/react/24/solid";

import { useRouter, usePathname } from "next/navigation";
import { useNavbar } from "../navbarContext";
import { getCurrentUser } from "@/api/authApi";
import { NavBarItem } from "./types";
import { NavItem, WalletItem, PortfolioDropdown, UserProfileButton } from "./NavItems";
import AddPortfolioButton from "./AddPortfolioButton";

export default function NavBar(): ReactNode {
    const [isOpen, setIsOpen] = useState<boolean>(true);
    const [displayPortfolio, setDisplayPortfolio] = useState<boolean>(false);
    const [userDisplayName, setUserDisplayName] = useState<string>("Account");
    const { currentPortfolioId, setCurrentPortfolioId, wallets } = useNavbar();
    const router = useRouter();
    const pathname = usePathname();

    const navItems = useMemo<Array<NavBarItem>>(
        () => [
            {
                id: -1,
                icon: <UserCircleIcon className="w-7 h-full inline pb-1" />,
                name: "Account",
                route: "/account",
            },
            {
                id: -2,
                icon: <FolderIcon className="w-7 h-full inline pb-1" />,
                name: "Portfolios",
                route: "/dashboard",
            },
            {
                id: -3,
                icon: <ShoppingCartIcon className="w-7 h-full inline pb-1" />,
                name: "Buy/Sell",
                route: "/buy-sell",
            },
        ],
        []
    );

    // Callback for opening and closing the portfolios dropdown.
    const onPortfoliosClick = useCallback(() => {
        setDisplayPortfolio((prev) => !prev);
    }, []);

    // Fetch user display name once; fall back to "Account" if not signed in.
    useEffect(() => {
        const loadUser = async () => {
            try {
                const user = await getCurrentUser();
                setUserDisplayName(user.username || user.email || "Account");
            } catch (err) {
                setUserDisplayName("Account");
            }
        };
        loadUser();
    }, []);

    // This effect runs *after* navigation completes
    useEffect(() => {
        // If navigated to dashboard, open portfolios automatically.
        if (pathname.endsWith("/dashboard")) {
            setDisplayPortfolio(true);
        }
    }, [pathname]);

    // Callback for routing to account page on account button click.
    const onAccountClick = useCallback(() => {
        router.push("/account");
    }, [router]);

    // Callback for hiding or displaying the navbar.
    const onArrowClick = useCallback(() => {
        setIsOpen(!isOpen);
    }, [isOpen]);

    return (
        <aside
            className={`bg-[#121212]
        border-black 
        border-1 
        rounded-md 
        text-white
        ${isOpen ? "w-1/6" : "w-[60px]"}
        p-2
        flex
        flex-col
        h-[90vh]
        overflow-y-auto
        transition-all
        duration-300
        ease-in-out
        `}
            data-cy="navbar"
        >
            <button
                className="ml-auto h-1/20 aspect-square rounded-full hover:bg-[#4C4C4C] transition-colors"
                onClick={onArrowClick}
                data-cy="navbar-toggle"
            >
                {isOpen ? (
                    <ArrowLeftIcon
                        className="w-full h-full inline"
                        data-cy="close-icon"
                    />
                ) : (
                    <ArrowRightIcon
                        className="w-full h-full inline"
                        data-cy="open-icon"
                    />
                )}
            </button>
            {isOpen && (
                <ul className="w-full h-full flex flex-col space-y-4 mt-4">
                    {navItems.map((item) => {
                        // Check if the current route starts with the item's route
                        const isActive = pathname.startsWith(item.route);

                        if (item.name === "Portfolios") {
                            return (
                                <div key={item.id}>
                                    <PortfolioDropdown
                                        {...item}
                                        onPortfoliosClick={onPortfoliosClick}
                                    />
                                    <div 
                                        className={`flex-col space-y-2 overflow-y-auto transition-all duration-300 ease-in-out ${
                                            displayPortfolio ? "max-h-[300px] opacity-100 py-2" : "max-h-0 opacity-0 py-0"
                                        }`}
                                    >
                                        {wallets?.map((wallet) => (
                                            <WalletItem
                                                key={wallet.wallet_uuid}
                                                id={wallet.wallet_uuid}
                                                name={wallet.name}
                                                isActive={pathname.startsWith("/dashboard") && currentPortfolioId === wallet.wallet_uuid}
                                                onPortfolioClick={() => {
                                                    setCurrentPortfolioId(wallet.wallet_uuid);
                                                    if (!pathname.startsWith("/dashboard")) {
                                                        router.push("/dashboard");
                                                    }
                                                }}
                                            />
                                        ))}
                                        <AddPortfolioButton />
                                    </div>
                                </div>
                            );
                        }
                        
                        return (
                            <NavItem
                                key={item.id}
                                {...item}
                                isActive={isActive}
                                onNavClick={() => {
                                    if (!pathname.endsWith(item.route)) {
                                        setDisplayPortfolio(false);
                                        router.push(item.route);
                                    }
                                }}
                            />
                        );
                    })}
                </ul>
            )}
            {isOpen && (
                <UserProfileButton 
                    name={userDisplayName} 
                    onClick={onAccountClick} 
                />
            )}
        </aside>
    );
}
