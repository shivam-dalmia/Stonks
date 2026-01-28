import { Inria_Sans } from "next/font/google";
import { ReactNode } from "react";

const inriaSans = Inria_Sans({
  weight: ['700'],
  subsets: ['latin'],
});

export type HeaderProps = {
  title: string
}

export default function Header(props: HeaderProps): ReactNode {
  return (
    <div className="h-1/10 flex items-center justify-center">
        <h1 className={`text-[40px] font-bold ${inriaSans.className}`}>{props.title}</h1>
    </div>
  )
}