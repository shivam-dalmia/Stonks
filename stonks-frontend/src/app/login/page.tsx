// app/login/page.tsx
"use client";

import { PencilIcon } from "@heroicons/react/24/solid";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { getCurrentUser, getGoogleLoginUrl } from "@/api/authApi";

// Toggle this to true when backend auth is wired up
const AUTH_ENABLED = true;

// ---- This is the actual page Next.js uses for /login ----
export default function Login() {
  return (
    <Suspense
      fallback={
        <div className="h-screen flex items-center justify-center bg-slate-950">
          <p className="text-lg text-gray-100">Loading...</p>
        </div>
      }
    >
      <LoginContent />
    </Suspense>
  );
}

// ---- All your hook logic lives here ----
function LoginContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const next = searchParams.get("next") ?? "/dashboard";

  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [checking, setChecking] = useState(true);
  const [error, setError] = useState("");

  // Only do session checking when real auth is enabled
  useEffect(() => {
    const checkSession = async () => {
      if (!AUTH_ENABLED) {
        setChecking(false);
        return;
      }

      try {
        const user = await getCurrentUser();
        if (user) {
          router.push(next);
          return;
        }
      } catch {
        // Not logged in; stay on login
      } finally {
        setChecking(false);
      }
    };

    checkSession();
  }, [router, next]);

  if (checking) {
    return (
      <div className="h-screen flex items-center justify-center bg-slate-950">
        <p className="text-lg text-gray-100">Checking session…</p>
      </div>
    );
  }

  return (
    <div className="h-screen bg-slate-950 flex flex-col items-center text-gray-100">
      <header className="w-full flex justify-center py-8">
        <h1 className="font-extrabold text-6xl tracking-widest text-gray-100">
          STONKS
        </h1>
      </header>

      <div className="bg-slate-900/90 rounded-2xl p-12 w-full max-w-2xl mt-8 shadow-2xl border border-slate-800">
        <h2 className="text-3xl font-semibold text-center mb-10">
          Login to your account
        </h2>

        <div className="space-y-8">
          {/* Error Message */}
          {error && (
            <div className="bg-red-900/40 border border-red-500 text-red-200 px-4 py-3 rounded-lg text-sm">
              {error}
            </div>
          )}

          {/* Google Auth Button */}
          <div className="mt-6">
            <a
              href={getGoogleLoginUrl()}
              className="w-full bg-slate-900 border border-slate-700 rounded-lg py-3 flex items-center justify-center gap-3 text-base hover:bg-slate-800 transition-colors"
            >
              <svg className="w-6 h-6" viewBox="0 0 24 24">
                <path
                  fill="#4285F4"
                  d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                />
                <path
                  fill="#34A853"
                  d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                />
                <path
                  fill="#FBBC05"
                  d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
                />
                <path
                  fill="#EA4335"
                  d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
                />
              </svg>
              <span className="text-gray-100">Log in with Google</span>
            </a>
          </div>
        </div>
      </div>
    </div>
  );
}
