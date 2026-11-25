import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { ArrowLeft, ArrowRight, BusFront, CalendarClock, CheckCircle2, Repeat, Route as RouteIcon, Send, UserRound } from "lucide-react";
import { Alert, Button, Card, EmptyState, FilterBar, PageHeader, Spinner, StatusBadge } from "../../../components/ops-ui/ui";
import { useAsync, useDebounced } from "../../../components/ops-ui/hooks";
import {
  busLabel, driverName, formatDate, formatRange, fromInputDateTime, toInputDateTime,
} from "../../../components/ops-ui/format";
import {
  createAssignment, getAssignment, getAvailability, listBusOptions, listDriverOptions, listTourOptions, reassignAssignment,
} from "../../../services/ops/assignmentsService";
import { getErrorMessage } from "../../../services/ops/http";

// One form for two jobs:  /admin/assignments/new  (create)   and   /admin/assignments/:id/reassign  (change bus / driver / period)

const PICKABLE_TOUR = (t) => !["completed", "cancelled"].includes(t.status);

export default function AssignmentForm() {
  const { id } = useParams();
  const reassign = Boolean(id);
  const [params] = useSearchParams();
  const navigate = useNavigate();

  const existing = useAsync(() => (reassign ? getAssignment(id) : Promise.resolve(null)), [id]);
  const tours = useAsync(() => (reassign ? Promise.resolve([]) : listTourOptions()), [reassign]);
  const allBuses = useAsync(() => listBusOptions().catch(() => null), []);
  const allDrivers = useAsync(() => listDriverOptions().catch(() => null), []);

  const [tourId, setTourId] = useState(params.get("tourId") || "");
  const [busId, setBusId] = useState("");
  const [driverId, setDriverId] = useState("");
  const [custom, setCustom] = useState(false);
  const [start, setStart] = useState("");
  const [end, setEnd] = useState("");
  const [tourSearch, setTourSearch] = useState("");
  const [busSearch, setBusSearch] = useState("");
  const [driverSearch, setDriverSearch] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState("");

  const original = existing.data;

  // Reassign: start from what the assignment has now
  useEffect(() => {
    if (!original) return;
    setTourId(String(original.tourId));
    setBusId(String(original.busId));
    setDriverId(String(original.driverId));
    setStart(toInputDateTime(original.assignedStartAt));
    setEnd(toInputDateTime(original.assignedEndAt));
    setCustom(true);
  }, [original]);

  const tour = reassign ? original?.tour : (tours.data || []).find((t) => String(t.id) === String(tourId));

  // Create: when a tour is picked and the period is not customised, the form shows the tour's own dates
  useEffect(() => {
    if (reassign || custom || !tour) return;
    setStart(toInputDateTime(tour.startAt));
    setEnd(toInputDateTime(tour.endAt));
  }, [reassign, custom, tour]);

  const dStart = useDebounced(start, 500);
  const dEnd = useDebounced(end, 500);
  const periodInvalid = Boolean(custom && start && end && new Date(end) <= new Date(start));

  const sendPeriod = custom && !(reassign && original && dStart === toInputDateTime(original.assignedStartAt) && dEnd === toInputDateTime(original.assignedEndAt));

  const availability = useAsync(() => {
    if (!tourId || periodInvalid) return Promise.resolve(null);
    return getAvailability({
      tourId,
      from: sendPeriod ? fromInputDateTime(dStart) : undefined,
      to: sendPeriod ? fromInputDateTime(dEnd) : undefined,
      excludeAssignmentId: reassign ? id : undefined,
    });
  }, [tourId, sendPeriod, dStart, dEnd, periodInvalid, id]);

  const avail = availability.data;
  const periodEnd = avail?.period?.end ? new Date(avail.period.end) : null;

  /* ---------- bus / driver rows with availability ---------- */
  const busRows = useMemo(() => {
    if (!avail) return [];
    const free = new Set(avail.availableBuses.map((b) => Number(b.id)));
    const source = allBuses.data || avail.availableBuses;
    return source
      .map((b) => ({
        ...b,
        availability: free.has(Number(b.id)) ? "available" : ["maintenance", "inactive"].includes(b.status) ? b.status : "busy",
        ownerName: b.owner?.ownerName,
      }))
      .sort((a, b) => (a.availability === "available" ? 0 : 1) - (b.availability === "available" ? 0 : 1) || a.registrationNumber.localeCompare(b.registrationNumber));
  }, [avail, allBuses.data]);

  const driverRows = useMemo(() => {
    if (!avail) return [];
    const free = new Set(avail.availableDrivers.map((d) => Number(d.id)));
    const source = allDrivers.data || avail.availableDrivers;
    return source
      .map((d) => {
        let state = "busy";
        if (free.has(Number(d.id))) state = "available";
        else if (d.status && d.status !== "active") state = d.status;
        else if (periodEnd && d.licenseExpiryDate && new Date(d.licenseExpiryDate) < periodEnd) state = "expired";
        return { ...d, availability: state };
      })
      .sort((a, b) => (a.availability === "available" ? 0 : 1) - (b.availability === "available" ? 0 : 1) || driverName(a).localeCompare(driverName(b)));
  }, [avail, allDrivers.data, periodEnd]);

  const matches = (text, q) => !q || text.toLowerCase().includes(q.toLowerCase());
  const shownBuses = busRows.filter((b) => matches(`${busLabel(b)} ${b.busType} ${b.ownerName || ""}`, busSearch));
  const shownDrivers = driverRows.filter((d) => matches(`${driverName(d)} ${d.licenseNumber}`, driverSearch));
  const shownTours = (tours.data || []).filter(PICKABLE_TOUR).filter((t) => matches(`${t.tourName} ${t.tourCode} ${t.startLocation} ${t.destination}`, tourSearch));

  const selectedBus = busRows.find((b) => String(b.id) === String(busId)) || (reassign && original && String(original.busId) === String(busId) ? { ...original.bus, availability: "available" } : null);
  const selectedDriver = driverRows.find((d) => String(d.id) === String(driverId)) || (reassign && original && String(original.driverId) === String(driverId) ? { ...original.driver, availability: "available" } : null);

  const busOk = selectedBus?.availability === "available";
  const driverOk = selectedDriver?.availability === "available";
  const tooSmall = selectedBus && tour && selectedBus.seatingCapacity < tour.passengerCount;

  // Nothing to save when re-assigning with identical values
  const changes = {};
  if (reassign && original) {
    if (String(busId) !== String(original.busId)) changes.busId = Number(busId);
    if (String(driverId) !== String(original.driverId)) changes.driverId = Number(driverId);
    if (start && start !== toInputDateTime(original.assignedStartAt)) changes.assignedStartAt = fromInputDateTime(start);
    if (end && end !== toInputDateTime(original.assignedEndAt)) changes.assignedEndAt = fromInputDateTime(end);
  }
  const unchanged = reassign && Object.keys(changes).length === 0;

  const canSubmit = Boolean(tourId && busId && driverId && busOk && driverOk && !periodInvalid && !unchanged && !availability.loading);

  const submit = async () => {
    setSubmitting(true);
    setSubmitError("");
    try {
      const result = reassign
        ? await reassignAssignment(id, changes)
        : await createAssignment({
            tourId: Number(tourId), busId: Number(busId), driverId: Number(driverId),
            ...(custom ? { assignedStartAt: fromInputDateTime(start), assignedEndAt: fromInputDateTime(end) } : {}),
          });
      navigate(`/admin/assignments/${result.assignment.id}`, {
        state: {
          flash: {
            message: reassign
              ? "Assignment updated. The bus owner and the driver have been e-mailed and must respond again."
              : "Assignment created. Requests were sent to the bus owner and the driver.",
            warnings: result.warnings,
            emails: result.emails,
          },
        },
      });
    } catch (e) {
      setSubmitError(getErrorMessage(e)); // 409: overlap, bus in maintenance, licence expired ...
      availability.reload({ silent: true });
    } finally {
      setSubmitting(false);
    }
  };

  /* ---------- guards ---------- */
  if (reassign && existing.loading) return <Spinner label="Loading assignment…" />;
  if (reassign && existing.error) return <Alert onRetry={existing.reload}>{existing.error}</Alert>;

  const blocked = reassign && original && ["cancelled", "completed"].includes(original.assignmentStatus);

  return (
    <div>
      <PageHeader
        eyebrow="ASSIGNMENTS"
        title={reassign ? `Re-assign A-${id}` : "New Assignment"}
        subtitle={reassign
          ? "Change the bus, the driver or the period. The bus owner and the driver must accept again."
          : "Pick a tour, then a bus and a driver that are free for the whole period."}
        actions={<Button variant="ghost" icon={ArrowLeft} onClick={() => navigate(reassign ? `/admin/assignments/${id}` : "/admin/assignments")}>Back</Button>}
      />

      {blocked ? (
        <Alert>A {original.assignmentStatus} assignment cannot be changed. <Link to="/admin/assignments/new">Create a new assignment</Link> instead.</Alert>
      ) : (
        <div className="op-form-grid">
          <div className="op-form-main">
            {/* 1. tour */}
            <Card
              title={<span className="op-step"><b>1</b> Tour</span>}
              subtitle={reassign ? "The tour of an assignment cannot be changed. Cancel it and create a new one for another tour." : "Which tour needs a bus and a driver?"}
            >
              {reassign ? (
                tour && <TourSummary tour={tour} />
              ) : (
                <>
                  {tours.error && <Alert onRetry={tours.reload}>{tours.error}</Alert>}
                  <FilterBar search={tourSearch} onSearch={setTourSearch} placeholder="Search tours by name, code or place" />
                  {tours.loading ? <Spinner /> : shownTours.length === 0 ? (
                    <EmptyState title="No open tours" text="Only planned or ongoing tours can get an assignment. Create a tour first." />
                  ) : (
                    <ul className="op-pick-list" role="radiogroup" aria-label="Select tour">
                      {shownTours.map((t) => (
                        <li key={t.id}>
                          <button
                            type="button" role="radio" aria-checked={String(t.id) === String(tourId)}
                            className={String(t.id) === String(tourId) ? "selected" : ""}
                            onClick={() => { setTourId(String(t.id)); setBusId(""); setDriverId(""); setCustom(false); setSubmitError(""); }}
                          >
                            <span className="op-pick-radio" />
                            <span className="op-pick-main">
                              <strong>{t.tourName} <small>{t.tourCode}</small></strong>
                              <small className="op-route">{t.startLocation} <ArrowRight size={11} /> {t.destination} · {formatRange(t.startAt, t.endAt)}</small>
                            </span>
                            <span className="op-pick-side">
                              <small>{t.passengerCount} pax</small>
                              <StatusBadge status={t.displayStatus || t.status} />
                            </span>
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </>
              )}
            </Card>

            {/* 2. period */}
            {tourId && (
              <Card
                title={<span className="op-step"><b>2</b> Period</span>}
                subtitle="Availability is checked for this period. Normally it is the tour's own pickup and return time."
                actions={!reassign && (
                  <label className="op-check">
                    <input type="checkbox" checked={custom} onChange={(e) => setCustom(e.target.checked)} />
                    <span>Use a different period</span>
                  </label>
                )}
              >
                <div className="op-two">
                  <label className="op-field"><span className="op-label">Assigned from</span>
                    <input className="op-input" type="datetime-local" value={start} disabled={!custom} onChange={(e) => setStart(e.target.value)} />
                  </label>
                  <label className="op-field"><span className="op-label">Assigned until</span>
                    <input className="op-input" type="datetime-local" value={end} disabled={!custom} onChange={(e) => setEnd(e.target.value)} />
                  </label>
                </div>
                {periodInvalid && <Alert>The end must be after the start.</Alert>}
              </Card>
            )}

            {/* 3. bus */}
            {tourId && (
              <Card
                title={<span className="op-step"><b>3</b> Bus</span>}
                subtitle={avail ? `${busRows.filter((b) => b.availability === "available").length} of ${busRows.length} buses are available for this period.` : "Checking availability…"}
              >
                {availability.error && <Alert onRetry={availability.reload}>{availability.error}</Alert>}
                <FilterBar search={busSearch} onSearch={setBusSearch} placeholder="Search by registration, name, type or owner" />
                {availability.loading && !avail ? <Spinner label="Checking bus availability…" /> : (
                  <ul className="op-pick-list" role="radiogroup" aria-label="Select bus">
                    {shownBuses.map((b) => {
                      const ok = b.availability === "available";
                      const small = tour && b.seatingCapacity < tour.passengerCount;
                      return (
                        <li key={b.id}>
                          <button
                            type="button" role="radio" aria-checked={String(b.id) === String(busId)} disabled={!ok}
                            className={String(b.id) === String(busId) ? "selected" : ""}
                            onClick={() => setBusId(String(b.id))}
                          >
                            <span className="op-pick-radio" />
                            <span className="op-pick-main">
                              <strong>{b.registrationNumber} <small>{b.busName}</small></strong>
                              <small>
                                {b.busType} · {b.seatingCapacity} seats{b.airConditioned ? " · A/C" : ""}{b.ownerName ? ` · ${b.ownerName}` : ""}
                                {reassign && original && String(b.id) === String(original.busId) && " · current bus"}
                              </small>
                              {ok && small && <small className="op-warn">Only {b.seatingCapacity} seats for {tour.passengerCount} passengers</small>}
                            </span>
                            <span className="op-pick-side"><StatusBadge status={b.availability} label={b.availability === "busy" ? "Busy in this period" : undefined} /></span>
                          </button>
                        </li>
                      );
                    })}
                    {!shownBuses.length && <li className="op-muted op-pad">No buses match your search.</li>}
                  </ul>
                )}
              </Card>
            )}

            {/* 4. driver */}
            {tourId && (
              <Card
                title={<span className="op-step"><b>4</b> Driver</span>}
                subtitle={avail ? `${driverRows.filter((d) => d.availability === "available").length} of ${driverRows.length} drivers are available for this period.` : "Checking availability…"}
              >
                <FilterBar search={driverSearch} onSearch={setDriverSearch} placeholder="Search by name or licence number" />
                {availability.loading && !avail ? <Spinner label="Checking driver availability…" /> : (
                  <ul className="op-pick-list" role="radiogroup" aria-label="Select driver">
                    {shownDrivers.map((d) => {
                      const ok = d.availability === "available";
                      return (
                        <li key={d.id}>
                          <button
                            type="button" role="radio" aria-checked={String(d.id) === String(driverId)} disabled={!ok}
                            className={String(d.id) === String(driverId) ? "selected" : ""}
                            onClick={() => setDriverId(String(d.id))}
                          >
                            <span className="op-pick-radio" />
                            <span className="op-pick-main">
                              <strong>{driverName(d)} <small>{d.licenseNumber}</small></strong>
                              <small>
                                Licence valid until {formatDate(d.licenseExpiryDate)}{d.user?.phone ? ` · ${d.user.phone}` : ""}
                                {reassign && original && String(d.id) === String(original.driverId) && " · current driver"}
                              </small>
                            </span>
                            <span className="op-pick-side"><StatusBadge status={d.availability} label={d.availability === "busy" ? "Busy in this period" : undefined} /></span>
                          </button>
                        </li>
                      );
                    })}
                    {!shownDrivers.length && <li className="op-muted op-pad">No drivers match your search.</li>}
                  </ul>
                )}
              </Card>
            )}
          </div>

          {/* summary */}
          <aside className="op-form-side">
            <Card title="Summary">
              <ul className="op-summary">
                <li><RouteIcon size={16} /><div><small>Tour</small><strong>{tour ? `${tour.tourName}` : "Not selected"}</strong>{tour && <em>{tour.tourCode} · {tour.passengerCount} passengers</em>}</div></li>
                <li><CalendarClock size={16} /><div><small>Period</small><strong>{start && end ? formatRange(fromInputDateTime(start), fromInputDateTime(end)) : "—"}</strong></div></li>
                <li><BusFront size={16} /><div><small>Bus</small><strong>{selectedBus ? selectedBus.registrationNumber : "Not selected"}</strong>{selectedBus && <em>{selectedBus.busName} · {selectedBus.seatingCapacity} seats</em>}</div></li>
                <li><UserRound size={16} /><div><small>Driver</small><strong>{selectedDriver ? driverName(selectedDriver) : "Not selected"}</strong>{selectedDriver && <em>{selectedDriver.licenseNumber}</em>}</div></li>
              </ul>

              {tooSmall && <Alert type="warning">This bus has fewer seats ({selectedBus.seatingCapacity}) than the tour has passengers ({tour.passengerCount}). You can still continue.</Alert>}
              {reassign && <Alert type="info">Both the bus owner and the driver get a new request and the status goes back to <b>Pending</b>.</Alert>}
              {!reassign && <Alert type="info">The bus owner and the driver receive an e-mail and an in-app notification. The assignment is <b>Confirmed</b> once both accept.</Alert>}
              {unchanged && <Alert type="info">Nothing has changed yet. Pick another bus or driver, or change the period.</Alert>}
              {submitError && <Alert>{submitError}</Alert>}

              <Button
                icon={reassign ? Repeat : Send} loading={submitting} disabled={!canSubmit} onClick={submit} className="op-block"
              >
                {reassign ? "Save & ask again" : "Create & send requests"}
              </Button>
              {!canSubmit && !unchanged && <small className="op-hint"><CheckCircle2 size={12} /> Choose a tour, a bus and a driver to continue.</small>}
            </Card>
          </aside>
        </div>
      )}
    </div>
  );
}

function TourSummary({ tour }) {
  return (
    <div className="op-tour-summary">
      <strong>{tour.tourName} <small>{tour.tourCode}</small></strong>
      <span className="op-route">{tour.startLocation} <ArrowRight size={12} /> {tour.destination}</span>
      <small>{formatRange(tour.startAt, tour.endAt)} · {tour.passengerCount} passengers</small>
    </div>
  );
}
