import { useId } from "react";
import { ArrowLeft } from "lucide-react";
import { Button, PageHeader as BasePageHeader } from "../ops-ui/ui";

// The Driver / Tour pages use the same building blocks as the ops pages (Button, Alert, DataTable, FilterBar, FilterSelect,
// Pagination, Modal, ConfirmDialog, EmptyState, IconButton, StatusBadge, useToast ...). Two of them take extra props here.
export * from "../ops-ui/ui";

// <PageHeader eyebrow title subtitle actions onBack backLabel />
export function PageHeader({ onBack, backLabel = "Back", actions, ...rest }) {
  return (
    <BasePageHeader
      {...rest}
      actions={(onBack || actions) ? (
        <>
          {onBack && <Button variant="ghost" icon={ArrowLeft} onClick={onBack}>{backLabel}</Button>}
          {actions}
        </>
      ) : undefined}
    />
  );
}

// A labelled form control: <FormField label type value onChange error hint required as="select|textarea" className="full">
export function FormField({ label, hint, error, required, as: Tag = "input", className = "", children, ...rest }) {
  const id = useId();
  return (
    <div className={`op-field ${className}`}>
      <label htmlFor={id}>{label}{required && <b aria-hidden="true"> *</b>}</label>
      <Tag id={id} className={`op-input ${error ? "invalid" : ""}`} aria-invalid={error ? "true" : undefined} aria-required={required || undefined} {...rest}>
        {children}
      </Tag>
      {hint && !error && <small>{hint}</small>}
      {error && <small className="err">{error}</small>}
    </div>
  );
}
