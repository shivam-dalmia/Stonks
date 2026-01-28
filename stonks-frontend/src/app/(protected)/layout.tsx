"use client"; 

import React, { useEffect, useState } from "react"; 
import { usePathname, useRouter } from "next/navigation"; 
import Header from "@/components/Header";
import Navbar from "@/components/navbar";
import NavbarProvider from "@/components/navbarContext";
import { isAuthenticated } from "@/api/authApi"; 

export default function ProtectedLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const [checking, setChecking] = useState(true); 
  const [error, setError] = useState<string | null>(null); 
  const router = useRouter(); 
  const pathname = usePathname(); 

  useEffect(() => {
    let cancelled = false; 

    async function check() {
      try {
        const ok = await isAuthenticated(); 
        if (cancelled) return; 

        if (!ok) {
          const next = encodeURIComponent(pathname || "/dashboard"); 
          router.replace(`/login?next=${next}`); 
        } else {
          setChecking(false); 
        }
      } catch (e) {
        console.log(e);
        if (cancelled) return; 
        setError("We’re having trouble checking your session. Please try again."); 
        setChecking(false); 
      }
    }

    check(); 
    return () => {
      cancelled = true; 
    };
  }, [pathname, router]); 

  if (checking) {
    return (
      <div className="flex h-screen items-center justify-center text-sm text-gray-200">
        Checking session… {/* NEW */}
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex h-screen items-center justify-center text-red-400">
        {error} {/* NEW */}
      </div>
    );
  }

  return (
    <div className="flex flex-col h-screen">
      <Header title="STONKS" />
      <div className="flex flex-1 gap-1 bg-[#434343] pt-1">
        <NavbarProvider>
          <Navbar />
          <div className="flex-1">{children}</div>
        </NavbarProvider>
      </div>
    </div>
  );
}
