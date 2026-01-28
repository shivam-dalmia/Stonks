import { ReactNode } from "react";
import { StopIcon, UserCircleIcon } from "@heroicons/react/24/solid";
import { NavItemProps, PortfolioProps, PortfoliosProps } from "./types";

export function NavItem(props: NavItemProps): ReactNode {
    return (
        <li className="w-full">
            <button
                onClick={props.onNavClick}
                className={`${
                    props.isActive ? "bg-[#6D6D6D]" : ""
                } rounded-md py-4 w-full flex items-center hover:bg-[#4C4C4C] transition-colors hover:cursor-pointer`}
            >
                {props.icon && <span className="ml-5">{props.icon}</span>}
                <span className="ml-5 text-xl font-bold">{props.name}</span>
            </button>
        </li>
    );
}

export function WalletItem(props: PortfolioProps): ReactNode {
    return (
        <li
            className="w-full px-2"
            data-cy="portfolio-item"
            data-key={props.id}
        >
            <button
                onClick={props.onPortfolioClick}
                className={`${
                    props.isActive ? "bg-[#6D6D6D] active" : ""
                } rounded-md w-7/8 py-2 hover:bg-[#4C4C4C] flex items-center transition-colors hover:cursor-pointer ml-4`}
            >
                <span className="px-4 w-full text-left font-semibold text-lg truncate">{props.name}</span>
            </button>
        </li>
    );
}

export function PortfolioDropdown(props: PortfoliosProps): ReactNode {
    return (
        <li className="w-full">
            <button
                onClick={props.onPortfoliosClick}
                className={`rounded-md w-full py-4 flex items-center hover:bg-[#4C4C4C] transition-colors hover:cursor-pointer`}
            >
                {props.icon && <span className="ml-5">{props.icon}</span>}
                <span className="ml-5 text-xl font-bold">{props.name}</span>
            </button>
        </li>
    );
}

export function UserProfileButton({ name, onClick }: { name: string; onClick: () => void }): ReactNode {
    return (
        <button
            className="bg-[#6D6D6D] rounded-md w-full h-3/20 hover:bg-[#4C4C4C] transition-colors"
            onClick={onClick}
        >
            <UserCircleIcon className="w-1/5 h-full inline" />
            <span className="ml-5 text-xl font-bold">{name}</span>
        </button>
    );
}
