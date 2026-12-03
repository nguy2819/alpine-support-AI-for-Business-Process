"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Bell, BookOpen, ChevronDown, FlaskConical, Inbox, Package, Search, Sparkles } from "lucide-react";

export function Logo({ className = "h-7 w-9" }: { className?: string }) {
  return (
    <svg viewBox="0 0 40 28" className={className} aria-hidden>
      <path d="M0 28 L14 6 L22 18 L27 11 L40 28 Z" fill="currentColor" />
      <path d="M14 6 L18 12.3 L15.5 11 L13 13 L11 10.7 Z" fill="#fff" opacity="0.9" />
    </svg>
  );
}

const NAV = [
  { href: "/", label: "Cases", icon: Inbox },
  { href: "/orders", label: "Orders", icon: Package },
  { href: "/policies", label: "Policies", icon: BookOpen },
  { href: "/eval", label: "AI Copilot", icon: Sparkles },
  { href: "/run", label: "Run eval", icon: FlaskConical },
];

function useActive() {
  const pathname = usePathname();
  return (href: string) => (href === "/" ? pathname === "/" : pathname.startsWith(href));
}

export function TopBar() {
  const isActive = useActive();
  return (
    <header className="sticky top-0 z-30 border-b border-gray-200 bg-white">
      <div className="flex h-16 items-center gap-4 px-4 lg:px-6">
        <Link href="/" className="flex shrink-0 items-center gap-2.5 text-brand-700">
          <Logo />
          <span className="text-xl font-bold tracking-tight text-gray-900">Alpine Support</span>
        </Link>
        <span className="hidden h-7 w-px bg-gray-200 md:block" />
        <span className="hidden text-sm text-gray-700 md:block">Alpine Outdoor Support Copilot</span>

        <div className="ml-auto hidden max-w-xl flex-1 items-center gap-2 rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm text-gray-400 lg:flex">
          <Search className="h-4 w-4" />
          <span className="flex-1">Search cases, orders, customers...</span>
          <kbd className="rounded border border-gray-200 px-1.5 font-sans text-xs text-gray-500">⌘K</kbd>
        </div>

        <div className="ml-auto flex items-center gap-3 lg:ml-4">
          <button className="relative rounded-full p-2 text-gray-600 hover:bg-gray-100" aria-label="Notifications">
            <Bell className="h-5 w-5" />
            <span className="absolute top-1.5 right-1.5 h-2 w-2 rounded-full bg-brand-500 ring-2 ring-white" />
          </button>
          <div className="flex items-center gap-1">
            <span className="flex h-9 w-9 items-center justify-center rounded-full bg-brand-100 text-sm font-semibold text-brand-800">
              AS
            </span>
            <ChevronDown className="h-4 w-4 text-gray-500" />
          </div>
        </div>
      </div>

      {/* Compact nav for small screens; the sidebar takes over from lg up. */}
      <nav className="flex gap-1 overflow-x-auto border-t border-gray-100 px-3 py-2 lg:hidden">
        {NAV.map(({ href, label, icon: Icon }) => (
          <Link
            key={href}
            href={href}
            className={`flex shrink-0 items-center gap-1.5 rounded-md px-3 py-1.5 text-sm ${
              isActive(href) ? "bg-brand-50 font-medium text-brand-800" : "text-gray-600"
            }`}
          >
            <Icon className="h-4 w-4" />
            {label}
          </Link>
        ))}
      </nav>
    </header>
  );
}

export function SideNav() {
  const isActive = useActive();
  return (
    <aside className="sticky top-[65px] hidden h-[calc(100vh-65px)] w-16 shrink-0 flex-col border-r border-gray-200 bg-white lg:flex 2xl:w-52">
      <nav className="flex flex-col gap-1 p-2 2xl:p-3">
        {NAV.map(({ href, label, icon: Icon }) => {
          const active = isActive(href);
          return (
            <Link
              key={href}
              href={href}
              title={label}
              className={`flex items-center justify-center gap-3 rounded-lg px-3 py-2.5 text-[15px] transition-colors 2xl:justify-start ${
                active ? "bg-brand-50 font-semibold text-brand-800" : "text-gray-700 hover:bg-gray-50"
              }`}
            >
              <Icon className="h-5 w-5 shrink-0" strokeWidth={1.75} />
              <span className="hidden 2xl:inline">{label}</span>
            </Link>
          );
        })}
      </nav>
      <div className="mx-3 border-t border-gray-200" />
      <div className="mt-auto flex items-center justify-center gap-2 p-3 text-brand-700 2xl:justify-start 2xl:p-5">
        <Logo className="h-8 w-11" />
        <span className="hidden text-sm leading-tight font-semibold text-gray-800 2xl:inline">
          Alpine
          <br />
          Outdoor
        </span>
      </div>
    </aside>
  );
}
