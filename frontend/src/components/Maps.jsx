import { Autocomplete, GoogleMap, MarkerF, PolylineF, useJsApiLoader } from "@react-google-maps/api";
import { useRef } from "react";
import { useGeolocation } from "../lib/hooks";
import { Icon, Spinner } from "./ui";

const KEY = import.meta.env.VITE_GOOGLE_MAPS_KEY || "";
const LIBRARIES = ["places"];
const DHAKA = { lat: 23.7925, lng: 90.4078 };
const MAP_OPTIONS = { disableDefaultUI: true, zoomControl: true, clickableIcons: false, gestureHandling: "greedy" };

function useMaps() {
  // KEY is fixed at build time, so this branch never changes between renders (hook order stays stable).
  if (!KEY) return { isLoaded: false, loadError: null };
  // eslint-disable-next-line react-hooks/rules-of-hooks
  return useJsApiLoader({ id: "gmaps", googleMapsApiKey: KEY, libraries: LIBRARIES, preventGoogleFontsLoading: true });
}

function Fallback({ children, height }) {
  return (
    <div className="relative overflow-hidden rounded-[18px] bg-[#EDE8E1]" style={{ height }}>
      <svg className="absolute inset-0 h-full w-full" aria-hidden="true">
        <defs><pattern id="grid" width="60" height="60" patternUnits="userSpaceOnUse"><path d="M60 0H0v60" fill="none" stroke="#DDD5CB" strokeWidth="2" /></pattern></defs>
        <rect width="100%" height="100%" fill="url(#grid)" />
        <path d="M0 150 C 200 120, 360 200, 900 110" stroke="#fff" strokeWidth="14" fill="none" />
      </svg>
      {children}
    </div>
  );
}

/** Address picker: Places autocomplete + draggable pin + "use my location". */
export function MapPicker({ value, onChange, height = 260 }) {
  const { isLoaded, loadError } = useMaps();
  const ac = useRef(null);
  const geo = useGeolocation();
  const pos = value?.lat ? { lat: Number(value.lat), lng: Number(value.lng) } : DHAKA;

  const reverse = (lat, lng) => {
    if (!window.google?.maps) return onChange({ ...value, lat, lng });
    new window.google.maps.Geocoder().geocode({ location: { lat, lng } }, (res, status) => {
      onChange({ ...value, lat, lng, line: status === "OK" && res[0] ? res[0].formatted_address : value?.line || "" });
    });
  };
  const locate = async () => {
    try {
      const p = await geo.locate();
      reverse(p.lat, p.lng);
    } catch { /* message shown below */ }
  };

  const ready = KEY && isLoaded && !loadError;
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap gap-2">
        {ready ? (
          <Autocomplete className="min-w-[240px] flex-1" onLoad={(a) => (ac.current = a)}
            options={{ componentRestrictions: { country: "bd" }, fields: ["formatted_address", "geometry"] }}
            onPlaceChanged={() => {
              const p = ac.current?.getPlace();
              if (p?.geometry) onChange({ ...value, line: p.formatted_address, lat: +p.geometry.location.lat().toFixed(6), lng: +p.geometry.location.lng().toFixed(6) });
            }}>
            <input className="input" placeholder="Search your area, road or building" aria-label="Search address" />
          </Autocomplete>
        ) : (
          <input className="input min-w-[240px] flex-1" placeholder="House, road, area" aria-label="Delivery address"
            value={value?.line || ""} onChange={(e) => onChange({ ...value, line: e.target.value, lat: value?.lat || DHAKA.lat, lng: value?.lng || DHAKA.lng })} />
        )}
        <button type="button" onClick={locate} className="btn-ghost" disabled={geo.loading}>
          {geo.loading ? <Spinner size={16} /> : <Icon name="nav" size={16} />} Use my location
        </button>
      </div>
      {geo.error && <p className="text-sm text-[#B3261E]">{geo.error}</p>}
      {ready ? (
        <div className="overflow-hidden rounded-[18px]" style={{ height }}>
          <GoogleMap mapContainerStyle={{ width: "100%", height: "100%" }} center={pos} zoom={16} options={MAP_OPTIONS}
            onClick={(e) => reverse(+e.latLng.lat().toFixed(6), +e.latLng.lng().toFixed(6))}>
            <MarkerF position={pos} draggable onDragEnd={(e) => reverse(+e.latLng.lat().toFixed(6), +e.latLng.lng().toFixed(6))} />
          </GoogleMap>
        </div>
      ) : (
        <Fallback height={height}>
          <div className="absolute left-1/2 top-[42%] flex -translate-x-1/2 -translate-y-full flex-col items-center">
            <span className="mb-1.5 rounded-lg bg-ink px-2.5 py-1.5 text-xs font-bold text-white">Deliver here</span>
            <svg width="36" height="44" viewBox="0 0 24 30" aria-hidden="true"><path d="M12 29s10-9 10-17A10 10 0 0 0 2 12c0 8 10 17 10 17z" fill="#D61F45" /><circle cx="12" cy="12" r="4" fill="#fff" /></svg>
          </div>
          <span className="absolute bottom-3 left-3 rounded-lg bg-white px-3 py-2 text-xs font-semibold text-ink-muted">
            {KEY ? "Loading map…" : "Add VITE_GOOGLE_MAPS_KEY to show Google Maps · using your location / typed address"}
          </span>
        </Fallback>
      )}
    </div>
  );
}

/** Live tracking map: branch, customer and rider. */
export function TrackMap({ branch, customer, rider, height = 480 }) {
  const { isLoaded, loadError } = useMaps();
  const ready = KEY && isLoaded && !loadError;
  const pts = [branch, rider, customer].filter((p) => p?.lat).map((p) => ({ lat: Number(p.lat), lng: Number(p.lng) }));
  if (!ready) {
    return (
      <Fallback height={height}>
        <svg className="absolute inset-0 h-full w-full" aria-hidden="true">
          <path d="M120 120 C 260 200, 330 260, 420 300 S 560 380, 640 420" stroke="#D61F45" strokeWidth="5" strokeDasharray="2 10" strokeLinecap="round" fill="none" />
        </svg>
        <span className="absolute left-[90px] top-[90px] rounded-xl bg-ink px-3 py-2 text-xs font-bold text-white">Branch</span>
        {rider?.lat && (
          <span className="absolute left-[400px] top-[270px] flex h-12 w-12 items-center justify-center rounded-full border-4 border-white bg-brand text-white shadow-[0_0_0_10px_rgba(214,31,69,.18)]">
            <Icon name="bike" />
          </span>
        )}
        <span className="absolute left-[610px] top-[400px] rounded-xl bg-white px-3 py-2 text-xs font-bold shadow">You</span>
      </Fallback>
    );
  }
  const center = pts[1] || pts[0] || DHAKA;
  return (
    <div className="overflow-hidden rounded-[28px]" style={{ height }}>
      <GoogleMap mapContainerStyle={{ width: "100%", height: "100%" }} center={center} zoom={14} options={MAP_OPTIONS}
        onLoad={(m) => { if (pts.length > 1) { const b = new window.google.maps.LatLngBounds(); pts.forEach((p) => b.extend(p)); m.fitBounds(b, 80); } }}>
        {branch?.lat && <MarkerF position={{ lat: +branch.lat, lng: +branch.lng }} label={{ text: "B", color: "#fff", fontWeight: "700" }} />}
        {customer?.lat && <MarkerF position={{ lat: +customer.lat, lng: +customer.lng }} label={{ text: "You", color: "#fff", fontSize: "11px" }} />}
        {rider?.lat && <MarkerF position={{ lat: +rider.lat, lng: +rider.lng }} icon={{ path: window.google.maps.SymbolPath.CIRCLE, scale: 11, fillColor: "#D61F45", fillOpacity: 1, strokeColor: "#fff", strokeWeight: 4 }} />}
        {pts.length > 1 && <PolylineF path={pts} options={{ strokeColor: "#D61F45", strokeOpacity: 0.8, strokeWeight: 4 }} />}
      </GoogleMap>
    </div>
  );
}

export function directionsUrl(lat, lng) {
  return `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}&travelmode=driving`;
}
