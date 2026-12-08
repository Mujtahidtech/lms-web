"use client";
import { useEffect } from "react";
import Link from "next/link";
import { useInfiniteQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import {
  Bell, BellOff, CalendarClock, Check, ClipboardCheck, CreditCard, Info, Settings2, TrendingUp, Video,
} from "lucide-react";
import { Badge, Button, Card, CardContent, Skeleton } from "@/src/shared/ui";
import { useShell } from "@/src/widgets/app-shell";
import {
  fetchNotificationsPage,
  markAllNotificationsRead,
  markNotificationRead,
  notificationHref,
  type SmlNotification,
} from "@/src/entities/notification";
import { POLLING_INTERVAL_MS, subscribeUserNotifications, useRealtimeStatus } from "@/src/shared/realtime";
import { useFormatDate } from "@/src/shared/lib/format";

const TYPE_ICONS: Record<string, typeof Bell> = {
  exam_result: ClipboardCheck,
  low_score: TrendingUp,
  live_reminder: Video,
  live_absence: Video,
  enrollment_expiring: CalendarClock,
  subscription_expiring: CreditCard,
  tenant_activated: Check,
  tenant_rejected: BellOff,
  tenant_follow_up: Info,
  tenant_suspended: BellOff,
};

function NotificationRow({ n }: { n: SmlNotification }) {
  const t = useTranslations("notifications");
  const qc = useQueryClient();
  const fmt = useFormatDate();
  const Icon = TYPE_ICONS[n.type] ?? Bell;
  const href = notificationHref(n);
  const unread = !n.read_at;

  const markRead = useMutation({
    mutationFn: () => markNotificationRead(n.id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["notifications", "list"] });
      qc.invalidateQueries({ queryKey: ["notifications", "unread-count"] });
    },
  });

  const inner = (
    <>
      <span
        className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
          n.type === "live_reminder" || n.type === "live_absence"
            ? "bg-accent-live/10 text-accent-live"
            : n.type === "low_score"
              ? "bg-accent-live/10 text-accent-live"
              : "bg-primary/10 text-primary"
        }`}
      >
        <Icon className="h-5 w-5" aria-hidden />
      </span>
      <span className="min-w-0 flex-1">
        <span className="flex flex-wrap items-center gap-2">
          <b className={unread ? "" : "font-semibold"}>{n.title ?? t(`types.${n.type}` as "types.exam_result")}</b>
          {unread && <Badge variant="live">{t("unreadBadge")}</Badge>}
          <span className="ms-auto text-xs text-muted-foreground">{fmt(n.created_at)}</span>
        </span>
        {n.body && <span className="mt-0.5 block text-sm text-muted-foreground">{n.body}</span>}
        <span className="mt-1 block text-xs text-muted-foreground">{t(`types.${n.type}` as "types.exam_result")}</span>
      </span>
    </>
  );

  return (
    <li className={`flex gap-3 px-4 py-3 ${unread ? "bg-primary/5" : ""}`}>
      {href ? (
        <Link href={href} className="flex min-w-0 flex-1 gap-3" onClick={() => unread && markRead.mutate()}>
          {inner}
        </Link>
      ) : (
        <span className="flex min-w-0 flex-1 gap-3">{inner}</span>
      )}
      {unread && (
        <button
          type="button"
          className="h-fit shrink-0 rounded-lg border border-border px-2 py-1 text-xs font-semibold hover:border-primary/50"
          onClick={() => markRead.mutate()}
          disabled={markRead.isPending}
        >
          {t("markRead")}
        </button>
      )}
    </li>
  );
}

/**
 * Notification centre (FR-NTF-01/02): cursor-paginated list with deep links
 * derived from each notification's real type + data payload, mark-read
 * (single + all), and live updates — Echo on the user's private channel
 * when Reverb is configured, REST polling every 15s otherwise (the same
 * honest fallback as phase 6). The header bell count shares the
 * ["notifications","unread-count"] query and refreshes with it.
 */
export function NotificationsPage() {
  const t = useTranslations("notifications");
  const tc = useTranslations("common");
  const qc = useQueryClient();
  const { user } = useShell();
  const realtimeStatus = useRealtimeStatus();
  const realtimeLive = realtimeStatus === "connected";

  const listQ = useInfiniteQuery({
    queryKey: ["notifications", "list"],
    queryFn: ({ pageParam }) => fetchNotificationsPage(pageParam),
    initialPageParam: null as string | null,
    getNextPageParam: (last) => {
      const cursor = last.meta?.next_cursor;
      return typeof cursor === "string" && cursor ? cursor : undefined;
    },
    retry: false,
    refetchInterval: realtimeLive ? false : POLLING_INTERVAL_MS,
  });

  // Live push: a broadcast on my private channel just means "refetch".
  useEffect(() => {
    if (!user?.id) return;
    return subscribeUserNotifications(user.id, () => {
      qc.invalidateQueries({ queryKey: ["notifications", "list"] });
      qc.invalidateQueries({ queryKey: ["notifications", "unread-count"] });
    });
  }, [user?.id, qc]);

  const markAll = useMutation({
    mutationFn: markAllNotificationsRead,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["notifications", "list"] });
      qc.invalidateQueries({ queryKey: ["notifications", "unread-count"] });
    },
  });

  const items = listQ.data?.pages.flatMap((p) => p.data.notifications) ?? [];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start gap-3">
        <div>
          <h1 className="text-2xl font-bold">{t("title")}</h1>
          <p className="mt-1 text-sm text-muted-foreground">{t("subtitle")}</p>
        </div>
        <span className="ms-auto flex gap-2">
          <Button variant="outline" size="sm" disabled={markAll.isPending || items.every((n) => n.read_at)} onClick={() => markAll.mutate()}>
            <Check className="h-4 w-4" aria-hidden /> {t("markAllRead")}
          </Button>
          <Link href="/app/notifications/preferences">
            <Button variant="outline" size="sm">
              <Settings2 className="h-4 w-4" aria-hidden /> {t("preferencesCta")}
            </Button>
          </Link>
        </span>
      </div>

      {!realtimeLive && (
        <p className="flex items-center gap-2 text-xs text-muted-foreground">
          <Info className="h-4 w-4 shrink-0" aria-hidden /> {t("pollingNote")}
        </p>
      )}

      {listQ.isLoading ? (
        <div className="space-y-3">
          <Skeleton className="h-20 w-full" />
          <Skeleton className="h-20 w-full" />
          <Skeleton className="h-20 w-full" />
        </div>
      ) : listQ.isError ? (
        <Card>
          <CardContent className="space-y-3 py-8 text-center">
            <p className="text-muted-foreground">{tc("connectionError")}</p>
            <Button variant="outline" onClick={() => listQ.refetch()}>{tc("tryAgain")}</Button>
          </CardContent>
        </Card>
      ) : items.length === 0 ? (
        <Card>
          <CardContent className="py-10 text-center">
            <BellOff className="mx-auto h-10 w-10 text-muted-foreground" aria-hidden />
            <p className="mt-3 font-semibold">{t("emptyTitle")}</p>
            <p className="mt-1 text-sm text-muted-foreground">{t("emptyHint")}</p>
          </CardContent>
        </Card>
      ) : (
        <>
          <Card>
            <ul className="divide-y divide-border">
              {items.map((n) => (
                <NotificationRow key={n.id} n={n} />
              ))}
            </ul>
          </Card>
          {listQ.hasNextPage && (
            <Button variant="outline" className="w-full" disabled={listQ.isFetchingNextPage} onClick={() => listQ.fetchNextPage()}>
              {listQ.isFetchingNextPage ? t("loadingMore") : t("loadMore")}
            </Button>
          )}
        </>
      )}
    </div>
  );
}
