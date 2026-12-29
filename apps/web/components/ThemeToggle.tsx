"use client";
import { Moon, Sun } from "lucide-react";

export function ThemeToggle() {
  return (
    <button
      aria-label="Toggle theme"
      className="btn-ghost h-9 w-9 !p-0"
      onClick={() => {
        const dark = document.documentElement.classList.toggle("dark");
        try { localStorage.setItem("theme", dark ? "dark" : "light"); } catch {}
      }}
    >
      <Moon size={18} className="dark:hidden" aria-hidden />
      <Sun size={18} className="hidden dark:block" aria-hidden />
    </button>
  );
}
