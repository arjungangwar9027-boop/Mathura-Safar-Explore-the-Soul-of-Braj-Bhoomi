import L from 'leaflet';
import { useEffect, useRef } from 'react';
import type { Place } from '../types/braj.ts';

interface LeafletMapProps {
  places: Place[];
  centerPlace?: Place | null;
  heightClass?: string;
  onSelectPlace?: (place: Place) => void;
}

function createPinIcon(isPrimary: boolean, isVerified: boolean) {
  const fill = isPrimary ? '#B34A23' : isVerified ? '#C85A32' : '#B8860B';
  const size = isPrimary ? 28 : 22;
  return L.divIcon({
    className: 'braj-leaflet-pin',
    html: `<div style="width:${size}px;height:${size}px;border-radius:9999px;background:${fill};border:2.5px solid #FCFBF7;box-shadow:0 2px 6px rgba(31,26,23,0.35);display:flex;align-items:center;justify-content:center;"><span style="width:6px;height:6px;border-radius:9999px;background:#FCFBF7;"></span></div>`,
    iconSize: [size, size],
    iconAnchor: [size / 2, size / 2],
    popupAnchor: [0, -size / 2],
  });
}

export function LeafletMap({
  places,
  centerPlace,
  heightClass = 'h-[440px]',
  onSelectPlace,
}: LeafletMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markersLayerRef = useRef<L.LayerGroup | null>(null);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const initialLat = centerPlace?.latitude ?? 27.54;
    const initialLng = centerPlace?.longitude ?? 77.62;
    const map = L.map(containerRef.current, {
      center: [initialLat, initialLng],
      zoom: centerPlace ? 14 : 11,
      scrollWheelZoom: true,
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 19,
    }).addTo(map);

    const layerGroup = L.layerGroup().addTo(map);
    mapRef.current = map;
    markersLayerRef.current = layerGroup;

    return () => {
      map.remove();
      mapRef.current = null;
      markersLayerRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    const layerGroup = markersLayerRef.current;
    if (!map || !layerGroup) return;

    layerGroup.clearLayers();

    const boundsCoords: [number, number][] = [];

    const items = centerPlace
      ? [centerPlace, ...places.filter((p) => p.id !== centerPlace.id)]
      : places;

    for (const p of items) {
      if (!Number.isFinite(p.latitude) || !Number.isFinite(p.longitude)) continue;
      const isPrimary = Boolean(centerPlace && p.id === centerPlace.id);
      const marker = L.marker([p.latitude, p.longitude], {
        icon: createPinIcon(isPrimary, p.is_verified),
      });

      const popupEl = document.createElement('div');
      popupEl.style.minWidth = '190px';
      popupEl.innerHTML = `
        <div style="font-family:'Plus Jakarta Sans',sans-serif;color:#1F1A17;">
          <div style="font-size:11px;color:#6B5E54;margin-bottom:2px;">${escapeHtml(p.area)} · ${escapeHtml(p.verification_status)}</div>
          <div style="font-weight:700;font-size:13px;line-height:1.3;margin-bottom:4px;">${escapeHtml(p.name)}</div>
          <div style="font-size:11px;color:#6B5E54;margin-bottom:8px;">${escapeHtml(p.category)}</div>
        </div>
      `;

      if (onSelectPlace) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.textContent = isPrimary ? 'Viewing Now' : 'Open Place Details';
        btn.style.cssText =
          'font-size:11px;font-weight:600;padding:5px 10px;border-radius:6px;background:#C85A32;color:#FFFFFF;border:none;cursor:pointer;';
        btn.addEventListener('click', () => onSelectPlace(p));
        popupEl.appendChild(btn);
      }

      marker.bindPopup(popupEl);
      marker.addTo(layerGroup);
      boundsCoords.push([p.latitude, p.longitude]);
    }

    if (centerPlace) {
      map.setView([centerPlace.latitude, centerPlace.longitude], 13);
    } else if (boundsCoords.length > 0) {
      map.fitBounds(boundsCoords, { padding: [36, 36], maxZoom: 13 });
    }
  }, [places, centerPlace, onSelectPlace]);

  return (
    <div className="relative rounded-[12px] overflow-hidden border border-[#EFEBE4] bg-[#F7F4EB]">
      <div ref={containerRef} className={`w-full ${heightClass}`} />
    </div>
  );
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}
