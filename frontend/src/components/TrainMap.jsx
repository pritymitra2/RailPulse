import React, { useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';

/**
 * Interactive Leaflet + OpenStreetMap component displaying:
 * - Complete railway route polyline
 * - Station markers (passed vs upcoming vs current)
 * - Live animated train marker with popup
 */
export function TrainMap({ stops = [], tracking, train }) {
  const containerRef = useRef(null);
  const mapRef = useRef(null);
  const layerGroupRef = useRef(null);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center: [23.5, 80.5],
      zoom: 5,
      scrollWheelZoom: true
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 18
    }).addTo(map);

    mapRef.current = map;
    layerGroupRef.current = L.layerGroup().addTo(map);

    return () => {
      map.remove();
      mapRef.current = null;
      layerGroupRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    const layerGroup = layerGroupRef.current;
    if (!map || !layerGroup) return;

    layerGroup.clearLayers();
    if (!stops || stops.length === 0) return;

    const coords = stops.map((s) => [s.latitude, s.longitude]);
    const routeLine = L.polyline(coords, {
      color: '#0b4f9c',
      weight: 4,
      opacity: 0.78,
      dashArray: '8 6'
    }).addTo(layerGroup);

    const coveredKm = tracking ? Number(tracking.distance_covered_km || 0) : 0;

    stops.forEach((st) => {
      const isPassed = coveredKm >= st.distance_from_source_km && tracking?.running_status !== 'Not Started';
      const marker = L.circleMarker([st.latitude, st.longitude], {
        radius: 7,
        color: isPassed ? '#15803d' : '#0b4f9c',
        fillColor: isPassed ? '#22c55e' : '#ffffff',
        fillOpacity: 1,
        weight: 3
      }).addTo(layerGroup);

      marker.bindPopup(
        `<strong>${st.name} (${st.code})</strong><br/>` +
        `Stop #${st.stop_order} &middot; ${st.distance_from_source_km} km<br/>` +
        `Sched Arr: ${st.scheduled_arrival || 'Origin'} | Dep: ${st.scheduled_departure || 'Terminus'}`
      );
    });

    if (tracking && tracking.current_latitude && tracking.current_longitude) {
      const trainIcon = L.divIcon({
        className: 'railpulse-train-marker',
        html: `<div style="background:#ea580c;color:#fff;border:3px solid #fff;border-radius:999px;padding:4px 9px;font-weight:800;font-size:12px;box-shadow:0 3px 10px rgba(0,0,0,0.35);white-space:nowrap;">🚆 ${train?.train_number || ''}</div>`,
        iconSize: [74, 28],
        iconAnchor: [37, 14]
      });

      const liveMarker = L.marker([tracking.current_latitude, tracking.current_longitude], {
        icon: trainIcon,
        zIndexOffset: 1000
      }).addTo(layerGroup);

      liveMarker.bindPopup(
        `<strong>${train?.train_number} ${train?.train_name || ''}</strong><br/>` +
        `Status: <b>${tracking.running_status}</b><br/>` +
        `Speed: ${tracking.current_speed_kmph} km/h &middot; Delay: ${tracking.delay_minutes} min`
      );
    }

    const bounds = routeLine.getBounds();
    if (bounds.isValid()) {
      map.fitBounds(bounds, { padding: [32, 32] });
    }
  }, [stops, tracking, train]);

  return <div ref={containerRef} className="map-container" aria-label="Live train route map" />;
}
