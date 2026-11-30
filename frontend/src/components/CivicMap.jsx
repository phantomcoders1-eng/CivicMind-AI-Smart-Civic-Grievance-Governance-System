import { useEffect } from 'react'
import { CircleMarker, MapContainer, Marker, Popup, TileLayer, useMap, useMapEvents } from 'react-leaflet'
import { Link } from 'react-router-dom'
import { PriorityBadge, StatusBadge } from './StatusBadge'

const PRIORITY_COLORS = {
  CRITICAL: '#dc2626',
  HIGH: '#ea580c',
  MEDIUM: '#d97706',
  LOW: '#2563eb',
}

function RecenterMap({ center }) {
  const map = useMap()
  useEffect(() => {
    if (center && center[0] != null && center[1] != null) {
      map.setView(center, map.getZoom(), { animate: true })
    }
  }, [center, map])
  return null
}

function MapClickHandler({ onPick }) {
  useMapEvents({
    click(e) {
      if (onPick) {
        onPick({
          latitude: Number(e.latlng.lat.toFixed(6)),
          longitude: Number(e.latlng.lng.toFixed(6)),
        })
      }
    },
  })
  return null
}

export default function CivicMap({
  markers = [],
  center = [12.9716, 77.5946],
  zoom = 12,
  height = '420px',
  pickerMode = false,
  selectedPosition = null,
  onPickPosition = null,
}) {
  const effectiveCenter =
    selectedPosition && selectedPosition.latitude != null
      ? [selectedPosition.latitude, selectedPosition.longitude]
      : center

  return (
    <div className="rounded-xl overflow-hidden border border-slate-200 shadow-sm bg-slate-100" style={{ height }}>
      <MapContainer center={effectiveCenter} zoom={zoom} style={{ height: '100%', width: '100%' }}>
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        {pickerMode && <RecenterMap center={effectiveCenter} />}
        {pickerMode && <MapClickHandler onPick={onPickPosition} />}

        {pickerMode && selectedPosition && selectedPosition.latitude != null && (
          <Marker position={[selectedPosition.latitude, selectedPosition.longitude]}>
            <Popup>
              <div className="text-xs">
                <p className="font-semibold text-slate-800">Selected Complaint Location</p>
                <p className="text-slate-600">
                  {selectedPosition.latitude}, {selectedPosition.longitude}
                </p>
              </div>
            </Popup>
          </Marker>
        )}

        {!pickerMode &&
          markers.map((m) => (
            <CircleMarker
              key={m.id || m.complaint_id}
              center={[m.latitude, m.longitude]}
              radius={m.priority === 'CRITICAL' ? 11 : m.priority === 'HIGH' ? 9 : 7}
              pathOptions={{
                color: '#ffffff',
                weight: 2,
                fillColor: PRIORITY_COLORS[m.priority] || '#2563eb',
                fillOpacity: 0.88,
              }}
            >
              <Popup>
                <div className="min-w-[210px] space-y-1.5 py-0.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-mono font-bold text-indigo-700">{m.complaint_id}</span>
                    <PriorityBadge priority={m.priority} />
                  </div>
                  <p className="text-sm font-semibold text-slate-900 leading-snug">{m.title}</p>
                  <p className="text-xs text-slate-600">{m.category_name}</p>
                  <p className="text-xs text-slate-500">{m.address}</p>
                  <div className="pt-1 flex items-center justify-between">
                    <StatusBadge status={m.status} />
                    {m.id && (
                      <Link
                        to={`/complaints/${m.id}`}
                        className="text-xs font-semibold text-indigo-600 hover:text-indigo-800"
                      >
                        Inspect &rarr;
                      </Link>
                    )}
                  </div>
                </div>
              </Popup>
            </CircleMarker>
          ))}
      </MapContainer>
    </div>
  )
}
