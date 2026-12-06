import { Card } from "@/components/ui/card";

/** Clean, spacious metric card used across the admin dashboard — plain
 *  label, a large bold number, a small muted icon, optional meta line.
 *  Mirrors the operator dashboard's KpiCard so both workspaces read as one
 *  system. */
export function KpiCard({
  icon,
  tone,
  label,
  value,
  meta,
}: {
  icon: React.ReactNode;
  tone: "blue" | "emerald" | "amber" | "purple" | "slate";
  label: string;
  value: string;
  meta?: string;
}) {
  const TONE: Record<string, string> = {
    blue: "text-blue-600 dark:text-blue-300",
    emerald: "text-emerald-600 dark:text-emerald-300",
    amber: "text-amber-600 dark:text-amber-300",
    purple: "text-purple-600 dark:text-purple-300",
    slate: "text-muted-foreground",
  };
  return (
    <Card className="transition-shadow hover:shadow-lg">
      <div className="p-6">
        <div className="flex items-center justify-between">
          <span className="ui text-sm font-medium text-muted-foreground">{label}</span>
          <span className={TONE[tone]}>{icon}</span>
        </div>
        <p className="font-heading mt-2 text-3xl font-bold tracking-tight tabular-nums">{value}</p>
        {meta && <p className="ui mt-1 text-xs text-muted-foreground">{meta}</p>}
      </div>
    </Card>
  );
}

/** Bare centered icon + heading + subtext for an empty list/section. */
export function EmptyState({
  icon,
  title,
  subtitle,
}: {
  icon?: React.ReactNode;
  title: string;
  subtitle: string;
}) {
  return (
    <div className="card p-10 text-center">
      {icon}
      <p className={icon ? "mt-4 font-heading font-semibold" : "font-heading font-semibold"}>{title}</p>
      <p className="ui mt-1 text-sm text-muted-foreground">{subtitle}</p>
    </div>
  );
}
