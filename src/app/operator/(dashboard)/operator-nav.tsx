"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { OPERATOR_NAV_ITEMS } from "./operator-nav-items";

export function OperatorNav({
  role,
  counts,
}: {
  role: "owner" | "pilot";
  counts?: { fleet?: number; pilots?: number };
}) {
  const pathname = usePathname();
  const visible = OPERATOR_NAV_ITEMS.filter((item) => !item.ownerOnly || role === "owner");
  const badgeFor: Record<string, number | undefined> = {
    "/operator/fleet": counts?.fleet,
    "/operator/pilots": counts?.pilots,
  };

  return (
    <nav className="flex flex-col gap-0.5">
      {visible.map(({ label, href, icon: Icon }) => {
        const active = pathname === href;
        const badge = badgeFor[href];
        return (
          <Link
            key={href}
            href={href}
            className={`ui flex shrink-0 items-center gap-2.5 rounded-xl px-3 py-2.5 text-[13.5px] font-semibold transition-colors ${
              active
                ? "bg-white text-brand"
                : "text-white/80 hover:bg-white/10 hover:text-white"
            }`}
          >
            <Icon size={17} strokeWidth={2.2} />
            {label}
            {!!badge && (
              <span className="ui ml-auto flex h-5 min-w-5 items-center justify-center rounded-full bg-red-600 px-1.5 text-[11px] font-bold leading-none text-white">
                {badge > 99 ? "99+" : badge}
              </span>
            )}
          </Link>
        );
      })}
    </nav>
  );
}
