import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { Activity, BusFront, ExternalLink, MapPinOff, Pause, Phone, Play, RefreshCw, Signal, SignalZero } from "lucide-react";
import {
  Alert, Button, Card, EmptyState, FilterBar, FilterSelect, KeyValue, PageHeader, Spinner, StatTile, StatusBadge,
} from "../../../components/ops-ui/ui";
import { useAsync, useNow, usePolling } from "../../../components/ops-ui/hooks";
import {
  formatDateTime, formatTime, routeDistanceKm, speedKmh, timeAgo, toInputDateTime, fromInputDateTime,
} from "../../../components/ops-ui/format";
import { getBusHistory, getBusLocation, getLiveBuses } from "../../../services/ops/gpsService";
import { listBusOptions } from "../../../services/ops/assignmentsService";
import MapView from "./MapView";

const REFRESH_MS = 10000;
const NO_POINTS = [];

const stateOf = (row) => (row?.location ? (row.isLive ? "online" : "offline") : "nodata");

const RANGES = [
  { value: "1h", label: "Last hour", ms: 3600e3 },
  { value: "6h", label: "Last 6 hours", ms: 6 * 3600e3 },
  { value: "24h", label: "Last 24 hours", ms: 24 * 3600e3 },
  { value: "all", label: "Whole tour" },
  { value: "custom", label: "Custom range" },
];

export default function LiveTracking() {
  const [params, setParams] = useSearchParams();
  const [selectedId, setSelectedId] = useState(Number(params.get("bus")) || null);
  const [auto, setAuto] = useState(true);
  const [follow, setFollow] = useState(false);
  const [filter, setFilter] = useState("all");
  const [search, setSearch] = useState("");
  const [tab, setTab] = useState("overview");
  const [refreshedAt, setRefreshedAt] = useState(Date.now());
  const now = useNow(5000);

  const live = useAsync(async () => { const r = await getLiveBuses(); setRefreshedAt(Date.now()); return r; }, []);
  const single = useAsync(() => (selectedId ? getBusLocation(selectedId) : Promise.resolve(null)), [selectedId]);
  const buses = useAsync(() => listBusOptions().catch(() => []), []);

  usePolling(() => { live.reload({ silent: true }); if (selectedId) single.reload({ silent: true }); }, REFRESH_MS, auto);

  const rows = useMemo(() => (live.data || []).map((r) => ({ ...r, state: stateOf(r) })), [live.data]);
  const counts = useMemo(() => ({
    online: rows.filter((r) => r.state === "online").length,
    offline: rows.filter((r) => r.state === "offline").length,
    nodata: rows.filter((r) => r.state === "nodata").length,
  }), [rows]);

  const shown = rows.filter((r) => (filter === "all" || r.state === filter)
    && `${r.bus.registrationNumber} ${r.bus.busName || ""} ${r.driver.name} ${r.tour.tourCode} ${r.tour.tourName}`.toLowerCase().includes(search.toLowerCase()));

  const select = (busId) => {
    setSelectedId(busId);
    setTab("overview");
    setParams(busId ? { bus: String(busId) } : {}, { replace: true });
  };

  const selectedRow = rows.find((r) => r.bus.id === selectedId) || null;
  const detail = single.data;
  // Prefer the freshest of the two sources
  const info = useMemo(() => {
    if (!selectedId) return null;
    const location = detail?.location || selectedRow?.location || null;
    return {
      bus: detail?.bus || selectedRow?.bus || { id: selectedId },
      tour: detail?.tour || selectedRow?.tour || null,
      driver: detail?.driver || selectedRow?.driver || null,
      assignmentId: selectedRow?.assignmentId,
      location,
      isLive: location ? (selectedRow ? selectedRow.isLive : Boolean(detail?.isLive)) : false,
    };
  }, [selectedId, detail, selectedRow]);

  /* ---------- history (only while the tab is open) ---------- */
  const [range, setRange] = useState("6h");
  const [customFrom, setCustomFrom] = useState(toInputDateTime(new Date(Date.now() - 6 * 3600e3)));
  const [customTo, setCustomTo] = useState(toInputDateTime(new Date()));
  const history = useAsync(() => {
    if (!selectedId || tab !== "history") return Promise.resolve(null);
    const preset = RANGES.find((r) => r.value === range);
    const query = range === "custom"
      ? { from: fromInputDateTime(customFrom), to: fromInputDateTime(customTo) }
      : preset?.ms ? { from: new Date(Date.now() - preset.ms).toISOString() } : {};
    return getBusHistory(selectedId, { ...query, limit: 2000 });
  }, [selectedId, tab, range, customFrom, customTo]);

  const points = history.data?.points || NO_POINTS;
  const path = useMemo(() => (tab === "history" ? points.map((p) => ({ lat: p.latitude, lng: p.longitude })) : []), [tab, points]);
  const [replayIndex, setReplayIndex] = useState(0);
  const [playing, setPlaying] = useState(false);

  useEffect(() => { setReplayIndex(Math.max(points.length - 1, 0)); setPlaying(false); }, [history.data]);
  useEffect(() => {
    if (!playing) return undefined;
    const t = setInterval(() => setReplayIndex((i) => { if (i >= points.length - 1) { setPlaying(false); return i; } return i + 1; }), 350);
    return () => clearInterval(t);
  }, [playing, points.length]);

  const replayPoint = tab === "history" && points.length ? points[Math.min(replayIndex, points.length - 1)] : null;
  const stats = useMemo(() => {
    if (!points.length) return null;
    const speeds = points.map((p) => speedKmh(p.speed)).filter((s) => s !== null);
    const minutes = Math.round((new Date(points[points.length - 1].recordedAt) - new Date(points[0].recordedAt)) / 60000);
    return {
      count: points.length,
      km: routeDistanceKm(points),
      minutes,
      avg: speeds.length ? Math.round(speeds.reduce((a, b) => a + b, 0) / speeds.length) : null,
      max: speeds.length ? Math.max(...speeds) : null,
    };
  }, [points]);

  /* ---------- markers ---------- */
  const markers = useMemo(() => {
    const list = rows.filter((r) => r.location).map((r) => ({
      id: r.bus.id, lat: r.location.latitude, lng: r.location.longitude, label: r.bus.registrationNumber, status: r.state, heading: r.location.heading,
    }));
    if (selectedId && !list.some((m) => m.id === selectedId) && detail?.location) {
      list.push({ id: selectedId, lat: detail.location.latitude, lng: detail.location.longitude, label: detail.bus.registrationNumber, status: detail.isLive ? "online" : "offline" });
    }
    return list;
  }, [rows, selectedId, detail]);

  const busOptions = [{ value: "", label: "Track any bus…" }, ...(buses.data || []).map((b) => ({ value: String(b.id), label: `${b.registrationNumber}${b.busName ? ` · ${b.busName}` : ""}` }))];
  const secondsSince = Math.max(0, Math.round((now - refreshedAt) / 1000));
  const infoState = info ? (info.location ? (info.isLive ? "online" : "offline") : "nodata") : null;

  return (
    <div>
      <PageHeader
        eyebrow="LIVE GPS TRACKING"
        title="Live Bus Tracking"
        subtitle="Buses that are on a tour right now. A bus is Online when its last location arrived less than 5 minutes ago."
        actions={(
          <>
            <label className="op-check">
              <input type="checkbox" checked={auto} onChange={(e) => setAuto(e.target.checked)} />
              <span>Auto-refresh (10 s)</span>
            </label>
            <Button variant="secondary" icon={RefreshCw} loading={live.loading && Boolean(live.data)} onClick={() => { live.reload({ silent: true }); if (selectedId) single.reload({ silent: true }); }}>
              Refresh · {secondsSince}s ago
            </Button>
          </>
        )}
      />

      <div className="op-stats">
        <StatTile label="Buses on tour" value={rows.length} icon={BusFront} tone="blue" />
        <StatTile label="GPS online" value={counts.online} icon={Signal} tone="green" />
        <StatTile label="GPS offline" value={counts.offline} icon={SignalZero} tone="gray" />
        <StatTile label="No GPS received yet" value={counts.nodata} icon={MapPinOff} tone="amber" />
      </div>

      {live.error && <Alert onRetry={live.reload}>{live.error}</Alert>}

      <div className="op-track">
        {/* bus list */}
        <Card className="op-track-list" title={`Buses on tour (${shown.length})`}>
          <FilterBar search={search} onSearch={setSearch} placeholder="Search bus, driver or tour">
            <FilterSelect label="Filter by GPS status" value={filter} onChange={setFilter} options={[
              { value: "all", label: "All" }, { value: "online", label: "Online" }, { value: "offline", label: "Offline" }, { value: "nodata", label: "No GPS yet" },
            ]} />
          </FilterBar>
          <FilterSelect label="Track any bus" value="" onChange={(v) => v && select(Number(v))} options={busOptions} className="op-full" />

          {live.loading && !live.data ? <Spinner /> : shown.length === 0 ? (
            <EmptyState icon={BusFront} title={rows.length ? "No buses match" : "No bus is on a tour right now"} text={rows.length ? "Change the search or status filter." : "A bus shows here when its assignment is confirmed and the tour has started."} />
          ) : (
            <ul className="op-bus-list">
              {shown.map((r) => (
                <li key={r.assignmentId}>
                  <button type="button" className={r.bus.id === selectedId ? "selected" : ""} onClick={() => select(r.bus.id)}>
                    <span className={`op-dot ${r.state === "online" ? "green" : r.state === "nodata" ? "amber" : "gray"}`} />
                    <span className="op-bus-main">
                      <strong>{r.bus.registrationNumber} <small>{r.bus.busName}</small></strong>
                      <small>{r.driver.name} · {r.tour.tourCode}</small>
                      <small>{r.location ? `Updated ${timeAgo(r.location.receivedAt, now)}` : "Waiting for the driver's first location"}</small>
                    </span>
                    <StatusBadge status={r.state} />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </Card>

        {/* map + detail */}
        <div className="op-track-main">
          <Card className="op-map-card" flush>
            <MapView markers={markers} selectedId={selectedId} onSelect={select} path={path} replay={replayPoint ? { lat: replayPoint.latitude, lng: replayPoint.longitude } : null} follow={follow && tab === "overview"} />
          </Card>

          {!info ? (
            <Card><EmptyState icon={Activity} title="Select a bus" text="Pick a bus from the list or the map to see its driver, tour, last update and route history." /></Card>
          ) : (
            <Card
              title={<span className="op-title-row">{info.bus.registrationNumber || `Bus #${info.bus.id}`} {info.bus.busName && <small>{info.bus.busName}</small>} <StatusBadge status={infoState} /></span>}
              subtitle={info.location ? `Last location received ${timeAgo(info.location.receivedAt, now)} (${formatDateTime(info.location.receivedAt)})` : "No GPS data has been received for this bus yet."}
              actions={(
                <>
                  <label className="op-check"><input type="checkbox" checked={follow} onChange={(e) => setFollow(e.target.checked)} /><span>Follow on map</span></label>
                  <Button variant="ghost" size="sm" onClick={() => select(null)}>Close</Button>
                </>
              )}
            >
              <div className="op-tabs" role="tablist">
                {[["overview", "Live details"], ["history", "Route history"]].map(([key, label]) => (
                  <button key={key} type="button" role="tab" aria-selected={tab === key} className={tab === key ? "active" : ""} onClick={() => setTab(key)}>{label}</button>
                ))}
              </div>

              {single.error && <Alert onRetry={single.reload}>{single.error}</Alert>}

              {tab === "overview" && (
                <>
                  {infoState === "offline" && <Alert type="warning">GPS is offline. The last known position is shown. The driver may have lost signal or closed the app.</Alert>}
                  {infoState === "nodata" && <Alert type="info">The driver has not shared a location yet. Ask the driver to open the Driver Portal and start GPS sharing.</Alert>}
                  <KeyValue items={[
                    ["Driver", info.driver ? <>{info.driver.name}{info.driver.phone && <> · <a className="op-inline-link" href={`tel:${info.driver.phone}`}><Phone size={11} /> {info.driver.phone}</a></>}</> : "—"],
                    ["Current tour", info.tour ? <>{info.tour.tourName} <small className="op-sub">{info.tour.tourCode}{info.tour.destination ? ` → ${info.tour.destination}` : ""}</small></> : "—"],
                    ["GPS status", <StatusBadge key="s" status={infoState} />],
                    ["Last updated", info.location ? `${timeAgo(info.location.receivedAt, now)} · recorded ${formatTime(info.location.recordedAt)}` : "Never"],
                    ["Speed", info.location?.speed != null ? `${speedKmh(info.location.speed)} km/h` : "—"],
                    ["Heading", info.location?.heading != null ? `${Math.round(info.location.heading)}°` : "—"],
                    ["Accuracy", info.location?.accuracy != null ? `± ${Math.round(info.location.accuracy)} m` : "—"],
                    ["Coordinates", info.location ? `${info.location.latitude.toFixed(5)}, ${info.location.longitude.toFixed(5)}` : "—"],
                  ]} />
                  <div className="op-detail-links">
                    {info.location && <a className="op-btn secondary sm" href={info.location.googleMapsUrl} target="_blank" rel="noreferrer"><ExternalLink size={14} /><span>Open in Google Maps</span></a>}
                    {info.assignmentId && <Link className="op-btn ghost sm" to={`/admin/assignments/${info.assignmentId}`}><span>View assignment A-{info.assignmentId}</span></Link>}
                  </div>
                </>
              )}

              {tab === "history" && (
                <>
                  <div className="op-filters op-history-filters">
                    <FilterSelect label="Time range" value={range} onChange={setRange} options={RANGES.map(({ value, label }) => ({ value, label }))} />
                    {range === "custom" && (
                      <>
                        <input className="op-input" type="datetime-local" aria-label="From" value={customFrom} onChange={(e) => setCustomFrom(e.target.value)} />
                        <input className="op-input" type="datetime-local" aria-label="To" value={customTo} onChange={(e) => setCustomTo(e.target.value)} />
                      </>
                    )}
                    <Button variant="ghost" size="sm" icon={RefreshCw} onClick={() => history.reload()}>Reload</Button>
                  </div>

                  {history.error && <Alert onRetry={history.reload}>{history.error}</Alert>}
                  {history.loading ? <Spinner label="Loading route…" /> : !points.length ? (
                    <EmptyState icon={MapPinOff} title="No GPS points in this range" text="Try a longer time range, or choose “Whole tour”." />
                  ) : (
                    <>
                      <div className="op-stats op-stats-sm">
                        <StatTile label="GPS points" value={stats.count} />
                        <StatTile label="Distance" value={`${stats.km.toFixed(1)} km`} />
                        <StatTile label="Duration" value={`${Math.floor(stats.minutes / 60)}h ${stats.minutes % 60}m`} />
                        <StatTile label="Avg / max speed" value={stats.avg != null ? `${stats.avg} / ${stats.max} km/h` : "—"} />
                      </div>

                      <div className="op-replay">
                        <Button variant="secondary" size="sm" icon={playing ? Pause : Play} onClick={() => { if (!playing && replayIndex >= points.length - 1) setReplayIndex(0); setPlaying((p) => !p); }}>{playing ? "Pause" : "Replay"}</Button>
                        <input type="range" min="0" max={points.length - 1} value={Math.min(replayIndex, points.length - 1)} onChange={(e) => { setPlaying(false); setReplayIndex(Number(e.target.value)); }} aria-label="Replay position" />
                        <span>{replayPoint ? formatDateTime(replayPoint.recordedAt) : ""}</span>
                      </div>

                      <div className="op-table-wrap op-scroll">
                        <table className="op-table">
                          <thead><tr><th>Recorded</th><th>Latitude</th><th>Longitude</th><th>Speed</th><th /></tr></thead>
                          <tbody>
                            {[...points].reverse().slice(0, 100).map((p) => (
                              <tr key={p.id}>
                                <td data-label="Recorded">{formatDateTime(p.recordedAt)}</td>
                                <td data-label="Latitude">{p.latitude.toFixed(5)}</td>
                                <td data-label="Longitude">{p.longitude.toFixed(5)}</td>
                                <td data-label="Speed">{p.speed != null ? `${speedKmh(p.speed)} km/h` : "—"}</td>
                                <td data-label="Map"><a className="op-link" href={p.googleMapsUrl} target="_blank" rel="noreferrer">Map</a></td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                      {points.length > 100 && <small className="op-hint">Showing the latest 100 of {points.length} points. The full route is drawn on the map.</small>}
                    </>
                  )}
                </>
              )}
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}
