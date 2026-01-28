import { ReactNode } from "react";

export type NavItemProps = {
    id: number;
    icon?: ReactNode;
    name: string;
    route: string;
    isActive?: boolean;
    subItems?: Array<NavItemProps>;
    onNavClick: (event: React.MouseEvent<HTMLButtonElement>) => void;
};

export type NavBarItem = {
    id: number;
    icon?: ReactNode;
    name: string;
    route: string;
    subItems?: Array<NavItemProps>;
};

export type PortfoliosProps = {
    id: number;
    icon?: ReactNode;
    name: string;
    route: string;
    onPortfoliosClick: (event: React.MouseEvent<HTMLButtonElement>) => void;
};

export type PortfolioProps = {
    id: string;
    name: string;
    isActive: boolean | null;
    onPortfolioClick: (event: React.MouseEvent<HTMLButtonElement>) => void;
};
