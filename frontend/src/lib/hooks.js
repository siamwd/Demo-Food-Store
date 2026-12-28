import { useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { api, list } from "./api";

export function useSite() {
  return useQuery({
    queryKey: ["site"],
    queryFn: () => api.get("/site/").then((r) => r.data),
    staleTime: 5 * 60_000,
  });
}

export function useCategories() {
  return useQuery({ queryKey: ["categories"], queryFn: () => api.get("/categories/").then((r) => r.data), staleTime: 5 * 60_000 });
}

export function useBranches(point) {
  return useQuery({
    queryKey: ["branches", point?.lat, point?.lng],
    queryFn: () => api.get("/branches/", { params: point ? { lat: point.lat, lng: point.lng } : {} }).then((r) => list(r.data)),
    staleTime: 60_000,
  });
}

export function useDebounced(value, ms = 300) {
  const [v, setV] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setV(value), ms);
    return () => clearTimeout(t);
  }, [value, ms]);
  return v;
}

export function useGeolocation() {
  const [state, setState] = useState({ loading: false, error: null });
  const locate = () =>
    new Promise((resolve, reject) => {
      if (!navigator.geolocation) return reject(new Error("Location is not supported on this device."));
      setState({ loading: true, error: null });
      navigator.geolocation.getCurrentPosition(
        (p) => {
          setState({ loading: false, error: null });
          resolve({ lat: +p.coords.latitude.toFixed(6), lng: +p.coords.longitude.toFixed(6) });
        },
        () => {
          const error = "We could not get your location. Please allow location access or type your address.";
          setState({ loading: false, error });
          reject(new Error(error));
        },
        { enableHighAccuracy: true, timeout: 10000 }
      );
    });
  return { ...state, locate };
}
