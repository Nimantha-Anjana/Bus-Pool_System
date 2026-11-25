import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  Bell, BellRing, CalendarCheck, CheckCheck, CheckCircle2, Eye, Flag, Mail, MapPinOff, Play, RefreshCw, Trash2, UserRound, XCircle, Ban,
} from "lucide-react";
import {
  Alert, Button, Card, ConfirmDialog, EmptyState, IconButton, KeyValue, Modal, PageHeader, Pagination, Spinner, StatTile, StatusBadge, useToast,
} from "../../../components/ops-ui/ui";
import { useAsync, useNow } from "../../../components/ops-ui/hooks";
import { formatDateTime, humanize, timeAgo } from "../../../components/ops-ui/format";
import {
  announceNotificationsChanged, deleteNotification, listNotifications, markAllNotificationsRead, markNotificationRead, onNotificationsChanged,
} from "../../../services/ops/notificationsService";
import { getErrorMessage } from "../../../services/ops/http";

const LIMIT = 10;

// notification_type -> icon + colour (unknown types fall back to a bell)
const META = [
  [/rejected/, XCircle, "red"], [/cancel/, Ban, "gray"], [/accepted|confirmed/, CheckCircle2, "green"],
  [/started/, Play, "purple"], [/completed/, Flag, "blue"], [/gps/, MapPinOff, "amber"], [/email/, Mail, "red"],
  [/license|licence|expir/, CalendarCheck, "amber"], [/reminder|pending/, BellRing, "amber"], [/driver/, UserRound, "blue"],
];
export const notificationMeta = (type = "") => {
  const hit = META.find(([re]) => re.test(type));
  return hit ? { Icon: hit[1], tone: hit[2] } : { Icon: Bell, tone: "blue" };
};

const relatedLink = (n) => {
  if (!n.relatedType || !n.relatedId) return null;
  const base = { assignment: "/admin/assignments", tour: "/admin/tours", driver: "/admin/drivers" }[n.relatedType];
  return base ? { to: `${base}/${n.relatedId}`, label: `Open ${n.relatedType} #${n.relatedId}` } : null;
};

export default function NotificationList() {
  const [notify, toastNode] = useToast();
  const [tab, setTab] = useState("all");
  const [page, setPage] = useState(1);
  const [open, setOpen] = useState(null);
  const [toDelete, setToDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState("");
  const [markingAll, setMarkingAll] = useState(false);
  const now = useNow(30000);

  const list = useAsync(() => listNotifications({ page, limit: LIMIT, unread: tab === "unread" }), [page, tab]);
  const unreadTotal = useAsync(() => listNotifications({ page: 1, limit: 1, unread: true }).then((r) => r.pagination.total), []);
  const allTotal = useAsync(() => listNotifications({ page: 1, limit: 1 }).then((r) => r.pagination.total), []);

  const refreshAll = () => { list.reload({ silent: true }); unreadTotal.reload({ silent: true }); allTotal.reload({ silent: true }); announceNotificationsChanged(); };
  useEffect(() => onNotificationsChanged(() => { list.reload({ silent: true }); unreadTotal.reload({ silent: true }); allTotal.reload({ silent: true }); }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    []);

  const items = list.data?.items || [];
  const unread = unreadTotal.data ?? 0;

  const markRead = async (n, { quiet = false } = {}) => {
    try {
      await markNotificationRead(n.id);
      if (!quiet) notify("Marked as read.");
      refreshAll();
    } catch (e) {
      notify(getErrorMessage(e), "error");
    }
  };

  const openDetails = (n) => {
    setOpen(n);
    if (!n.isRead) { markRead(n, { quiet: true }); setOpen({ ...n, isRead: true, readAt: new Date().toISOString() }); }
  };

  const markAll = async () => {
    setMarkingAll(true);
    try {
      const r = await markAllNotificationsRead();
      notify(r.updated ? `${r.updated} notification(s) marked as read.` : "Everything was already read.");
      refreshAll();
    } catch (e) {
      notify(getErrorMessage(e), "error");
    } finally {
      setMarkingAll(false);
    }
  };

  const confirmDelete = async () => {
    setDeleting(true);
    setDeleteError("");
    try {
      await deleteNotification(toDelete.id);
      notify("Notification deleted.");
      if (open?.id === toDelete.id) setOpen(null);
      setToDelete(null);
      if (items.length === 1 && page > 1) setPage(page - 1); else refreshAll();
    } catch (e) {
      setDeleteError(getErrorMessage(e));
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div>
      <PageHeader
        eyebrow="NOTIFICATIONS"
        title="Notifications"
        subtitle="Updates about assignments, responses from drivers and bus owners, tours, GPS and e-mail problems."
        actions={(
          <>
            <Button variant="ghost" icon={RefreshCw} onClick={refreshAll}>Refresh</Button>
            <Button icon={CheckCheck} loading={markingAll} disabled={!unread} onClick={markAll}>Mark all as read</Button>
          </>
        )}
      />

      <div className="op-stats">
        <StatTile label="Unread" value={unreadTotal.data ?? "–"} icon={BellRing} tone={unread ? "amber" : "gray"} />
        <StatTile label="Total" value={allTotal.data ?? "–"} icon={Bell} tone="blue" />
      </div>

      <Card>
        <div className="op-tabs" role="tablist">
          {[["all", "All"], ["unread", `Unread${unread ? ` (${unread})` : ""}`]].map(([key, label]) => (
            <button key={key} type="button" role="tab" aria-selected={tab === key} className={tab === key ? "active" : ""} onClick={() => { setTab(key); setPage(1); }}>{label}</button>
          ))}
        </div>

        {list.error && <Alert onRetry={list.reload}>{list.error}</Alert>}
        {list.loading && !list.data ? <Spinner /> : items.length === 0 && !list.error ? (
          <EmptyState
            icon={Bell}
            title={tab === "unread" ? "You're all caught up" : "No notifications yet"}
            text={tab === "unread" ? "There are no unread notifications." : "New assignment activity will show up here."}
          />
        ) : (
          <ul className="op-notif-list">
            {items.map((n) => {
              const { Icon, tone } = notificationMeta(n.notificationType);
              return (
                <li key={n.id} className={n.isRead ? "" : "unread"}>
                  <span className={`op-timeline-icon ${tone}`}><Icon size={16} /></span>
                  <button type="button" className="op-notif-body" onClick={() => openDetails(n)}>
                    <strong>{!n.isRead && <span className="op-unread-dot" aria-label="Unread" />}{n.title}</strong>
                    <span className="op-clamp-2">{n.message}</span>
                    <small>{timeAgo(n.createdAt, now)} · {humanize(n.notificationType)}</small>
                  </button>
                  <div className="op-row-actions">
                    {!n.isRead && <IconButton icon={CheckCheck} label="Mark as read" onClick={() => markRead(n)} />}
                    <IconButton icon={Eye} label="View details" onClick={() => openDetails(n)} />
                    <IconButton icon={Trash2} label="Delete notification" danger onClick={() => { setDeleteError(""); setToDelete(n); }} />
                  </div>
                </li>
              );
            })}
          </ul>
        )}
        <Pagination pagination={list.data?.pagination} onPageChange={setPage} />
      </Card>

      <Modal
        open={Boolean(open)} title="Notification details" onClose={() => setOpen(null)}
        footer={open && (
          <>
            <Button variant="danger-outline" icon={Trash2} onClick={() => { setDeleteError(""); setToDelete(open); }}>Delete</Button>
            {relatedLink(open) && <Link className="op-btn primary md" to={relatedLink(open).to} onClick={() => setOpen(null)}><span>{relatedLink(open).label}</span></Link>}
          </>
        )}
      >
        {open && (
          <>
            <h6 className="op-notif-title">{open.title}</h6>
            <p className="op-notif-message">{open.message}</p>
            <KeyValue items={[
              ["Type", humanize(open.notificationType)],
              ["Received", formatDateTime(open.createdAt)],
              ["Status", <StatusBadge key="r" tone={open.isRead ? "gray" : "amber"} label={open.isRead ? "Read" : "Unread"} />],
              ["Read at", open.readAt ? formatDateTime(open.readAt) : "—"],
              open.relatedType ? ["Related to", `${humanize(open.relatedType)} #${open.relatedId}`] : null,
            ]} />
          </>
        )}
      </Modal>

      <ConfirmDialog
        open={Boolean(toDelete)} title="Delete notification?" message="This notification will be removed permanently." confirmLabel="Delete"
        loading={deleting} error={deleteError} onConfirm={confirmDelete} onCancel={() => setToDelete(null)}
      />
      {toastNode}
    </div>
  );
}
