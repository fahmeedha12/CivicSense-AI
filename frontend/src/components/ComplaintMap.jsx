import { useEffect, useRef } from 'react';
import L from 'leaflet';

const SEV_COLORS = {
  CRITICAL: '#EF5350',
  HIGH: '#F5A623',
  MEDIUM: '#2563EB',
  LOW: '#12B8A6',
};

export function ComplaintMap({
  complaints = [],
  center = [13.0835, 80.2705],
  zoom = 14,
  height = '380px',
  showHotspotRings = true,
  geofenceCenter = null,
  geofenceRadiusM = 150,
  onSelectComplaint = null,
  onPickLocation = null,
  pickedLocation = null,
}) {
  const mapEl = useRef(null);
  const mapRef = useRef(null);
  const layerRef = useRef(null);
  const pickRef = useRef(onPickLocation);
  pickRef.current = onPickLocation;

  useEffect(() => {
    if (!mapEl.current || mapRef.current) return;
    const map = L.map(mapEl.current).setView(center, zoom);
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 19,
    }).addTo(map);
    layerRef.current = L.layerGroup().addTo(map);
    map.on('click', (e) => {
      if (pickRef.current) {
        pickRef.current(Number(e.latlng.lat.toFixed(4)), Number(e.latlng.lng.toFixed(4)));
      }
    });
    mapRef.current = map;
    return () => {
      map.remove();
      mapRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (!mapRef.current || !layerRef.current) return;
    layerRef.current.clearLayers();

    complaints.forEach((c) => {
      if (typeof c.lat !== 'number' || typeof c.lng !== 'number') return;
      const color = SEV_COLORS[c.severity] || '#12B8A6';

      if (showHotspotRings && (c.recurrence_count >= 2 || c.severity === 'CRITICAL')) {
        L.circle([c.lat, c.lng], {
          radius: 140,
          color,
          fillColor: color,
          fillOpacity: 0.14,
          weight: 1.5,
          dashArray: '4 4',
        }).addTo(layerRef.current);
      }

      const marker = L.circleMarker([c.lat, c.lng], {
        radius: c.severity === 'CRITICAL' ? 10 : 8,
        color: '#FFFFFF',
        weight: 2,
        fillColor: color,
        fillOpacity: 0.92,
      }).addTo(layerRef.current);

      const safeTitle = (c.title || 'Civic Complaint').replace(/</g, '&lt;');
      const popupHtml = `
        <div style="min-width:190px;font-family:Inter,sans-serif">
          <div style="font-size:11px;font-weight:700;color:${color}">${c.severity} · ${c.id} ${c.is_demo ? '(DEMO)' : ''}</div>
          <div style="font-size:13px;font-weight:700;color:#10243A;margin:2px 0">${safeTitle}</div>
          <div style="font-size:11px;color:#475569">${c.department} · ${c.ward || 'Ward 14'}</div>
          <div style="font-size:11px;color:#0F766E;margin-top:3px">Status: ${(c.status || '').replace(/_/g, ' ')}</div>
        </div>
      `;
      marker.bindPopup(popupHtml);
      if (onSelectComplaint) {
        marker.on('click', () => onSelectComplaint(c));
      }
    });

    if (geofenceCenter && geofenceCenter.length === 2) {
      L.circle(geofenceCenter, {
        radius: geofenceRadiusM,
        color: '#12B8A6',
        fillColor: '#12B8A6',
        fillOpacity: 0.12,
        weight: 2,
      }).addTo(layerRef.current);
    }

    if (pickedLocation && pickedLocation.length === 2) {
      L.circleMarker(pickedLocation, {
        radius: 9,
        color: '#10243A',
        weight: 3,
        fillColor: '#12B8A6',
        fillOpacity: 1,
      })
        .bindPopup('Selected Complaint Location')
        .addTo(layerRef.current);
    }
  }, [complaints, showHotspotRings, geofenceCenter, geofenceRadiusM, onSelectComplaint, pickedLocation]);

  return (
    <div
      ref={mapEl}
      style={{ height }}
      className="w-full rounded-xl border border-slate-200 overflow-hidden bg-slate-100"
    />
  );
}
