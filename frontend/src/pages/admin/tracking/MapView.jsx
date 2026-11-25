import { useEffect, useMemo, useRef, useState } from "react";
import { Alert } from "../../../components/ops-ui/ui";
import { MAPS_KEY, MAP_ID, SRI_LANKA, loadGoogleMaps } from "./googleMaps";

/**
 * markers: [{ id, lat, lng, label, status: "online"|"offline"|"nodata", heading? }]
 * path:    [{ lat, lng }]   route line (history)
 * replay:  { lat, lng } | null   a moving dot along the path
 * Uses Google Maps when VITE_GOOGLE_MAPS_API_KEY is set, otherwise (or when Google fails) a simple schematic map.
 */
export default function MapView(props) {
  const [googleError, setGoogleError] = useState(MAPS_KEY ? "" : "NO_KEY");
  if (googleError) return <SchematicMap {...props} notice={googleError} />;
  return <GoogleMap {...props} onFail={(e) => setGoogleError(e.code === "NO_KEY" ? "NO_KEY" : e.message)} />;
}

const COLORS = { online: "#12b76a", offline: "#667085", nodata: "#f79009" };

/* ---------------- Google Maps ---------------- */

function GoogleMap({ markers, selectedId, onSelect, path = [], replay, follow, onFail }) {
  const box = useRef(null);
  const state = useRef({ map: null, markers: new Map(), line: null, replay: null, lib: null, fitted: false, lastPathKey: "" });
  const [ready, setReady] = useState(false);
  const selectRef = useRef(onSelect);
  selectRef.current = onSelect;

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        await loadGoogleMaps();
        const [{ Map }, { AdvancedMarkerElement }] = await Promise.all([window.google.maps.importLibrary("maps"), window.google.maps.importLibrary("marker")]);
        if (cancelled || !box.current) return;
        state.current.lib = { AdvancedMarkerElement };
        state.current.map = new Map(box.current, { center: SRI_LANKA, zoom: 7, mapId: MAP_ID, streetViewControl: false, fullscreenControl: true, mapTypeControl: true });
        setReady(true);
      } catch (e) {
        if (!cancelled) onFail(e);
      }
    })();
    return () => {
      cancelled = true;
      const s = state.current;
      s.markers.forEach((m) => { m.map = null; });
      s.markers.clear();
      s.line?.setMap(null);
      if (s.replay) s.replay.map = null;
      Object.assign(s, { map: null, line: null, replay: null, fitted: false });
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // markers
  useEffect(() => {
    const s = state.current;
    if (!ready || !s.map) return;
    const seen = new Set();

    markers.forEach((m) => {
      seen.add(m.id);
      const el = markerElement(m, m.id === selectedId);
      let marker = s.markers.get(m.id);
      if (!marker) {
        marker = new s.lib.AdvancedMarkerElement({ map: s.map, position: { lat: m.lat, lng: m.lng }, content: el, title: m.label, zIndex: m.id === selectedId ? 10 : 1 });
        marker.addListener("click", () => selectRef.current?.(m.id));
        s.markers.set(m.id, marker);
      } else {
        marker.position = { lat: m.lat, lng: m.lng };
        marker.content = el;
        marker.zIndex = m.id === selectedId ? 10 : 1;
      }
    });

    s.markers.forEach((marker, id) => { if (!seen.has(id)) { marker.map = null; s.markers.delete(id); } });

    if (!s.fitted && markers.length) {
      const bounds = new window.google.maps.LatLngBounds();
      markers.forEach((m) => bounds.extend({ lat: m.lat, lng: m.lng }));
      s.map.fitBounds(bounds, 80);
      if (markers.length === 1) s.map.setZoom(11);
      s.fitted = true;
    }
  }, [ready, markers, selectedId]);

  // follow the selected bus
  useEffect(() => {
    const s = state.current;
    if (!ready || !follow) return;
    const m = markers.find((x) => x.id === selectedId);
    if (m) s.map.panTo({ lat: m.lat, lng: m.lng });
  }, [ready, follow, selectedId, markers]);

  // route line
  useEffect(() => {
    const s = state.current;
    if (!ready || !s.map) return;
    const key = path.length ? `${path.length}:${path[0].lat},${path[path.length - 1].lat}` : "";
    s.line?.setMap(null);
    s.line = null;
    if (path.length > 1) {
      s.line = new window.google.maps.Polyline({ path, strokeColor: "#2463eb", strokeOpacity: 0.85, strokeWeight: 4, map: s.map });
      if (key !== s.lastPathKey) {
        const bounds = new window.google.maps.LatLngBounds();
        path.forEach((p) => bounds.extend(p));
        s.map.fitBounds(bounds, 60);
      }
    }
    s.lastPathKey = key;
  }, [ready, path]);

  // replay dot
  useEffect(() => {
    const s = state.current;
    if (!ready || !s.map) return;
    if (!replay) { if (s.replay) { s.replay.map = null; s.replay = null; } return; }
    if (!s.replay) {
      const dot = document.createElement("div");
      dot.className = "op-replay-dot";
      s.replay = new s.lib.AdvancedMarkerElement({ map: s.map, position: replay, content: dot, zIndex: 20 });
    } else {
      s.replay.position = replay;
    }
  }, [ready, replay]);

  return <div className="op-map" ref={box} role="application" aria-label="Google map of live bus locations" />;
}

function markerElement(m, selected) {
  const el = document.createElement("div");
  el.className = `op-gm-marker ${m.status} ${selected ? "selected" : ""}`;
  el.innerHTML = '<span class="op-gm-dot"></span><span class="op-gm-label"></span>';
  el.querySelector(".op-gm-label").textContent = m.label;
  return el;
}

/* ---------------- schematic fallback ---------------- */

function SchematicMap({ markers, selectedId, onSelect, path = [], replay, notice }) {
  const W = 800;
  const H = 520;

  const view = useMemo(() => {
    const pts = [...markers.map((m) => ({ lat: m.lat, lng: m.lng })), ...path, ...(replay ? [replay] : [])];
    if (!pts.length) return null;
    let [minLat, maxLat, minLng, maxLng] = [Infinity, -Infinity, Infinity, -Infinity];
    pts.forEach((p) => { minLat = Math.min(minLat, p.lat); maxLat = Math.max(maxLat, p.lat); minLng = Math.min(minLng, p.lng); maxLng = Math.max(maxLng, p.lng); });
    const pad = Math.max(maxLat - minLat, maxLng - minLng, 0.08) * 0.18;
    minLat -= pad; maxLat += pad; minLng -= pad; maxLng += pad;
    const kx = Math.cos(((minLat + maxLat) / 2) * Math.PI / 180);
    const spanX = (maxLng - minLng) * kx;
    const spanY = maxLat - minLat;
    const scale = Math.min(W / spanX, H / spanY);
    const offX = (W - spanX * scale) / 2;
    const offY = (H - spanY * scale) / 2;
    return { project: (p) => [offX + (p.lng - minLng) * kx * scale, offY + (maxLat - p.lat) * scale] };
  }, [markers, path, replay]);

  const line = view && path.length > 1 ? path.map((p) => view.project(p).join(",")).join(" ") : "";

  return (
    <div className="op-map op-map-schematic">
      <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMidYMid meet" role="img" aria-label="Schematic map of bus locations">
        {Array.from({ length: 9 }, (_, i) => <line key={`v${i}`} x1={(i + 1) * 80} y1="0" x2={(i + 1) * 80} y2={H} className="op-grid-line" />)}
        {Array.from({ length: 5 }, (_, i) => <line key={`h${i}`} x1="0" y1={(i + 1) * 86} x2={W} y2={(i + 1) * 86} className="op-grid-line" />)}
        {line && <polyline points={line} className="op-route-line" />}
        {view && replay && (() => { const [x, y] = view.project(replay); return <circle cx={x} cy={y} r="7" className="op-replay-circle" />; })()}
        {view && markers.map((m) => {
          const [x, y] = view.project(m);
          const sel = m.id === selectedId;
          return (
            <g key={m.id} transform={`translate(${x},${y})`} className="op-svg-marker" tabIndex={0} role="button" aria-label={`${m.label} ${m.status}`}
              onClick={() => onSelect?.(m.id)} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") onSelect?.(m.id); }}>
              {sel && <circle r="17" fill="none" stroke="#2463eb" strokeWidth="3" />}
              <circle r="10" fill={COLORS[m.status] || COLORS.offline} stroke="#fff" strokeWidth="3" />
              <text y="-18" textAnchor="middle" className="op-svg-label">{m.label}</text>
            </g>
          );
        })}
      </svg>
      {!markers.length && !path.length && <div className="op-map-empty">No bus locations to show yet.</div>}
      <div className="op-map-note">
        <Alert type="info">
          {notice === "NO_KEY"
            ? <>Schematic preview. Add <code>VITE_GOOGLE_MAPS_API_KEY</code> to <code>frontend/.env</code> to show Google Maps.</>
            : <>Google Maps is unavailable ({notice}). Showing the schematic preview instead.</>}
        </Alert>
      </div>
    </div>
  );
}
