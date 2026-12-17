"use client";

import { useCallback, useEffect, useState } from "react";
import { ShieldAlert, AlertTriangle, Activity, Loader2, Users } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import {
  getSecurityOverview,
  getSecurityEvents,
  getSuspiciousUsers,
  ApiError,
  type SecurityOverview,
  type SecurityEvent,
  type SuspiciousUserFlag,
} from "@/lib/api";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { KpiCard, EmptyState } from "../dashboard-ui";

function formatDateTime(iso: string) {
  return new Date(iso).toLocaleString("en-LK", {
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
  });
}

function severityBadge(severity: string) {
  const variant =
    severity === "critical" || severity === "high"
      ? "destructive"
      : severity === "medium"
        ? "secondary"
        : "outline";
  return (
    <Badge variant={variant} className="capitalize">
      {severity}
    </Badge>
  );
}

const SEVERITIES = ["all", "low", "medium", "high", "critical"] as const;

export default function AdminSecurityPage() {
  const [overview, setOverview] = useState<SecurityOverview | null>(null);
  const [events, setEvents] = useState<SecurityEvent[] | null>(null);
  const [suspicious, setSuspicious] = useState<SuspiciousUserFlag[] | null>(null);
  const [severityFilter, setSeverityFilter] = useState<(typeof SEVERITIES)[number]>("all");
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setError(null);
    try {
      const supabase = createClient();
      const {
        data: { session },
      } = await supabase.auth.getSession();
      if (!session) throw new ApiError(401, "Please sign in.");
      const token = session.access_token;
      const [ov, ev, su] = await Promise.all([
        getSecurityOverview(token),
        getSecurityEvents(token, { limit: 100 }),
        getSuspiciousUsers(token),
      ]);
      setOverview(ov);
      setEvents(ev);
      setSuspicious(su);
    } catch (e) {
      setError(
        e instanceof ApiError
          ? e.status === 403
            ? "Your account does not have admin access."
            : e.message
          : "Could not reach BusConnect-api. Is it running?",
      );
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const filteredEvents =
    severityFilter === "all" ? events : events?.filter((e) => e.severity === severityFilter);

  if (error) {
    return (
      <p className="rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-700 dark:border-red-900/50 dark:bg-red-950/40 dark:text-red-300">
        {error}
      </p>
    );
  }

  if (!overview || !events || !suspicious) {
    return (
      <div className="flex items-center gap-2 text-muted-foreground">
        <Loader2 size={16} className="animate-spin" /> Loading security data…
      </div>
    );
  }

  return (
    <div>
      <h1 className="font-heading text-3xl font-bold tracking-tight">Security Center</h1>
      <p className="ui mt-1 text-sm text-muted-foreground">
        Platform-wide security events, bot/abuse signals, and flagged accounts.
      </p>

      <div className="mt-5 grid grid-cols-2 gap-3 sm:max-w-md">
        <KpiCard
          icon={<Activity size={16} />}
          tone="blue"
          label="Events (24h)"
          value={String(overview.total24h)}
        />
        <KpiCard
          icon={<AlertTriangle size={16} />}
          tone={overview.highSeverity24h > 0 ? "amber" : "slate"}
          label="High/critical (24h)"
          value={String(overview.highSeverity24h)}
        />
      </div>

      {/* Suspicious users */}
      <div className="mt-8">
        <h2 className="font-heading text-lg font-semibold">Flagged accounts</h2>
        <p className="ui mt-0.5 text-sm text-muted-foreground">
          Surfaced by the automated scan (signup clustering, repeated failed checkouts) — review and
          act manually (suspend/ban) from the Users page.
        </p>
        <div className="mt-3">
          {suspicious.length === 0 ? (
            <EmptyState
              icon={<Users size={32} className="mx-auto text-slate-400 dark:text-zinc-600" />}
              title="Nothing flagged"
              subtitle="No accounts have triggered the suspicious-activity scan in the last 7 days."
            />
          ) : (
            <Card>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>User</TableHead>
                    <TableHead>Signal</TableHead>
                    <TableHead>Severity</TableHead>
                    <TableHead>Detail</TableHead>
                    <TableHead className="text-right">When</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {suspicious.map((s, i) => (
                    <TableRow key={`${s.user_id}-${i}`} className="hover:bg-muted/50">
                      <TableCell>
                        <a
                          href={`/admin/users/${s.user_id}`}
                          className="font-heading font-semibold text-brand hover:underline dark:text-blue-400"
                        >
                          {s.user_id.slice(0, 8)}…
                        </a>
                      </TableCell>
                      <TableCell className="ui text-sm">{s.event_type.replace(/^SUSPICIOUS_/, "").replace(/_/g, " ")}</TableCell>
                      <TableCell>{severityBadge(s.severity)}</TableCell>
                      <TableCell className="ui text-xs text-muted-foreground">
                        {JSON.stringify(s.metadata)}
                      </TableCell>
                      <TableCell className="ui text-right text-sm text-muted-foreground">
                        {formatDateTime(s.created_at)}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </Card>
          )}
        </div>
      </div>

      {/* Event log */}
      <div className="mt-8">
        <div className="flex items-center justify-between gap-3">
          <h2 className="font-heading text-lg font-semibold">Event log</h2>
          <div className="flex gap-1.5">
            {SEVERITIES.map((s) => (
              <button
                key={s}
                onClick={() => setSeverityFilter(s)}
                className={`ui rounded-lg border px-2.5 py-1 text-xs font-medium capitalize transition-colors ${
                  severityFilter === s
                    ? "border-brand bg-brand/10 text-brand dark:border-blue-400 dark:text-blue-400"
                    : "border-border text-muted-foreground hover:bg-muted"
                }`}
              >
                {s}
              </button>
            ))}
          </div>
        </div>

        <p className="ui mt-3 text-xs text-muted-foreground">
          {filteredEvents?.length ?? 0} of {events.length} events (most recent 100)
        </p>

        <div className="mt-3">
          {!filteredEvents || filteredEvents.length === 0 ? (
            <EmptyState
              icon={<ShieldAlert size={32} className="mx-auto text-slate-400 dark:text-zinc-600" />}
              title="No events"
              subtitle="No security events match this filter."
            />
          ) : (
            <Card>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Type</TableHead>
                    <TableHead>Severity</TableHead>
                    <TableHead>Endpoint</TableHead>
                    <TableHead>IP</TableHead>
                    <TableHead className="text-right">When</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredEvents.map((e) => (
                    <TableRow key={e.id} className="hover:bg-muted/50">
                      <TableCell className="ui text-sm font-medium">{e.event_type}</TableCell>
                      <TableCell>{severityBadge(e.severity)}</TableCell>
                      <TableCell className="ui text-xs text-muted-foreground">{e.endpoint ?? "—"}</TableCell>
                      <TableCell className="ui text-xs text-muted-foreground">{e.ip ?? "—"}</TableCell>
                      <TableCell className="ui text-right text-sm text-muted-foreground">
                        {formatDateTime(e.created_at)}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}
