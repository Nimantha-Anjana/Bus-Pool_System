import { useCallback, useEffect, useId, useRef, useState } from "react";
import {
  AlertTriangle, CheckCircle2, ChevronLeft, ChevronRight, Inbox, Info, Loader2, Search, X,
} from "lucide-react";
import "./ops-ui.css";

/* ---------- layout ---------- */

export function PageHeader({ eyebrow, title, subtitle, actions }) {
  return (
    <div className="op-page-header">
      <div>
        {eyebrow && <span className="eyebrow">{eyebrow}</span>}
        <h2>{title}</h2>
        {subtitle && <p>{subtitle}</p>}
      </div>
      {actions && <div className="op-page-actions">{actions}</div>}
    </div>
  );
}

export function Card({ title, subtitle, actions, children, className = "", flush = false }) {
  return (
    <section className={`content-card op-card ${className}`}>
      {(title || actions) && (
        <div className="op-card-head">
          <div>
            {title && <h5>{title}</h5>}
            {subtitle && <p>{subtitle}</p>}
          </div>
          {actions && <div className="op-card-actions">{actions}</div>}
        </div>
      )}
      <div className={flush ? "op-card-flush" : undefined}>{children}</div>
    </section>
  );
}

export function StatTile({ label, value, icon: Icon, tone = "blue", hint }) {
  return (
    <div className="op-stat">
      {Icon && <span className={`op-stat-icon ${tone}`}><Icon size={20} /></span>}
      <div>
        <strong>{value}</strong>
        <span>{label}</span>
        {hint && <small>{hint}</small>}
      </div>
    </div>
  );
}

export function KeyValue({ items }) {
  return (
    <dl className="op-kv">
      {items.filter(Boolean).map(([k, v]) => (
        <div key={k}>
          <dt>{k}</dt>
          <dd>{v ?? "—"}</dd>
        </div>
      ))}
    </dl>
  );
}

/* ---------- buttons ---------- */

export function Button({ children, icon: Icon, variant = "primary", size = "md", loading = false, disabled, className = "", ...rest }) {
  return (
    <button
      type="button"
      className={`op-btn ${variant} ${size} ${className}`}
      disabled={disabled || loading}
      {...rest}
    >
      {loading ? <Loader2 size={15} className="op-spin" /> : Icon && <Icon size={size === "sm" ? 14 : 16} />}
      {children && <span>{children}</span>}
    </button>
  );
}

export function IconButton({ icon: Icon, label, danger = false, ...rest }) {
  return (
    <button type="button" className={`op-icon-btn ${danger ? "danger" : ""}`} aria-label={label} title={label} {...rest}>
      <Icon size={16} />
    </button>
  );
}

/* ---------- feedback ---------- */

export function Alert({ type = "error", children, onRetry }) {
  const Icon = type === "success" ? CheckCircle2 : type === "info" ? Info : AlertTriangle;
  return (
    <div className={`op-alert ${type}`} role={type === "error" ? "alert" : "status"}>
      <Icon size={17} />
      <div>{children}</div>
      {onRetry && <button type="button" className="op-link" onClick={onRetry}>Retry</button>}
    </div>
  );
}

export function EmptyState({ title, text, action, icon: Icon = Inbox }) {
  return (
    <div className="op-empty">
      <Icon size={30} />
      <strong>{title}</strong>
      {text && <p>{text}</p>}
      {action}
    </div>
  );
}

export function Spinner({ label = "Loading…" }) {
  return (
    <div className="op-loading" role="status">
      <Loader2 size={20} className="op-spin" />
      <span>{label}</span>
    </div>
  );
}

// const [notify, toastNode] = useToast();  notify("Saved.")  /  notify("Failed", "error")   ...and render {toastNode}
export function useToast() {
  const [toast, setToast] = useState(null);
  const timer = useRef(null);

  const notify = useCallback((message, type = "success") => {
    clearTimeout(timer.current);
    setToast({ message, type, id: Date.now() });
    timer.current = setTimeout(() => setToast(null), 4000);
  }, []);

  useEffect(() => () => clearTimeout(timer.current), []);

  const node = toast ? (
    <div className={`op-toast ${toast.type}`} role="status" key={toast.id}>
      {toast.type === "success" ? <CheckCircle2 size={17} /> : <AlertTriangle size={17} />}
      <span>{toast.message}</span>
      <button type="button" aria-label="Dismiss" onClick={() => setToast(null)}><X size={14} /></button>
    </div>
  ) : null;

  return [notify, node];
}

/* ---------- badges ---------- */

const TONES = {
  // assignment_status
  pending: ["amber", "Pending"], confirmed: ["green", "Confirmed"], rejected: ["red", "Rejected"],
  cancelled: ["gray", "Cancelled"], completed: ["blue", "Completed"],
  // accept / reject
  accepted: ["green", "Accepted"],
  // tours
  planned: ["blue", "Planned"], scheduled: ["blue", "Scheduled"], ongoing: ["purple", "Ongoing"],
  // availability
  available: ["green", "Available"], busy: ["amber", "Busy"], maintenance: ["red", "Maintenance"],
  inactive: ["gray", "Inactive"], suspended: ["red", "Suspended"], assigned: ["purple", "Assigned"],
  active: ["green", "Active"], expired: ["red", "License expired"],
  // gps
  online: ["green", "Online"], offline: ["gray", "Offline"], nodata: ["amber", "No GPS yet"],
  // e-mail
  sent: ["green", "Sent"], failed: ["red", "Failed"],
};

export function StatusBadge({ status, label, tone }) {
  const [t, text] = TONES[status] || ["gray", status || "—"];
  return <span className={`op-badge ${tone || t}`}>{label || text}</span>;
}

export function Dot({ tone = "gray" }) {
  return <span className={`op-dot ${tone}`} aria-hidden="true" />;
}

/* ---------- filters ---------- */

export function FilterBar({ search, onSearch, placeholder = "Search…", children }) {
  return (
    <div className="op-filterbar">
      {onSearch && (
        <label className="op-search">
          <Search size={16} />
          <input
            type="search"
            value={search}
            onChange={(e) => onSearch(e.target.value)}
            placeholder={placeholder}
            aria-label={placeholder}
          />
        </label>
      )}
      <div className="op-filters">{children}</div>
    </div>
  );
}

export function FilterSelect({ label, value, onChange, options, className = "" }) {
  return (
    <select className={`op-input ${className}`} aria-label={label} title={label} value={value} onChange={(e) => onChange(e.target.value)}>
      {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
    </select>
  );
}

export function DateField({ label, value, onChange, type = "date" }) {
  return (
    <label className="op-date">
      <span>{label}</span>
      <input className="op-input" type={type} value={value} onChange={(e) => onChange(e.target.value)} />
    </label>
  );
}

export function FormField({ label, hint, error, required, children }) {
  const id = useId();
  return (
    <div className="op-field">
      <label htmlFor={id}>{label}{required && <b aria-hidden="true"> *</b>}</label>
      {typeof children === "function" ? children(id) : children}
      {hint && !error && <small>{hint}</small>}
      {error && <small className="err">{error}</small>}
    </div>
  );
}

/* ---------- table + pagination ---------- */

// columns: [{ key, header, render?(row), className? }]   actions: (row) => node
export function DataTable({ columns, rows, loading, empty, actions, onRowClick, rowKey = "id" }) {
  if (loading) return <Spinner />;
  if (!rows.length) return empty || <EmptyState title="Nothing to show" />;

  return (
    <div className="op-table-wrap">
      <table className="op-table">
        <thead>
          <tr>
            {columns.map((c) => <th key={c.key} className={c.className}>{c.header}</th>)}
            {actions && <th className="op-actions-col">Actions</th>}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row[rowKey]} className={onRowClick ? "clickable" : undefined} onClick={onRowClick ? () => onRowClick(row) : undefined}>
              {columns.map((c) => (
                <td key={c.key} data-label={c.header} className={c.className}>{c.render ? c.render(row) : row[c.key] ?? "—"}</td>
              ))}
              {actions && (
                <td className="op-actions-col" data-label="Actions" onClick={(e) => e.stopPropagation()}>
                  <div className="op-row-actions">{actions(row)}</div>
                </td>
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function Pagination({ pagination, onPageChange }) {
  if (!pagination || pagination.totalPages <= 1) {
    return pagination && pagination.total > 0 ? <div className="op-pagination"><span>{pagination.total} result{pagination.total === 1 ? "" : "s"}</span></div> : null;
  }
  const { page, limit, total, totalPages } = pagination;
  const from = (page - 1) * limit + 1;
  const to = Math.min(page * limit, total);

  return (
    <div className="op-pagination">
      <span>Showing {from}–{to} of {total}</span>
      <div>
        <button type="button" aria-label="Previous page" disabled={page <= 1} onClick={() => onPageChange(page - 1)}><ChevronLeft size={16} /></button>
        <strong>Page {page} / {totalPages}</strong>
        <button type="button" aria-label="Next page" disabled={page >= totalPages} onClick={() => onPageChange(page + 1)}><ChevronRight size={16} /></button>
      </div>
    </div>
  );
}

/* ---------- dialogs ---------- */

export function Modal({ open, title, onClose, children, footer, wide = false }) {
  const ref = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => { if (e.key === "Escape") onClose?.(); };
    document.addEventListener("keydown", onKey);
    const previous = document.activeElement;
    ref.current?.focus();
    return () => { document.removeEventListener("keydown", onKey); previous?.focus?.(); };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div className="op-modal-backdrop" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose?.(); }}>
      <div className={`op-modal ${wide ? "wide" : ""}`} role="dialog" aria-modal="true" aria-label={title} tabIndex={-1} ref={ref}>
        <div className="op-modal-head">
          <h5>{title}</h5>
          <button type="button" aria-label="Close" onClick={onClose}><X size={18} /></button>
        </div>
        <div className="op-modal-body">{children}</div>
        {footer && <div className="op-modal-foot">{footer}</div>}
      </div>
    </div>
  );
}

export function ConfirmDialog({ open, title, message, confirmLabel = "Confirm", danger = true, loading, error, onConfirm, onCancel, children }) {
  return (
    <Modal
      open={open}
      title={title}
      onClose={loading ? undefined : onCancel}
      footer={(
        <>
          <Button variant="ghost" onClick={onCancel} disabled={loading}>Cancel</Button>
          <Button variant={danger ? "danger" : "primary"} onClick={onConfirm} loading={loading}>{confirmLabel}</Button>
        </>
      )}
    >
      <p className="op-confirm-text">{message}</p>
      {children}
      {error && <Alert>{error}</Alert>}
    </Modal>
  );
}
