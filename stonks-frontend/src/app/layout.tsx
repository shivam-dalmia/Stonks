// import type { Metadata } from "next";
// import "./globals.css";
// import Header from "../components/Header";
// import Navbar from "../components/navbar";
// import NavbarProvider, {} from "../components/navbarContext";

// export const metadata: Metadata = {
//   title: "Stonks",
//   description: "COMP 413",
// };

// export default function RootLayout({
//   children,
// }: Readonly<{
//   children: React.ReactNode;
// }>) {
//   return (
//     <html lang="en">
//       <body className="flex flex-col h-screen">
//         {/* later conditionally render this based on if user is logged in or not */}
//         <Header title="STONKS"/>
//         <div className="flex flex-1 gap-1 bg-[#434343] pt-1">
//             <NavbarProvider>
//               <Navbar />
//               <div className="flex-1">
//                 {children}
//               </div>
//             </NavbarProvider>
//         </div>
//       </body>
//     </html>
//   );
// }
// app/layout.tsx  (root layout: no header/nav here)
import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Stonks",
  description: "COMP 413",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="flex flex-col h-screen">{children}</body>
    </html>
  );
}
