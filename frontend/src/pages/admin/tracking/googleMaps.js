// Loads the Google Maps JavaScript API once. Key: VITE_GOOGLE_MAPS_API_KEY (restrict it to your domain in Google Cloud).
// Optional: VITE_GOOGLE_MAPS_MAP_ID (a Map ID is required for the modern AdvancedMarker; "DEMO_MAP_ID" works for development).
export const MAPS_KEY = import.meta.env.VITE_GOOGLE_MAPS_API_KEY || "";
export const MAP_ID = import.meta.env.VITE_GOOGLE_MAPS_MAP_ID || "DEMO_MAP_ID";
export const SRI_LANKA = { lat: 7.8731, lng: 80.7718 };

let loading = null;

export function loadGoogleMaps() {
  if (!MAPS_KEY) return Promise.reject(Object.assign(new Error("No Google Maps API key configured."), { code: "NO_KEY" }));
  if (window.google?.maps?.importLibrary) return Promise.resolve(window.google.maps);
  if (loading) return loading;

  loading = new Promise((resolve, reject) => {
    const fail = (message) => { loading = null; reject(new Error(message)); };
    window.gm_authFailure = () => fail("Google Maps rejected the API key (check the key, billing and allowed domains).");
    window.__bpMapsReady = () => resolve(window.google.maps);

    const script = document.createElement("script");
    script.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(MAPS_KEY)}&v=weekly&libraries=marker&loading=async&callback=__bpMapsReady`;
    script.async = true;
    script.onerror = () => fail("Could not load Google Maps. Check your internet connection.");
    document.head.appendChild(script);
  });

  return loading;
}
