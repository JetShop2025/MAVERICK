import {
  MapContainer,
  TileLayer,
  Marker,
  Popup,
  Tooltip,
  Polyline,
  useMap
} from 'react-leaflet'

import L from 'leaflet'
import markerIcon2x from 'leaflet/dist/images/marker-icon-2x.png'
import markerIcon from 'leaflet/dist/images/marker-icon.png'
import markerShadow from 'leaflet/dist/images/marker-shadow.png'

import {
  Fragment,
  useCallback,
  useEffect,
  useRef,
  useState
} from 'react'
import { getDocument, GlobalWorkerOptions } from 'pdfjs-dist'
import pdfWorker from 'pdfjs-dist/build/pdf.worker.min.mjs?url'

import './App.css'
import "./owner-authorization.css"
import { notificationReadKey, useNotificationReadState, unreadNotificationCount } from "./notification-read-state"
import mavtrackLogo from './assets/mavtrack-logo.svg'
import mavtrackTruckHero from './assets/mavtrack-truck-hero.png'
import Login from './Login'
import MapBaseLayers from './MapBaseLayers'

GlobalWorkerOptions.workerSrc = pdfWorker

type ViewName =
  | 'map'
  | 'fleet'
  | 'drivers'
  | 'operations'
  | 'monitors'
  | 'reports'
  | 'admin'

type DeviceStatus =
  | 'online'
  | 'delayed'
  | 'offline'

type PhoneConnectionStatus =
  | 'connected'
  | 'stale'
  | 'offline'

type StatusFilter =
  | 'all'
  | DeviceStatus

type MovementStatus =
  | 'moving'
  | 'parked'
  | 'acquiring'
  | 'offline'


type DispatchStatus =
  | 'ASSIGNED'
  | 'EN_ROUTE_TO_PICKUP'
  | 'AT_PICKUP'
  | 'LOADED'
  | 'IN_TRANSIT'
  | 'AT_DELIVERY'
  | 'DELIVERED'
  | 'CANCELLED'

type DispatchStatusEvent = {
  id: number
  status: DispatchStatus
  eventType?: string | null
  title?: string | null
  notes: string | null
  createdAt: string
}

type DispatchStopRecord = {
  id?: number
  sequence: number
  pairNumber: number
  type: 'PICKUP' | 'DROP'
  status: 'PENDING' | 'EN_ROUTE' | 'ARRIVED' | 'COMPLETED'
  customerCode?: string | null
  name: string
  address: string
  phone?: string | null
  latitude?: number | null
  longitude?: number | null
  reference?: string | null
  notes?: string | null
  scheduledAt?: string | null
  arrivedAt?: string | null
  completedAt?: string | null
}

type DispatchDocumentRecord = {
  id: number
  dispatchId: number
  originalName: string
  mimeType: string
  sizeBytes: number
  category: string
  uploadedByRole: string
  uploadedByName?: string | null
  customerVisible: boolean
  isSignature: boolean
  signedBy?: string | null
  signedAt?: string | null
  description?: string | null
  createdAt: string
  fileUrl?: string
}

type ExtraDispatchStop = {
  key: string
  pairNumber: number
  type: 'PICKUP' | 'DROP'
  customerCode: string
  name: string
  address: string
  phone: string
  latitude: number | null
  longitude: number | null
  reference: string
  scheduledAt: string
}

type DispatchShareRecord = {
  id: number
  customerName: string | null
  customerEmail: string
  allowLocation: boolean
  allowTemperature: boolean
  allowDriverInfo: boolean
  allowEta: boolean
  expiresAt: string | null
  revokedAt: string | null
  createdAt: string
  trackingUrl?: string
}

type DispatchSignatureRequestRecord = {
  id: number
  signerEmail: string
  signerName?: string | null
  signerTitle?: string | null
  status: 'PENDING' | 'SIGNED' | 'CHANGES_REQUESTED' | string
  sentAt?: string | null
  viewedAt?: string | null
  signedAt?: string | null
  changesRequestedAt?: string | null
  changesNote?: string | null
  createdAt: string
}

type NotificationRecord = {
  id: number
  type: string
  severity: string
  title: string
  message: string
  emailRecipients: string | null
  emailSent: boolean
  emailedAt: string | null
  assetId: number | null
  dispatchId: number | null
  createdAt: string
}

type DriverRecord = {
  id: number
  email: string
  name: string
  role: string
  active: boolean
  profile?: {
    firstName?: string | null
    lastName?: string | null
    phone?: string | null
    licenseNumber?: string | null
    licenseState?: string | null
    profilePhotoUrl?: string | null
    currentTruckNumber?: string | null
    physicalTruckNumber?: string | null
    currentTrailerNumber?: string | null
    currentTrailerLicense?: string | null
  } | null
}

type DispatchRecord = {
  id: number
  loadNumber: string
  status: DispatchStatus
  pickupName: string
  pickupAddress: string
  pickupScheduledAt: string | null
  deliveryName: string
  deliveryAddress: string
  deliveryScheduledAt: string | null
  commodity: string | null
  referenceNumber: string | null

  dispatcherName?: string | null
  dispatcherPhone?: string | null
  poNumber?: string | null
  bolNumber?: string | null
  carrierName?: string | null
  lessorName?: string | null
  truckNumber?: string | null
  trailerNumber?: string | null
  trailerLicense?: string | null

  pickupPhone?: string | null
  pickupReference?: string | null
  deliveryPhone?: string | null
  deliveryReference?: string | null

  units?: number | null
  weightLbs?: number | null
  miles?: number | null
  carrierPay?: number | null
  rateType?: string | null

  driverInstructions?: string | null
  termsAndAgreement?: string | null

  driverId?: number | null
  manualDriverName?: string | null
  authorizedSignerEmail?: string | null
  assignmentStatus?: 'UNASSIGNED' | 'PENDING' | 'ACCEPTED' | 'DECLINED'
  acceptedAt?: string | null
  declinedAt?: string | null
  driver?: DriverRecord | null

  temperatureSetpointC: number | null
  temperatureMinC: number | null
  temperatureMaxC: number | null
  notes: string | null
  completedAt: string | null
  createdAt: string
  updatedAt: string
  asset: any | null
  statusEvents: DispatchStatusEvent[]
  stops?: DispatchStopRecord[]
  documents?: DispatchDocumentRecord[]
  shares?: DispatchShareRecord[]
  signatureRequests?: DispatchSignatureRequestRecord[]
}

type RoutePoint = {
  latitude: number
  longitude: number
  timestamp: string
}

type HistoryPoint = {
  id: number
  latitude: number | null
  longitude: number | null
  timestamp: string
  temperature: number
  altitude: number | null
  speedKph: number | null
  movementStatus: string | null
}

type HistoryRange =
  | 'today'
  | 'yesterday'
  | '7days'
  | '30days'
  | 'custom'

type HistoryTrip = {
  id: number
  points: HistoryPoint[]
  start: string
  end: string
  distanceMiles: number
}

type HistoryLegId =
  | 'all'
  | 'outbound'
  | 'return'

type HistoryLeg = {
  id: Exclude<HistoryLegId, 'all'>
  label: string
  points: HistoryPoint[]
  start: string
  end: string
  distanceMiles: number
}

type RoadMatchedTrack = {
  id: string
  source: 'match' | 'road' | 'raw'
  confidence: number | null
  coverage: number
  segments: [number, number][][]
}

const API_BASE =
  import.meta.env.DEV
    ? 'http://localhost:3000'
    : 'https://maverick-1z64.onrender.com'

// PHONE connection is based on a recent request actually received by MAVTRACK.
// trackingActive alone means the driver started a session; it is not proof
// that the phone is communicating with the server right now.
const PHONE_CONNECTED_MAX_AGE_MS =
  2 * 60 * 1000
const PHONE_STALE_MAX_AGE_MS =
  10 * 60 * 1000

const celsiusToFahrenheit = (
  value: number
) =>
  (value * 9) / 5 + 32

const fahrenheitToCelsius = (
  value: number
) =>
  ((value - 32) * 5) / 9

type BatteryLevel =
  | 'good'
  | 'medium'
  | 'low'
  | 'critical'
  | 'unknown'

const getBatteryLevel = (
  value?: number | null
): BatteryLevel => {
  if (
    value == null ||
    !Number.isFinite(Number(value))
  ) {
    return 'unknown'
  }

  const percent =
    Math.max(
      0,
      Math.min(
        100,
        Number(value)
      )
    )

  if (percent <= 10) {
    return 'critical'
  }

  if (percent <= 20) {
    return 'low'
  }

  if (percent <= 50) {
    return 'medium'
  }

  return 'good'
}

const getBatteryLabel = (
  value?: number | null
) => {
  const level =
    getBatteryLevel(value)

  return level === 'critical'
    ? 'Critical'
    : level === 'low'
      ? 'Low'
      : level === 'medium'
        ? 'Medium'
        : level === 'good'
          ? 'Good'
          : 'Unavailable'
}

// Keep Leaflet's default marker assets available for compatibility.
// MAVTRACK uses a custom status-aware trailer icon below.
void markerIcon2x
void markerIcon
void markerShadow

type TrackingSourceCode =
  | 'PHONE'
  | 'MAV2'
  | 'DIGITAL_MATTER'

function createTrailerIcon(
  movementStatus: MovementStatus,
  selected = false,
  hasDispatch = false,
  trackingSource: TrackingSourceCode = 'MAV2'
) {
  const isDigitalMatter =
    trackingSource === 'DIGITAL_MATTER'

  const sourceBadge =
    isDigitalMatter ? 'DM' : 'M2'

  const sourceClass =
    isDigitalMatter
      ? 'digital-matter'
      : 'mav2'

  const sourceStyle =
    isDigitalMatter
      ? ' style="background:#0891b2;border-color:#083344;color:#ecfeff"'
      : ''

  return L.divIcon({
    className: 'mav-trailer-marker-wrapper',
    html: `
      <div class="mav-trailer-marker ${movementStatus}${selected ? ' selected' : ''}${hasDispatch ? ' has-dispatch' : ''}">
        <span class="mav-trailer-marker-pulse"></span>
        <span class="mav-trailer-marker-icon">▰</span>
        <span class="mav-marker-source-badge ${sourceClass}"${sourceStyle}>${sourceBadge}</span>
        ${hasDispatch ? '<span class="mav-trailer-load-badge">L</span>' : ''}
      </div>
    `,
    iconSize: [50, 50],
    iconAnchor: [25, 25],
    popupAnchor: [0, -28]
  })
}

function createTruckIcon(
  movementStatus: MovementStatus,
  selected = false,
  hasDispatch = false,
  trackingSource: TrackingSourceCode = 'PHONE'
) {
  const sourceBadge =
    trackingSource === 'PHONE'
      ? '📱'
      : trackingSource === 'DIGITAL_MATTER'
        ? 'DM'
        : 'M2'

  return L.divIcon({
    className: 'mav-truck-marker-wrapper',
    html: `
      <div class="mav-truck-marker ${movementStatus}${selected ? ' selected' : ''}${hasDispatch ? ' has-dispatch' : ''}">
        <span class="mav-truck-marker-pulse"></span>
        <span class="mav-truck-marker-icon">TRK</span>
        <span class="mav-marker-source-badge ${trackingSource.toLowerCase()}">${sourceBadge}</span>
        ${hasDispatch ? '<span class="mav-truck-load-badge">L</span>' : ''}
      </div>
    `,
    iconSize: [52, 52],
    iconAnchor: [26, 26],
    popupAnchor: [0, -30]
  })
}

function assetTypeCode(
  asset: any
): 'TRK' | 'TRL' {
  return String(
    asset?.assetType || 'TRL'
  ).toUpperCase() === 'TRK'
    ? 'TRK'
    : 'TRL'
}

function trackingSourceCode(
  asset: any
): TrackingSourceCode {
  const source =
    String(
      asset?.trackingSource ||
        (assetTypeCode(asset) === 'TRK'
          ? 'PHONE'
          : 'MAV2')
    )
      .trim()
      .toUpperCase()

  if (source === 'PHONE') {
    return 'PHONE'
  }

  if (
    source === 'DIGITAL_MATTER' ||
    source === 'DM'
  ) {
    return 'DIGITAL_MATTER'
  }

  return 'MAV2'
}

function TrackingSourceIcon({
  asset,
  compact = false
}: {
  asset: any
  compact?: boolean
}) {
  const source = trackingSourceCode(asset)

  const sourceLabel =
    source === 'PHONE'
      ? 'Phone GPS'
      : source === 'DIGITAL_MATTER'
        ? 'Digital Matter'
        : 'MAV2 device'

  return (
    <span
      className={`tracking-source-icon ${source.toLowerCase().replace('_', '-')}${compact ? ' compact' : ''}`}
      title={sourceLabel}
      aria-label={sourceLabel}
      style={
        source === 'DIGITAL_MATTER'
          ? {
              color: '#67e8f9',
              borderColor: 'rgba(34,211,238,.35)',
              background: 'rgba(6,182,212,.14)'
            }
          : undefined
      }
    >
      {source === 'PHONE' ? (
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <rect x="6.5" y="2.5" width="11" height="19" rx="2.2" />
          <line x1="9.5" y1="5" x2="14.5" y2="5" />
          <circle cx="12" cy="18.5" r="0.8" className="source-fill" />
        </svg>
      ) : (
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <rect x="4" y="5" width="16" height="14" rx="2.5" />
          <circle cx="8" cy="9" r="1" className="source-fill" />
          <circle cx="12" cy="9" r="1" className="source-fill" />
          <path d="M7 14h10M7 16.5h7" />
          <path d="M12 5V2.5M9.5 2.5h5" />
        </svg>
      )}
      {!compact ? (
        <span>
          {source === 'PHONE'
            ? 'PHONE'
            : source === 'DIGITAL_MATTER'
              ? 'DM'
              : 'MAV2'}
        </span>
      ) : null}
    </span>
  )
}

function formatDispatchPhone(value: string) {
  const digits = value.replace(/\D/g, '').slice(0, 10)
  if (digits.length <= 3) return digits
  if (digits.length <= 6) return `${digits.slice(0, 3)} ${digits.slice(3)}`
  return `${digits.slice(0, 3)} ${digits.slice(3, 6)} ${digits.slice(6)}`
}

type CustomerLocationSuggestion = {
  id: number
  code: string
  customerName: string
  address: string
  phone?: string | null
  authorizedSignerEmail?: string | null
  latitude?: number | null
  longitude?: number | null
}

type AddressSuggestion = {
  formatted: string
  city?: string | null
  state?: string | null
  postcode?: string | null
  latitude?: number | null
  longitude?: number | null
}

function CustomerLocationInput({
  code,
  onCodeChange,
  onSelect
}: {
  code: string
  onCodeChange: (value: string) => void
  onSelect: (location: CustomerLocationSuggestion) => void
}) {
  const [items, setItems] = useState<CustomerLocationSuggestion[]>([])
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(false)

  useEffect(() => {
    const query = code.trim()

    // Do not automatically open autocomplete when an existing dispatch is
    // loaded into Edit. Suggestions are only requested after the user
    // focuses/edits this field.
    if (!active || !query) {
      setOpen(false)
      if (!query) setItems([])
      return
    }

    const token = window.setTimeout(async () => {
      const auth = localStorage.getItem('maverick_token')
      if (!auth) return
      try {
        const response = await fetch(
          `${API_BASE}/api/customer-locations?q=${encodeURIComponent(query)}`,
          { headers: { Authorization: `Bearer ${auth}` } }
        )
        const payload = await response.json()
        if (response.ok && payload.ok) {
          const nextItems = payload.locations || []
          setItems(nextItems)
          setOpen(nextItems.length > 0)
        }
      } catch {
        setItems([])
        setOpen(false)
      }
    }, 180)

    return () => window.clearTimeout(token)
  }, [code, active])

  return (
    <div className="dispatch-autocomplete">
      <input
        value={code}
        onFocus={() => {
          setActive(true)
          if (items.length > 0) setOpen(true)
        }}
        onBlur={() => {
          setActive(false)
          setOpen(false)
        }}
        onChange={(event) => {
          const next = event.target.value
            .toUpperCase()
            .replace(/[^A-Z0-9]/g, '')
            .slice(0, 12)
          setActive(true)
          onCodeChange(next)
        }}
        placeholder="TAYGUA"
        autoComplete="off"
      />
      {open && active && items.length > 0 ? (
        <div className="dispatch-autocomplete-menu">
          {items.map((item) => (
            <button
              key={item.id}
              type="button"
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => {
                onSelect(item)
                setActive(false)
                setOpen(false)
              }}
            >
              <strong>{item.code}</strong>
              <span>{item.customerName}</span>
              <small>{item.address}</small>
            </button>
          ))}
        </div>
      ) : null}
    </div>
  )
}

function AddressAutocompleteInput({
  value,
  onChange,
  onSelect
}: {
  value: string
  onChange: (value: string) => void
  onSelect: (item: AddressSuggestion) => void
}) {
  const [items, setItems] = useState<AddressSuggestion[]>([])
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(false)

  useEffect(() => {
    const query = value.trim()

    // Existing saved addresses must not trigger a dropdown just because
    // Edit Dispatch populated the input. Wait for real user interaction.
    if (!active || query.length < 3) {
      setOpen(false)
      if (query.length < 3) setItems([])
      return
    }

    const token = window.setTimeout(async () => {
      const auth = localStorage.getItem('maverick_token')
      if (!auth) return
      try {
        const response = await fetch(
          `${API_BASE}/api/address-autocomplete?q=${encodeURIComponent(query)}`,
          { headers: { Authorization: `Bearer ${auth}` } }
        )
        const payload = await response.json()
        if (response.ok && payload.ok) {
          const nextItems = payload.results || []
          setItems(nextItems)
          setOpen(nextItems.length > 0)
        }
      } catch {
        setItems([])
        setOpen(false)
      }
    }, 350)

    return () => window.clearTimeout(token)
  }, [value, active])

  return (
    <div className="dispatch-autocomplete">
      <input
        value={value}
        onFocus={() => {
          setActive(true)
          if (items.length > 0) setOpen(true)
        }}
        onBlur={() => {
          setActive(false)
          setOpen(false)
        }}
        onChange={(event) => {
          setActive(true)
          onChange(event.target.value)
        }}
        placeholder="Start typing an address..."
        autoComplete="off"
      />
      {open && active && items.length > 0 ? (
        <div className="dispatch-autocomplete-menu address-menu">
          {items.map((item, index) => (
            <button
              key={`${item.formatted}-${index}`}
              type="button"
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => {
                onSelect(item)
                setActive(false)
                setOpen(false)
              }}
            >
              <strong>{item.formatted}</strong>
              <small>{[item.city, item.state, item.postcode].filter(Boolean).join(' · ')}</small>
            </button>
          ))}
        </div>
      ) : null}
    </div>
  )
}

function DispatchStopPairsEditor({
  stops,
  setStops
}: {
  stops: ExtraDispatchStop[]
  setStops: (
    updater: (
      current: ExtraDispatchStop[]
    ) => ExtraDispatchStop[]
  ) => void
}) {
  const orderedStops =
    [...stops].sort(
      (a, b) =>
        a.type === b.type
          ? a.pairNumber - b.pairNumber
          : a.type === 'PICKUP'
            ? -1
            : 1
    )

  const updateStop = (
    key: string,
    field:
      | 'customerCode'
      | 'name'
      | 'address'
      | 'phone'
      | 'reference'
      | 'scheduledAt',
    value: string
  ) => {
    setStops(
      (current) =>
        current.map(
          (stop) =>
            stop.key === key
              ? { ...stop, [field]: value }
              : stop
        )
    )
  }

  const applyLocation = (
    key: string,
    location: CustomerLocationSuggestion
  ) => {
    setStops((current) =>
      current.map((stop) =>
        stop.key === key
          ? {
              ...stop,
              customerCode: location.code,
              name: location.customerName,
              address: location.address,
              phone: formatDispatchPhone(location.phone || ''),
              latitude: location.latitude ?? null,
              longitude: location.longitude ?? null
            }
          : stop
      )
    )
  }

  const applyAddress = (
    key: string,
    item: AddressSuggestion
  ) => {
    setStops((current) =>
      current.map((stop) =>
        stop.key === key
          ? {
              ...stop,
              address: item.formatted,
              latitude: item.latitude ?? null,
              longitude: item.longitude ?? null
            }
          : stop
      )
    )
  }

  if (orderedStops.length === 0) {
    return (
      <p className="dispatch-stop-empty">
        This load currently has one pickup and one drop. Add extra pickups or drops independently when the route needs them.
      </p>
    )
  }

  return (
    <div className="dispatch-stop-pairs">
      {orderedStops.map((stop) => {
        const label =
          `${stop.type === 'PICKUP' ? 'PICKUP' : 'DROP'} ${stop.pairNumber}`

        return (
          <article
            className="dispatch-stop-pair-card"
            key={stop.key}
          >
            <div className="dispatch-stop-pair-header">
              <div>
                <span>ROUTE STOP</span>
                <strong>{label}</strong>
              </div>
              <button
                type="button"
                className="dispatch-stop-remove"
                onClick={() =>
                  setStops((current) =>
                    current.filter(
                      (item) => item.key !== stop.key
                    )
                  )
                }
              >
                Remove {stop.type === 'PICKUP' ? 'Pickup' : 'Drop'}
              </button>
            </div>

            <div className="dispatch-stop-pair-grid">
              <div className="dispatch-pair-stop">
                <div className="dispatch-pair-stop-title">
                  {label}
                </div>
                <div className="dispatch-pair-fields">
                  <label>
                    <span>Customer / Location Code</span>
                    <CustomerLocationInput
                      code={stop.customerCode}
                      onCodeChange={(value) =>
                        updateStop(stop.key, 'customerCode', value)
                      }
                      onSelect={(location) =>
                        applyLocation(stop.key, location)
                      }
                    />
                  </label>
                  <label>
                    <span>Facility *</span>
                    <input
                      value={stop.name}
                      onChange={(event) =>
                        updateStop(stop.key, 'name', event.target.value)
                      }
                      placeholder="Facility name"
                    />
                  </label>
                  <label>
                    <span>Appointment</span>
                    <input
                      type="datetime-local"
                      value={stop.scheduledAt}
                      onChange={(event) =>
                        updateStop(stop.key, 'scheduledAt', event.target.value)
                      }
                    />
                  </label>
                  <label>
                    <span>Phone</span>
                    <input
                      value={stop.phone}
                      onChange={(event) =>
                        updateStop(stop.key, 'phone', formatDispatchPhone(event.target.value))
                      }
                      placeholder="000 000 0000"
                    />
                  </label>
                  <label className="wide">
                    <span>Address *</span>
                    <AddressAutocompleteInput
                      value={stop.address}
                      onChange={(value) =>
                        updateStop(stop.key, 'address', value)
                      }
                      onSelect={(item) =>
                        applyAddress(stop.key, item)
                      }
                    />
                  </label>
                  <label>
                    <span>Reference</span>
                    <input
                      value={stop.reference}
                      onChange={(event) =>
                        updateStop(stop.key, 'reference', event.target.value)
                      }
                      placeholder="Reference"
                    />
                  </label>
                </div>
              </div>
            </div>
          </article>
        )
      })}
    </div>
  )
}

function MapController({
  latitude,
  longitude,
  fleetPoints,
  fleetViewKey,
  selectedAssetKey
}: {
  latitude: number | null
  longitude: number | null
  fleetPoints: [number, number][]
  fleetViewKey: string
  selectedAssetKey: string | null
}) {
  const map = useMap()
  const lastFocusedAssetRef = useRef<string | null>(null)
  const lastFleetViewKeyRef = useRef<string | null>(null)
  const hadSelectedAssetRef = useRef(false)

  useEffect(() => {
    // Focus a selected asset only once when the selection changes.
    // Live telemetry updates must never steal the user's manual zoom/pan.
    if (
      selectedAssetKey &&
      latitude != null &&
      longitude != null &&
      lastFocusedAssetRef.current !== selectedAssetKey
    ) {
      lastFocusedAssetRef.current = selectedAssetKey
      hadSelectedAssetRef.current = true

      map.flyTo(
        [latitude, longitude],
        17,
        {
          animate: true,
          duration: 0.7
        }
      )
      return
    }

    if (selectedAssetKey) {
      hadSelectedAssetRef.current = true
      return
    }

    // Fleet mode: auto-fit only when entering fleet mode or when the SET of
    // visible assets changes (filters/search). Coordinate refreshes alone do
    // not re-fit the map, so manual zoom and pan behave like a normal map.
    const returningToFleet = hadSelectedAssetRef.current
    hadSelectedAssetRef.current = false
    lastFocusedAssetRef.current = null

    const visibleFleetChanged =
      lastFleetViewKeyRef.current !== fleetViewKey

    if (!returningToFleet && !visibleFleetChanged) {
      return
    }

    lastFleetViewKeyRef.current = fleetViewKey

    if (fleetPoints.length === 1) {
      map.setView(
        fleetPoints[0],
        Math.min(map.getZoom(), 16),
        { animate: false }
      )
      return
    }

    if (fleetPoints.length > 1) {
      map.fitBounds(
        L.latLngBounds(fleetPoints),
        {
          padding: [70, 70],
          maxZoom: 16,
          animate: false
        }
      )
    }
  }, [
    selectedAssetKey,
    latitude,
    longitude,
    fleetViewKey,
    fleetPoints,
    map
  ])

  useEffect(() => {
    let resizeTimer: number | undefined

    const refreshMapSize = () => {
      window.clearTimeout(resizeTimer)
      resizeTimer = window.setTimeout(() => {
        map.invalidateSize({ animate: false })
      }, 80)
    }

    refreshMapSize()
    window.addEventListener('resize', refreshMapSize)
    window.addEventListener('orientationchange', refreshMapSize)

    return () => {
      window.clearTimeout(resizeTimer)
      window.removeEventListener('resize', refreshMapSize)
      window.removeEventListener('orientationchange', refreshMapSize)
    }
  }, [map])

  return null
}

function ResponsiveMapSize() {
  const map = useMap()

  useEffect(() => {
    let resizeTimer: number | undefined

    const refreshMapSize = () => {
      window.clearTimeout(resizeTimer)
      resizeTimer = window.setTimeout(() => {
        map.invalidateSize({ animate: false })
      }, 80)
    }

    refreshMapSize()
    window.addEventListener('resize', refreshMapSize)
    window.addEventListener('orientationchange', refreshMapSize)

    return () => {
      window.clearTimeout(resizeTimer)
      window.removeEventListener('resize', refreshMapSize)
      window.removeEventListener('orientationchange', refreshMapSize)
    }
  }, [map])

  return null
}


function HistoryRouteController({
  points
}: {
  points: [number, number][]
}) {
  const map = useMap()
  const lastFitSignatureRef = useRef('')

  useEffect(() => {
    if (points.length === 0) {
      return
    }

    const first = points[0]
    const last = points[points.length - 1]
    const signature = [
      points.length,
      first?.[0]?.toFixed(5),
      first?.[1]?.toFixed(5),
      last?.[0]?.toFixed(5),
      last?.[1]?.toFixed(5)
    ].join('|')

    if (lastFitSignatureRef.current === signature) {
      return
    }

    lastFitSignatureRef.current = signature

    const timer = window.setTimeout(() => {
      map.invalidateSize({ animate: false })

      if (points.length === 1) {
        map.setView(points[0], 15)
        return
      }

      map.fitBounds(
        L.latLngBounds(points),
        {
          padding: [38, 38],
          maxZoom: 16,
          animate: false
        }
      )
    }, 120)

    return () => {
      window.clearTimeout(timer)
    }
  }, [map, points])

  return null
}

function bearingDegrees(
  from: [number, number],
  to: [number, number]
) {
  const toRad = (value: number) =>
    value * Math.PI / 180

  const toDeg = (value: number) =>
    value * 180 / Math.PI

  const lat1 = toRad(from[0])
  const lat2 = toRad(to[0])
  const dLon = toRad(to[1] - from[1])

  const y =
    Math.sin(dLon) * Math.cos(lat2)

  const x =
    Math.cos(lat1) * Math.sin(lat2) -
    Math.sin(lat1) *
      Math.cos(lat2) *
      Math.cos(dLon)

  return (
    toDeg(Math.atan2(y, x)) + 360
  ) % 360
}

function createHistoryDirectionIcon(
  bearing: number
) {
  // The SVG points upward (north), so the CSS rotation can use
  // the geographic bearing directly: 0=N, 90=E, 180=S, 270=W.
  return L.divIcon({
    className:
      'history-direction-marker-wrapper',
    html: `
      <div
        class="history-direction-arrow"
        style="transform: rotate(${bearing.toFixed(1)}deg)"
        aria-hidden="true"
      >
        <svg viewBox="0 0 24 24" focusable="false">
          <path d="M12 2 L20 18 L12 14.5 L4 18 Z"></path>
        </svg>
      </div>
    `,
    iconSize: [28, 28],
    iconAnchor: [14, 14]
  })
}

type HistoryDirectionArrow = {
  id: string
  position: [number, number]
  bearing: number
}

function buildHistoryDirectionArrows(
  segments: [number, number][][]
): HistoryDirectionArrow[] {
  const arrows: HistoryDirectionArrow[] = []

  segments.forEach((segment, segmentIndex) => {
    if (segment.length < 2) {
      return
    }

    // Build cumulative distance along the actual displayed geometry.
    const cumulative: number[] = [0]

    for (let i = 1; i < segment.length; i++) {
      cumulative.push(
        cumulative[i - 1] +
        distanceMiles(
          segment[i - 1][0],
          segment[i - 1][1],
          segment[i][0],
          segment[i][1]
        )
      )
    }

    const total =
      cumulative[cumulative.length - 1]

    if (total < 0.08) {
      return
    }

    // Aim for arrows roughly every 0.25 mi, with a sensible
    // minimum/maximum so short trips still show direction and
    // long trips do not become visually crowded.
    const desiredCount = Math.max(
      2,
      Math.min(
        14,
        Math.round(total / 0.25)
      )
    )

    for (
      let arrowIndex = 1;
      arrowIndex <= desiredCount;
      arrowIndex++
    ) {
      const target =
        total *
        (arrowIndex / (desiredCount + 1))

      let pointIndex = 1

      while (
        pointIndex < cumulative.length &&
        cumulative[pointIndex] < target
      ) {
        pointIndex++
      }

      if (pointIndex >= segment.length) {
        pointIndex = segment.length - 1
      }

      const from =
        segment[Math.max(0, pointIndex - 1)]

      const to =
        segment[pointIndex]

      const span =
        cumulative[pointIndex] -
        cumulative[pointIndex - 1]

      const ratio =
        span > 0
          ? Math.max(
              0,
              Math.min(
                1,
                (
                  target -
                  cumulative[pointIndex - 1]
                ) / span
              )
            )
          : 0.5

      const position: [number, number] = [
        from[0] +
          (to[0] - from[0]) * ratio,
        from[1] +
          (to[1] - from[1]) * ratio
      ]

      arrows.push({
        id:
          `history-arrow-${segmentIndex}-${arrowIndex}`,
        position,
        bearing:
          bearingDegrees(from, to)
      })
    }
  })

  return arrows
}


function distanceMiles(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
) {
  const toRad = (value: number) =>
    value * Math.PI / 180

  const earthRadiusMiles = 3958.7613
  const dLat = toRad(lat2 - lat1)
  const dLon = toRad(lon2 - lon1)
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) *
      Math.cos(toRad(lat2)) *
      Math.sin(dLon / 2) ** 2

  return earthRadiusMiles *
    2 *
    Math.atan2(
      Math.sqrt(a),
      Math.sqrt(1 - a)
    )
}

function generateAutomaticLoadNumber(
  dispatches: Array<{ loadNumber: string }> = []
) {
  const usedLoadNumbers = new Set<number>()

  dispatches.forEach((dispatch) => {
    const loadNumber =
      String(dispatch.loadNumber || '').trim()

    if (!/^\d{8}$/.test(loadNumber)) {
      return
    }

    usedLoadNumbers.add(Number(loadNumber))
  })

  let nextLoadNumber = 1

  while (
    usedLoadNumbers.has(nextLoadNumber) &&
    nextLoadNumber < 99_999_999
  ) {
    nextLoadNumber += 1
  }

  return String(nextLoadNumber).padStart(8, '0')
}

function readStoredUser() {
  try {
    const saved =
      localStorage.getItem(
        'maverick_user'
      )

    return saved
      ? JSON.parse(saved)
      : null
  } catch {
    return null
  }
}


function publicDispatchStatusLabel(
  status: string
) {
  return status === 'ASSIGNED'
    ? 'Assigned'
    : status === 'EN_ROUTE_TO_PICKUP'
      ? 'En Route to Pickup'
      : status === 'AT_PICKUP'
        ? 'At Pickup'
        : status === 'LOADED'
          ? 'Loaded'
          : status === 'IN_TRANSIT'
            ? 'In Transit'
            : status === 'AT_DELIVERY'
              ? 'At Delivery'
              : status === 'DELIVERED'
                ? 'Delivered'
                : status === 'CANCELLED'
                  ? 'Cancelled'
                  : status
}

function PublicLoadTrackingPage({
  token
}: {
  token: string
}) {
  const [
    data,
    setData
  ] = useState<any>(null)

  const [
    loading,
    setLoading
  ] = useState(true)

  const [
    error,
    setError
  ] = useState('')

  const [
    publicTab,
    setPublicTab
  ] = useState<'documents' | 'temperature' | 'details'>('documents')

  const [
    publicMapOpen,
    setPublicMapOpen
  ] = useState(false)

  const loadPublicTracking =
    useCallback(
      async () => {
        try {
          const response =
            await fetch(
              `${API_BASE}/api/public/track/${encodeURIComponent(
                token
              )}`
            )

          const payload =
            await response.json()

          if (
            !response.ok ||
            !payload.ok
          ) {
            setError(
              payload.message ||
              'Tracking link unavailable.'
            )
            setData(null)
            return
          }

          setData(payload)
          setError('')
        } catch {
          setError(
            'Unable to connect to MAVTRACK.'
          )
        } finally {
          setLoading(false)
        }
      },
      [token]
    )

  useEffect(() => {
    loadPublicTracking()

    const timer =
      window.setInterval(
        loadPublicTracking,
        30000
      )

    return () =>
      window.clearInterval(timer)
  }, [
    loadPublicTracking
  ])

  const telemetry =
    data?.telemetry ?? null

  const dispatch =
    data?.dispatch ?? null

  const share =
    data?.share ?? null

  const driver =
    dispatch?.driver ?? null

  const hasLocation =
    telemetry?.latitude != null &&
    telemetry?.longitude != null

  const temperatureF =
    telemetry?.temperature != null
      ? celsiusToFahrenheit(
          Number(
            telemetry.temperature
          )
        ).toFixed(1)
      : null

  const speedMph =
    telemetry?.speedKph != null &&
    Number.isFinite(
      Number(telemetry.speedKph)
    )
      ? Math.max(
          0,
          Number(telemetry.speedKph)
        ) * 0.621371
      : null

  const temperatureValue = (
    value?: number | null
  ) =>
    value != null &&
    Number.isFinite(Number(value))
      ? `${celsiusToFahrenheit(
          Number(value)
        ).toFixed(1)}°F`
      : '—'

  const formatPublicTime = (
    value?: string | null
  ) => {
    if (!value) {
      return 'Not available'
    }

    const date =
      new Date(value)

    return Number.isNaN(
      date.getTime()
    )
      ? 'Not available'
      : date.toLocaleString()
  }

  const valueOrDash = (
    value?: string | number | null
  ) =>
    value == null ||
    String(value).trim() === ''
      ? '—'
      : String(value)

  const driverLicense =
    [
      driver?.licenseState,
      driver?.licenseNumber
    ]
      .filter(Boolean)
      .join(' ') || '—'

  const truckNumber =
    dispatch?.truckNumber ||
    driver?.currentTruckNumber ||
    dispatch?.asset?.deviceId ||
    '—'

  const trailerNumber =
    dispatch?.trailerNumber ||
    driver?.currentTrailerNumber ||
    '—'

  const trailerLicense =
    dispatch?.trailerLicense ||
    driver?.currentTrailerLicense ||
    '—'

  const publicStops =
    Array.isArray(dispatch?.stops)
      ? dispatch.stops
      : []

  if (loading) {
    return (
      <div className="public-track-shell">
        <div className="public-track-message">
          <img
            src={mavtrackLogo}
            alt="MAVTRACK"
          />
          <strong>
            Loading secure load tracking…
          </strong>
        </div>
      </div>
    )
  }

  if (
    error ||
    !dispatch
  ) {
    return (
      <div className="public-track-shell">
        <div className="public-track-message">
          <img
            src={mavtrackLogo}
            alt="MAVTRACK"
          />
          <strong>
            Tracking link unavailable
          </strong>
          <span>
            {
              error ||
              'This load is no longer shared.'
            }
          </span>
        </div>
      </div>
    )
  }

  const publicLocationAllowed = share?.allowLocation !== false
  const publicEtaAllowed = share?.allowEta !== false
  const publicTemperatureAllowed =
    share?.allowTemperature !== false &&
    dispatch.asset?.trackingSource !== 'PHONE'
  const publicDriverAllowed = share?.allowDriverInfo !== false

  const sortedPublicStops = [...publicStops].sort(
    (a: DispatchStopRecord, b: DispatchStopRecord) =>
      a.type === b.type
        ? (a.pairNumber || a.sequence) -
          (b.pairNumber || b.sequence)
        : a.type === 'PICKUP'
          ? -1
          : 1
  )

  const routeNodes = sortedPublicStops.length > 0
    ? sortedPublicStops
    : [
        {
          id: 'pickup-fallback',
          sequence: 1,
          pairNumber: 1,
          type: 'PICKUP' as const,
          status: dispatch.status === 'ASSIGNED' ? 'PENDING' as const : 'COMPLETED' as const,
          name: dispatch.pickupName,
          address: dispatch.pickupAddress,
          scheduledAt: dispatch.pickupScheduledAt,
          completedAt: null
        },
        {
          id: 'drop-fallback',
          sequence: 2,
          pairNumber: 1,
          type: 'DROP' as const,
          status: dispatch.status === 'DELIVERED' ? 'COMPLETED' as const : 'PENDING' as const,
          name: dispatch.deliveryName,
          address: dispatch.deliveryAddress,
          scheduledAt: dispatch.deliveryScheduledAt,
          completedAt: dispatch.completedAt
        }
      ]

  const sharedLabels = [
    publicLocationAllowed ? 'Location' : null,
    publicTemperatureAllowed ? 'Temperature' : null,
    publicDriverAllowed ? 'Driver info' : null,
    publicEtaAllowed ? 'ETA / schedule' : null
  ].filter(Boolean)

  return (
    <div className="public-track-shell public-track-v2">
      <header className="public-track-header public-track-v2-header">
        <div className="public-track-brand">
          <img src={mavtrackLogo} alt="MAVTRACK" />
          <div>
            <strong>MAVTRACK</strong>
            <span>Secure Load Tracking</span>
          </div>
        </div>

        <div className="public-track-updated">
          Updated {formatPublicTime(telemetry?.receivedAt)}
        </div>
      </header>

      <main className="public-track-v2-main">
        <section className="public-track-v2-hero">
          <div className="public-track-v2-load">
            <span className="page-kicker">Load</span>
            <h1>{dispatch.loadNumber}</h1>
            <p>
              {dispatch.asset?.name || dispatch.asset?.deviceId || truckNumber}
            </p>
            {share?.customerName && (
              <small>
                Customer <strong>{share.customerName}</strong>
              </small>
            )}
          </div>

          <div className="public-track-v2-state">
            <div className={`public-track-v2-status ${String(dispatch.status).toLowerCase()}`}>
              <i />
              {publicDispatchStatusLabel(dispatch.status)}
            </div>
            <strong>
              {dispatch.status === 'DELIVERED'
                ? 'Delivery completed'
                : dispatch.status === 'CANCELLED'
                  ? 'Load cancelled'
                  : 'Load in progress'}
            </strong>
            <span>
              {publicLocationAllowed && telemetry?.locationIsCurrent
                ? 'Live tracking active'
                : 'Customer tracking active'}
            </span>
          </div>

          <div className="public-track-v2-hero-metric">
            <span>Last Update</span>
            <strong>{formatPublicTime(telemetry?.receivedAt)}</strong>
          </div>

          {publicEtaAllowed && (
            <div className="public-track-v2-hero-metric">
              <span>Estimated Arrival</span>
              <strong>{formatPublicTime(dispatch.deliveryScheduledAt)}</strong>
            </div>
          )}

          <div className="public-track-v2-hero-visual" aria-hidden="true">
            <img
              src={mavtrackTruckHero}
              alt=""
            />
          </div>

          <div className="public-track-v2-sharing-note">
            <span>🔒</span>
            Shared with customer: {sharedLabels.join(', ') || 'Basic load status'}
          </div>
        </section>

        <section
          className={`public-track-v2-summary ${publicLocationAllowed ? '' : 'no-location'}`}
        >
          <article className="public-track-v2-card pickup">
            <div className="public-track-v2-card-title">
              <span>●</span>
              <div>
                <small>Pickup</small>
                <strong>{dispatch.pickupName}</strong>
              </div>
            </div>
            <p>{dispatch.pickupAddress}</p>
            <div className="public-track-v2-facts">
              {publicEtaAllowed && (
                <div><span>Appointment</span><strong>{formatPublicTime(dispatch.pickupScheduledAt)}</strong></div>
              )}
              <div><span>Status</span><strong>{routeNodes[0]?.status === 'COMPLETED' ? 'Completed' : publicDispatchStatusLabel(dispatch.status)}</strong></div>
              {routeNodes[0]?.completedAt && (
                <div><span>Completed</span><strong>{formatPublicTime(routeNodes[0].completedAt)}</strong></div>
              )}
              {dispatch.pickupPhone && (
                <div><span>Phone</span><strong>{dispatch.pickupPhone}</strong></div>
              )}
              {dispatch.pickupReference && (
                <div><span>Reference</span><strong>{dispatch.pickupReference}</strong></div>
              )}
            </div>
          </article>

          {publicLocationAllowed && (
            <article className="public-track-v2-card live">
              <div className="public-track-v2-card-title split">
                <div>
                  <small>Current Vehicle Status</small>
                  <strong>{truckNumber}</strong>
                </div>
                <span className={`public-track-v2-live-pill ${telemetry?.locationIsCurrent ? 'active' : ''}`}>
                  ● {telemetry?.locationIsCurrent ? 'Live GPS' : 'Last GPS'}
                </span>
              </div>

              {hasLocation ? (
                <div className="public-track-v2-mini-map">
                  <MapContainer
                    center={[Number(telemetry.latitude), Number(telemetry.longitude)]}
                    zoom={13}
                    minZoom={3}
                    maxZoom={22}
                    zoomControl={false}
                    className="public-track-map"
                  >
                    <ResponsiveMapSize />
                    <TileLayer
                      attribution="&copy; OpenStreetMap contributors"
                      url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                      maxNativeZoom={19}
                      maxZoom={22}
                    />
                    <Marker
                      position={[Number(telemetry.latitude), Number(telemetry.longitude)]}
                      icon={
                        assetTypeCode(dispatch.asset) === 'TRK'
                          ? createTruckIcon(
                              String(telemetry.movementStatus || '').toLowerCase() === 'moving'
                                ? 'moving'
                                : 'parked',
                              true,
                              true,
                              trackingSourceCode(dispatch.asset)
                            )
                          : createTrailerIcon(
                              String(telemetry.movementStatus || '').toLowerCase() === 'moving'
                                ? 'moving'
                                : 'parked',
                              true,
                              true,
                              trackingSourceCode(dispatch.asset)
                            )
                      }
                    />
                  </MapContainer>
                </div>
              ) : (
                <div className="public-track-v2-map-placeholder">Waiting for GPS position</div>
              )}

              <div className="public-track-v2-live-stats">
                <div><span>Speed</span><strong>{speedMph != null ? `${speedMph.toFixed(1)} mph` : '—'}</strong></div>
                <div><span>Accuracy</span><strong>{telemetry?.accuracyMeters != null ? `${Number(telemetry.accuracyMeters).toFixed(0)} m` : '—'}</strong></div>
                <div><span>Heading</span><strong>{telemetry?.headingDegrees != null ? `${Number(telemetry.headingDegrees).toFixed(0)}°` : '—'}</strong></div>
              </div>
              <small className="public-track-v2-location-time">
                Location {formatPublicTime(telemetry?.locationReceivedAt)}
              </small>
            </article>
          )}

          <article className="public-track-v2-card delivery">
            <div className="public-track-v2-card-title">
              <span>●</span>
              <div>
                <small>Delivery</small>
                <strong>{dispatch.deliveryName}</strong>
              </div>
            </div>
            <p>{dispatch.deliveryAddress}</p>
            <div className="public-track-v2-facts">
              {publicEtaAllowed && (
                <div><span>Appointment</span><strong>{formatPublicTime(dispatch.deliveryScheduledAt)}</strong></div>
              )}
              <div><span>Status</span><strong>{dispatch.status === 'DELIVERED' ? 'Completed' : publicDispatchStatusLabel(dispatch.status)}</strong></div>
              {dispatch.deliveryReference && (
                <div><span>Reference</span><strong>{dispatch.deliveryReference}</strong></div>
              )}
              {dispatch.deliveryPhone && (
                <div><span>Phone</span><strong>{dispatch.deliveryPhone}</strong></div>
              )}
            </div>
          </article>
        </section>

        <section className="public-track-v2-progress">
          <div className="public-track-v2-progress-copy">
            <span className="page-kicker">Route Progress</span>
            <small>Real-time pickup and delivery progress</small>
          </div>

          <div className="public-track-v2-route-line">
            {routeNodes.map((stop: any, index: number) => {
              const done = stop.status === 'COMPLETED'
              const active = !done && index === routeNodes.findIndex((candidate: any) => candidate.status !== 'COMPLETED')
              return (
                <div
                  className={`public-track-v2-route-node ${done ? 'complete' : active ? 'active' : ''}`}
                  key={stop.id ?? `${stop.sequence}-${stop.type}`}
                >
                  <i>{done ? '✓' : index + 1}</i>
                  <strong>{stop.type === 'PICKUP' ? `Pickup ${stop.pairNumber || ''}` : `Drop ${stop.pairNumber || ''}`}</strong>
                  <span>{stop.name}</span>
                  <small>
                    {done && stop.completedAt
                      ? `Completed · ${formatPublicTime(stop.completedAt)}`
                      : publicEtaAllowed && stop.scheduledAt
                        ? `ETA · ${formatPublicTime(stop.scheduledAt)}`
                        : String(stop.status || 'PENDING').replaceAll('_', ' ')}
                  </small>
                </div>
              )
            })}
          </div>

          {publicLocationAllowed && hasLocation && (
            <button
              type="button"
              onClick={() => setPublicMapOpen(true)}
            >
              View Map
            </button>
          )}
        </section>

        <section className="public-track-v2-tabs">
          <div className="public-track-v2-tabbar">
            <button
              className={publicTab === 'documents' ? 'active' : ''}
              type="button"
              onClick={() => setPublicTab('documents')}
            >
              Documents
            </button>

            {publicTemperatureAllowed && (
              <button
                className={publicTab === 'temperature' ? 'active' : ''}
                type="button"
                onClick={() => setPublicTab('temperature')}
              >
                Temperature
              </button>
            )}

            <button
              className={publicTab === 'details' ? 'active' : ''}
              type="button"
              onClick={() => setPublicTab('details')}
            >
              Details
            </button>
          </div>

          {publicTab === 'documents' && (
            <div className="public-track-v2-tabpanel">
              <div className="public-track-v2-tab-heading">
                <div>
                  <strong>Load Documents</strong>
                  <span>Customer-visible documents for this load</span>
                </div>
              </div>

              {(dispatch.documents || []).length > 0 ? (
                <div className="public-track-v2-docs">
                  {(dispatch.documents || []).map((document: DispatchDocumentRecord) => (
                    <a
                      key={document.id}
                      href={`${API_BASE}/api/public/track/${encodeURIComponent(token)}/documents/${document.id}/file`}
                      target="_blank"
                      rel="noreferrer"
                    >
                      <span>{document.isSignature ? 'SIGN' : document.category === 'PHOTO' ? 'IMG' : 'DOC'}</span>
                      <div>
                        <strong>{document.originalName}</strong>
                        <small>{formatPublicTime(document.createdAt)}</small>
                      </div>
                      <b>↗</b>
                    </a>
                  ))}
                </div>
              ) : (
                <div className="public-track-v2-empty">No customer-visible documents yet.</div>
              )}
            </div>
          )}

          {publicTab === 'temperature' && publicTemperatureAllowed && (
            <div className="public-track-v2-tabpanel">
              <div className="public-track-v2-temperature">
                <div><span>Current</span><strong>{temperatureF != null ? `${temperatureF}°F` : '—'}</strong></div>
                <div><span>Set Point</span><strong>{temperatureValue(dispatch.temperatureSetpointC)}</strong></div>
                <div><span>Minimum</span><strong>{temperatureValue(dispatch.temperatureMinC)}</strong></div>
                <div><span>Maximum</span><strong>{temperatureValue(dispatch.temperatureMaxC)}</strong></div>
              </div>
            </div>
          )}

          {publicTab === 'details' && (
            <div className="public-track-v2-tabpanel public-track-v2-details">
              <div>
                <strong>Load Information</strong>
                <dl>
                  <div><dt>Load #</dt><dd>{dispatch.loadNumber}</dd></div>
                  <div><dt>Dispatcher</dt><dd>{valueOrDash(dispatch.dispatcherName)}</dd></div>
                  <div><dt>Dispatcher Phone</dt><dd>{valueOrDash(dispatch.dispatcherPhone)}</dd></div>
                  <div><dt>PO #</dt><dd>{valueOrDash(dispatch.poNumber)}</dd></div>
                  <div><dt>B/L #</dt><dd>{valueOrDash(dispatch.bolNumber)}</dd></div>
                  <div><dt>Reference</dt><dd>{valueOrDash(dispatch.referenceNumber)}</dd></div>
                </dl>
              </div>

              <div>
                <strong>{publicDriverAllowed ? 'Driver & Equipment' : 'Equipment'}</strong>
                <dl>
                  {publicDriverAllowed && (
                    <>
                      <div><dt>Driver</dt><dd>{valueOrDash(driver?.name || dispatch.manualDriverName)}</dd></div>
                      <div><dt>Driver Phone</dt><dd>{valueOrDash(driver?.phone)}</dd></div>
                      <div><dt>Driver License</dt><dd>{driverLicense}</dd></div>
                    </>
                  )}
                  <div><dt>Truck #</dt><dd>{truckNumber}</dd></div>
                  <div><dt>Trailer #</dt><dd>{trailerNumber}</dd></div>
                  <div><dt>Trailer License</dt><dd>{trailerLicense}</dd></div>
                </dl>
              </div>
            </div>
          )}
        </section>

        {
          publicMapOpen &&
          publicLocationAllowed &&
          hasLocation && (
            <div
              className="public-track-v2-map-modal"
              role="dialog"
              aria-modal="true"
              aria-label="Live load map"
              onMouseDown={(event) => {
                if (event.currentTarget === event.target) {
                  setPublicMapOpen(false)
                }
              }}
            >
              <section className="public-track-v2-map-dialog">
                <div className="public-track-v2-map-dialog-header">
                  <div>
                    <span className="page-kicker">Live Location</span>
                    <strong>{truckNumber}</strong>
                    <small>
                      Updated {formatPublicTime(telemetry?.locationReceivedAt)}
                    </small>
                  </div>

                  <button
                    type="button"
                    onClick={() => setPublicMapOpen(false)}
                    aria-label="Close map"
                  >
                    ×
                  </button>
                </div>

                <div className="public-track-v2-map-dialog-body">
                  <MapContainer
                    center={[
                      Number(telemetry.latitude),
                      Number(telemetry.longitude)
                    ]}
                    zoom={14}
                    minZoom={3}
                    maxZoom={22}
                    zoomControl={true}
                    className="public-track-v2-large-map"
                  >
                    <ResponsiveMapSize />

                    <TileLayer
                      attribution="&copy; OpenStreetMap contributors"
                      url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                      maxNativeZoom={19}
                      maxZoom={22}
                    />

                    <Marker
                      position={[
                        Number(telemetry.latitude),
                        Number(telemetry.longitude)
                      ]}
                      icon={
                        assetTypeCode(dispatch.asset) === 'TRK'
                          ? createTruckIcon(
                              String(
                                telemetry.movementStatus ||
                                ''
                              ).toLowerCase() === 'moving'
                                ? 'moving'
                                : 'parked',
                              true,
                              true,
                              trackingSourceCode(dispatch.asset)
                            )
                          : createTrailerIcon(
                              String(
                                telemetry.movementStatus ||
                                ''
                              ).toLowerCase() === 'moving'
                                ? 'moving'
                                : 'parked',
                              true,
                              true,
                              trackingSourceCode(dispatch.asset)
                            )
                      }
                    >
                      <Popup>
                        <strong>{truckNumber}</strong>
                        <br />
                        {speedMph != null
                          ? `${speedMph.toFixed(1)} mph`
                          : 'Speed unavailable'}
                      </Popup>
                    </Marker>

                    {
                      sortedPublicStops
                        .filter(
                          (stop: DispatchStopRecord) =>
                            stop.latitude != null &&
                            stop.longitude != null
                        )
                        .map(
                          (
                            stop: DispatchStopRecord
                          ) => (
                            <Marker
                              key={`public-map-stop-${stop.id ?? stop.sequence}`}
                              position={[
                                Number(stop.latitude),
                                Number(stop.longitude)
                              ]}
                            >
                              <Popup>
                                <strong>
                                  {stop.type === 'PICKUP'
                                    ? `Pickup ${stop.pairNumber}`
                                    : `Drop ${stop.pairNumber}`}
                                </strong>
                                <br />
                                {stop.name}
                                <br />
                                {stop.address}
                              </Popup>
                            </Marker>
                          )
                        )
                    }
                  </MapContainer>

                  <div className="public-track-v2-map-dialog-stats">
                    <div>
                      <span>Status</span>
                      <strong>
                        {publicDispatchStatusLabel(dispatch.status)}
                      </strong>
                    </div>
                    <div>
                      <span>Speed</span>
                      <strong>
                        {speedMph != null
                          ? `${speedMph.toFixed(1)} mph`
                          : '—'}
                      </strong>
                    </div>
                    <div>
                      <span>Heading</span>
                      <strong>
                        {telemetry?.headingDegrees != null
                          ? `${Number(telemetry.headingDegrees).toFixed(0)}°`
                          : '—'}
                      </strong>
                    </div>
                    <div>
                      <span>Accuracy</span>
                      <strong>
                        {telemetry?.accuracyMeters != null
                          ? `${Number(telemetry.accuracyMeters).toFixed(0)} m`
                          : '—'}
                      </strong>
                    </div>
                  </div>
                </div>
              </section>
            </div>
          )
        }
      </main>
    </div>
  )
}

function PublicSignaturePage({
  token
}: {
  token: string
}) {
  const [data, setData] = useState<any>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [signerName, setSignerName] = useState('')
  const [signerTitle, setSignerTitle] = useState('')
  const [changesNote, setChangesNote] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [signatureReady, setSignatureReady] = useState(false)
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const drawingRef = useRef(false)

  const loadRequest = useCallback(async () => {
    try {
      const response = await fetch(
        `${API_BASE}/api/public/sign/${encodeURIComponent(token)}`
      )
      const payload = await response.json()
      if (!response.ok || !payload.ok) {
        throw new Error(payload.message || 'Signature request unavailable.')
      }
      setData(payload)
      setSignerName(payload.request?.signerName || '')
      setSignerTitle(payload.request?.signerTitle || '')
      setError('')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load signature request.')
    } finally {
      setLoading(false)
    }
  }, [token])

  useEffect(() => {
    void loadRequest()
  }, [loadRequest])

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas || data?.request?.status !== 'PENDING') return
    const rect = canvas.getBoundingClientRect()
    const ratio = window.devicePixelRatio || 1
    canvas.width = Math.max(1, Math.floor(rect.width * ratio))
    canvas.height = Math.max(1, Math.floor(rect.height * ratio))
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    ctx.scale(ratio, ratio)
    ctx.lineWidth = 2.4
    ctx.lineCap = 'round'
    ctx.lineJoin = 'round'
    ctx.strokeStyle = '#0f172a'
  }, [data?.request?.status])

  const pointForEvent = (event: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current!
    const rect = canvas.getBoundingClientRect()
    return {
      x: event.clientX - rect.left,
      y: event.clientY - rect.top
    }
  }

  const beginStroke = (event: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current
    const ctx = canvas?.getContext('2d')
    if (!canvas || !ctx) return
    drawingRef.current = true
    canvas.setPointerCapture(event.pointerId)
    const point = pointForEvent(event)
    ctx.beginPath()
    ctx.moveTo(point.x, point.y)
  }

  const drawStroke = (event: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drawingRef.current) return
    const ctx = canvasRef.current?.getContext('2d')
    if (!ctx) return
    const point = pointForEvent(event)
    ctx.lineTo(point.x, point.y)
    ctx.stroke()
    setSignatureReady(true)
  }

  const endStroke = () => {
    drawingRef.current = false
  }

  const clearSignature = () => {
    const canvas = canvasRef.current
    const ctx = canvas?.getContext('2d')
    if (!canvas || !ctx) return
    ctx.clearRect(0, 0, canvas.width, canvas.height)
    setSignatureReady(false)
  }

  const submitAction = async (action: 'SIGN' | 'REQUEST_CHANGES') => {
    if (action === 'SIGN') {
      if (!signerName.trim()) {
        setError('Enter the authorized signer name.')
        return
      }
      if (!signatureReady || !canvasRef.current) {
        setError('Sign in the signature box before submitting.')
        return
      }
    } else if (changesNote.trim().length < 3) {
      setError('Describe the changes you are requesting.')
      return
    }

    setSubmitting(true)
    setError('')
    try {
      const signatureDataBase64 =
        action === 'SIGN' && canvasRef.current
          ? canvasRef.current.toDataURL('image/png').split(',')[1]
          : undefined

      const response = await fetch(
        `${API_BASE}/api/public/sign/${encodeURIComponent(token)}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            action,
            signerName: signerName.trim(),
            signerTitle: signerTitle.trim(),
            signatureDataBase64,
            changesNote: changesNote.trim()
          })
        }
      )
      const payload = await response.json()
      if (!response.ok || !payload.ok) {
        throw new Error(payload.message || 'Unable to submit response.')
      }
      await loadRequest()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to submit response.')
    } finally {
      setSubmitting(false)
    }
  }

  if (loading) {
    return (
      <div className="signature-public-shell">
        <div className="signature-public-card signature-public-message">Loading secure confirmation…</div>
      </div>
    )
  }

  if (error && !data) {
    return (
      <div className="signature-public-shell">
        <div className="signature-public-card signature-public-message">
          <img src={mavtrackLogo} alt="MAVTRACK" />
          <h2>Signature link unavailable</h2>
          <p>{error}</p>
        </div>
      </div>
    )
  }

  const request = data?.request
  const dispatch = data?.dispatch
  const status = String(request?.status || 'PENDING')

  return (
    <div className="signature-public-shell">
      <main className="signature-public-card">
        <header className="signature-public-header">
          <div className="signature-public-brand">
            <img src={mavtrackLogo} alt="MAVTRACK" />
            <div><strong>MAVTRACK</strong><span>Secure Load Confirmation</span></div>
          </div>
          <span className={`signature-status ${status.toLowerCase()}`}>
            {status === 'SIGNED' ? 'Signed' : status === 'CHANGES_REQUESTED' ? 'Changes Requested' : 'Pending Signature'}
          </span>
        </header>

        <section className="signature-public-title">
          <span>LOAD CONFIRMATION</span>
          <h1>Load {dispatch?.loadNumber}</h1>
          <p>Review the load details below before signing as the owner / authorized representative.</p>
        </section>

        <section className="signature-summary-grid">
          <div><span>Pickup</span><strong>{dispatch?.pickupName}</strong><small>{dispatch?.pickupAddress}</small></div>
          <div><span>Delivery</span><strong>{dispatch?.deliveryName}</strong><small>{dispatch?.deliveryAddress}</small></div>
          <div><span>Carrier</span><strong>{dispatch?.carrierName || '—'}</strong></div>
          <div><span>Lessor</span><strong>{dispatch?.lessorName || '—'}</strong></div>
          <div><span>Truck</span><strong>{dispatch?.truckNumber || '—'}</strong></div>
          <div><span>Trailer</span><strong>{dispatch?.trailerNumber || '—'}</strong></div>
          <div><span>PO #</span><strong>{dispatch?.poNumber || '—'}</strong></div>
          <div><span>B/L #</span><strong>{dispatch?.bolNumber || '—'}</strong></div>
        </section>

        {dispatch?.termsAndAgreement && <section className="signature-form-section"><h3>Terms and Agreement</h3><p style={{ whiteSpace: 'pre-wrap' }}>{dispatch.termsAndAgreement}</p></section>}
        {dispatch?.stops?.length > 0 && <section className="signature-form-section"><h3>Load Stops</h3>{dispatch.stops.map((stop: any) => <p key={stop.id}><strong>{stop.type}: {stop.name}</strong><br />{stop.address}</p>)}</section>}

        {status === 'SIGNED' ? (
          <section className="signature-complete-panel">
            <div>✓</div>
            <h2>Confirmation Signed</h2>
            <p>{request?.signerName || request?.signerEmail} signed this load confirmation.</p>
            {request?.signedAt && <small>{new Date(request.signedAt).toLocaleString()}</small>}
          </section>
        ) : status === 'CHANGES_REQUESTED' ? (
          <section className="signature-complete-panel changes">
            <div>!</div>
            <h2>Changes Requested</h2>
            <p>{request?.changesNote}</p>
          </section>
        ) : (
          <>
            <section className="signature-form-section">
              <div className="signature-form-grid">
                <label><span>Authorized Signer Name *</span><input value={signerName} onChange={(e) => setSignerName(e.target.value)} placeholder="Full legal name" /></label>
                <label><span>Title / Position</span><input value={signerTitle} onChange={(e) => setSignerTitle(e.target.value)} placeholder="Owner, President, Manager…" /></label>
                <label className="wide"><span>Signer Email</span><input value={request?.signerEmail || ''} readOnly /></label>
              </div>

              <div className="signature-pad-heading"><span>Electronic Signature *</span><button type="button" onClick={clearSignature}>Clear</button></div>
              <canvas
                ref={canvasRef}
                className="signature-pad-canvas"
                onPointerDown={beginStroke}
                onPointerMove={drawStroke}
                onPointerUp={endStroke}
                onPointerCancel={endStroke}
                onPointerLeave={endStroke}
              />
              <small className="signature-consent">By selecting “Sign Confirmation”, you confirm that you are authorized to sign for the company and agree that this electronic signature represents your approval of this load confirmation.</small>
            </section>

            <section className="signature-change-section">
              <label><span>Need a correction?</span><textarea value={changesNote} onChange={(e) => setChangesNote(e.target.value)} placeholder="Describe the changes needed before you can sign…" /></label>
            </section>

            {error && <div className="signature-public-error">{error}</div>}

            <div className="signature-public-actions">
              <button type="button" className="signature-change-button" disabled={submitting} onClick={() => void submitAction('REQUEST_CHANGES')}>Request Changes</button>
              <button type="button" className="signature-sign-button" disabled={submitting} onClick={() => void submitAction('SIGN')}>{submitting ? 'Submitting…' : 'Sign Confirmation'}</button>
            </div>
          </>
        )}
      </main>
    </div>
  )
}

function LoadDocumentPacketPage({
  dispatchId
}: {
  dispatchId: number
}) {
  const [data, setData] = useState<any>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [printing, setPrinting] = useState(false)
  const [pdfRendering, setPdfRendering] = useState(false)
  const [pdfPagesByDocument, setPdfPagesByDocument] = useState<Record<number, string[]>>({})
  const [pdfRenderErrors, setPdfRenderErrors] = useState<Record<number, string>>({})

  async function printPacket() {
    if (printing || pdfRendering) return
    setPrinting(true)
    try {
      await document.fonts.ready
      const images = Array.from(document.querySelectorAll<HTMLImageElement>('.packet-document img'))
      await Promise.all(images.map(image => image.decode()))
      window.print()
    } catch {
      window.alert('Some document images could not be loaded. Reload the packet before printing to include all signatures.')
    } finally {
      setPrinting(false)
    }
  }


  const loadPacket = useCallback(async () => {
    const token = localStorage.getItem('maverick_token')
    if (!token) {
      setError('Sign in to MAVTRACK before opening this load packet.')
      setLoading(false)
      return
    }

    try {
      const response = await fetch(
        `${API_BASE}/api/dispatches/${dispatchId}/document-packet`,
        {
          headers: {
            Authorization: `Bearer ${token}`
          }
        }
      )
      const contentType = response.headers.get('content-type') || ''
      if (!contentType.toLowerCase().includes('application/json')) {
        throw new Error('The document service returned an invalid response. Please try again or contact support.')
      }
      const payload = await response.json()
      if (!response.ok || !payload.ok) {
        throw new Error(
          response.status === 401
            ? 'Your session expired. Sign in to MAVTRACK again and reopen this packet.'
            : payload.message || 'Unable to load document packet.'
        )
      }
      setData(payload)
      setError('')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load document packet.')
    } finally {
      setLoading(false)
    }
  }, [dispatchId])

  useEffect(() => {
    void loadPacket()
  }, [loadPacket])

  useEffect(() => {
    const packetDocuments = Array.isArray(data?.dispatch?.documents)
      ? data.dispatch.documents
      : []
    const pdfDocuments = packetDocuments.filter(
      (document: any) =>
        !document.isSignature &&
        Boolean(document.dataBase64) &&
        String(document.mimeType || '').toLowerCase().includes('application/pdf')
    )

    let cancelled = false

    if (pdfDocuments.length === 0) {
      setPdfPagesByDocument({})
      setPdfRenderErrors({})
      setPdfRendering(false)
      return () => {
        cancelled = true
      }
    }

    setPdfRendering(true)
    setPdfRenderErrors({})

    void (async () => {
      const nextPages: Record<number, string[]> = {}
      const nextErrors: Record<number, string> = {}

      for (const packetDocument of pdfDocuments) {
        try {
          const binary = window.atob(packetDocument.dataBase64)
          const bytes = new Uint8Array(binary.length)
          for (let index = 0; index < binary.length; index += 1) {
            bytes[index] = binary.charCodeAt(index)
          }

          const pdf = await getDocument({ data: bytes }).promise
          const renderedPages: string[] = []

          for (let pageNumber = 1; pageNumber <= pdf.numPages; pageNumber += 1) {
            const page = await pdf.getPage(pageNumber)
            const viewport = page.getViewport({ scale: 1.65 })
            const canvas = window.document.createElement('canvas')
            const context = canvas.getContext('2d')
            if (!context) {
              throw new Error('Canvas unavailable')
            }
            canvas.width = Math.ceil(viewport.width)
            canvas.height = Math.ceil(viewport.height)
            await page.render({ canvas, canvasContext: context, viewport }).promise
            renderedPages.push(canvas.toDataURL('image/jpeg', 0.94))
          }

          nextPages[packetDocument.id] = renderedPages
          pdf.cleanup()
        } catch (renderError) {
          console.error('Unable to render packet PDF:', renderError)
          nextErrors[packetDocument.id] = 'PDF preview unavailable. Open the original document from Documents & Signatures.'
        }
      }

      if (!cancelled) {
        setPdfPagesByDocument(nextPages)
        setPdfRenderErrors(nextErrors)
        setPdfRendering(false)
      }
    })()

    return () => {
      cancelled = true
    }
  }, [data])

  const fmt = (value?: string | null) => {
    if (!value) return '—'
    const date = new Date(value)
    return Number.isNaN(date.getTime()) ? '—' : date.toLocaleString()
  }

  const value = (input?: string | number | null) =>
    input == null || String(input).trim() === '' ? '—' : String(input)

  if (loading) {
    return (
      <div className="packet-shell packet-message-shell">
        <div className="packet-message-card">Loading Load Document Packet…</div>
      </div>
    )
  }

  if (error || !data?.dispatch) {
    return (
      <div className="packet-shell packet-message-shell">
        <div className="packet-message-card">
          <img src={mavtrackLogo} alt="MAVTRACK" />
          <h2>Document packet unavailable</h2>
          <p>{error || 'Load not found.'}</p>
        </div>
      </div>
    )
  }

  const dispatch = data.dispatch
  const request = dispatch.signatureRequests?.[0] || null
  const documents = Array.isArray(dispatch.documents) ? dispatch.documents : []
  const ownerDocument = documents.find(
    (document: any) =>
      document.isSignature && request?.status === 'SIGNED' && document.signedAt === request.signedAt &&
      String(document.description || '').toLowerCase().includes('owner / authorized signer')
  )
  const driverDocument = documents.find(
    (document: any) =>
      document.isSignature && dispatch.assignmentStatus === 'ACCEPTED' && document.signedAt === dispatch.acceptedAt &&
      String(document.description || '').toLowerCase().includes('driver acceptance signature')
  )
  const supportingDocuments = documents.filter(
    (document: any) => !document.isSignature
  )
  const attachmentPageStart = new Map<number, number>()
  let nextAttachmentPage = 3
  supportingDocuments.forEach((document: any) => {
    attachmentPageStart.set(document.id, nextAttachmentPage)
    const isPdf = String(document.mimeType || '').toLowerCase().includes('application/pdf')
    const renderedPdfPages = isPdf ? pdfPagesByDocument[document.id]?.length || 0 : 0
    nextAttachmentPage += isPdf ? Math.max(renderedPdfPages, 1) : 1
  })
  const auditPageNumber = nextAttachmentPage
  const driver = dispatch.driver || null
  const profile = driver?.driverProfile || null
  const driverName =
    [profile?.firstName, profile?.lastName].filter(Boolean).join(' ').trim() ||
    driver?.name ||
    dispatch.manualDriverName ||
    '—'
  const orderedStops = Array.isArray(dispatch.stops)
    ? [...dispatch.stops].sort((a: any, b: any) => a.sequence - b.sequence)
    : []

  const documentDataUri = (document: any) =>
    document?.dataBase64
      ? `data:${document.mimeType};base64,${document.dataBase64}`
      : ''

  const ownerStatus = String(request?.status || 'PENDING')
  const ownerSigned = ownerStatus === 'SIGNED'
  const driverSigned = Boolean(driverDocument)

  return (
    <div className="packet-shell">
      <div className="packet-toolbar no-print">
        <button type="button" onClick={() => window.close()}>Close</button>
        <div>
          <strong>Load {dispatch.loadNumber}</strong>
          <span>Document Packet</span>
        </div>
        <button
          type="button"
          className="packet-primary-button"
          disabled={printing || pdfRendering}
          onClick={() => void printPacket()}
        >
          {pdfRendering ? 'Preparing documents...' : printing ? 'Preparing PDF...' : 'Download / Save PDF'}
        </button>
      </div>

      <main className="packet-document">
        <section className="packet-page owner-page">
          <header className="packet-letterhead">
            <div className="packet-brand-lockup">
              <img src={mavtrackLogo} alt="MAVTRACK" />
              <div>
                <strong>MAVTRACK</strong>
                <span>Load Authorization & Confirmation</span>
              </div>
            </div>
            <div className="packet-header-meta">
              <span>LOAD NUMBER</span>
              <strong>{dispatch.loadNumber}</strong>
              <small>{fmt(dispatch.createdAt)}</small>
            </div>
          </header>

          <div className="packet-title-row">
            <div>
              <span>PAGE 1</span>
              <h1>Owner / Authorized Signer Approval</h1>
              <p>Formal authorization for the load listed below.</p>
            </div>
            <b className={`packet-status ${ownerStatus.toLowerCase()}`}>
              {ownerSigned ? 'SIGNED' : ownerStatus === 'CHANGES_REQUESTED' ? 'CHANGES REQUESTED' : 'PENDING SIGNATURE'}
            </b>
          </div>

          <section className="packet-info-grid">
            <div><span>Dispatcher</span><strong>{value(dispatch.dispatcherName)}</strong></div>
            <div><span>Reference #</span><strong>{value(dispatch.referenceNumber)}</strong></div>
            <div><span>PO #</span><strong>{value(dispatch.poNumber)}</strong></div>
            <div><span>B/L #</span><strong>{value(dispatch.bolNumber)}</strong></div>
            <div><span>Carrier</span><strong>{value(dispatch.carrierName)}</strong></div>
            <div><span>Lessor</span><strong>{value(dispatch.lessorName)}</strong></div>
            <div><span>Truck</span><strong>{value(dispatch.truckNumber || dispatch.asset?.deviceId)}</strong></div>
            <div><span>Trailer</span><strong>{value(dispatch.trailerNumber)}</strong></div>
          </section>

          <section className="packet-route-grid">
            <article>
              <span>PICKUP</span>
              <strong>{value(dispatch.pickupName)}</strong>
              <p>{value(dispatch.pickupAddress)}</p>
              <small>Appointment: {fmt(dispatch.pickupScheduledAt)}</small>
            </article>
            <div className="packet-route-arrow">→</div>
            <article>
              <span>DELIVERY</span>
              <strong>{value(dispatch.deliveryName)}</strong>
              <p>{value(dispatch.deliveryAddress)}</p>
              <small>Appointment: {fmt(dispatch.deliveryScheduledAt)}</small>
            </article>
          </section>

          <section className="packet-signature-section">
            <div className="packet-signature-heading">
              <div>
                <span>OWNER / AUTHORIZED SIGNER</span>
                <strong>{value(request?.signerName)}</strong>
              </div>
              <div>
                <span>TITLE</span>
                <strong>{value(request?.signerTitle)}</strong>
              </div>
              <div>
                <span>EMAIL</span>
                <strong>{value(request?.signerEmail || dispatch.authorizedSignerEmail)}</strong>
              </div>
              <div>
                <span>SIGNED AT</span>
                <strong>{fmt(request?.signedAt)}</strong>
              </div>
            </div>

            <div className="packet-signature-box">
              {ownerDocument?.dataBase64 ? (
                <img
                  src={documentDataUri(ownerDocument)}
                  alt="Owner signature"
                  className="packet-signature-image owner"
                />
              ) : (
                <div className="packet-signature-placeholder">
                  {ownerStatus === 'CHANGES_REQUESTED'
                    ? 'Changes requested before authorization.'
                    : 'Waiting for owner / authorized signer signature.'}
                </div>
              )}
            </div>

            <p className="packet-certification">
              By signing this authorization, the signer confirms they are authorized to approve this load on behalf of the represented company and agrees that the electronic signature shown above records that approval.
            </p>
          </section>

          <footer className="packet-page-footer">
            <span>MAVTRACK · Secure Load Documentation</span>
            <span>Page 1 · Owner Authorization</span>
          </footer>
        </section>

        <section className="packet-page driver-page">
          <header className="packet-letterhead">
            <div className="packet-brand-lockup">
              <img src={mavtrackLogo} alt="MAVTRACK" />
              <div>
                <strong>MAVTRACK</strong>
                <span>Driver Load Acceptance</span>
              </div>
            </div>
            <div className="packet-header-meta">
              <span>LOAD NUMBER</span>
              <strong>{dispatch.loadNumber}</strong>
              <small>{fmt(dispatch.acceptedAt)}</small>
            </div>
          </header>

          <div className="packet-title-row">
            <div>
              <span>PAGE 2</span>
              <h1>Driver Acceptance & Acknowledgement</h1>
              <p>Driver acknowledgement following owner authorization.</p>
            </div>
            <b className={`packet-status ${driverSigned ? 'signed' : ownerSigned ? 'pending' : 'blocked'}`}>
              {driverSigned ? 'SIGNED' : ownerSigned ? 'READY FOR DRIVER' : 'BLOCKED'}
            </b>
          </div>

          <section className="packet-info-grid driver-info-grid">
            <div><span>Driver</span><strong>{driverName}</strong></div>
            <div><span>Driver Email</span><strong>{value(driver?.email)}</strong></div>
            <div><span>Truck</span><strong>{value(dispatch.truckNumber || profile?.physicalTruckNumber || dispatch.asset?.deviceId)}</strong></div>
            <div><span>Trailer</span><strong>{value(dispatch.trailerNumber || profile?.currentTrailerNumber)}</strong></div>
            <div><span>Assignment</span><strong>{value(dispatch.assignmentStatus)}</strong></div>
            <div><span>Accepted At</span><strong>{fmt(dispatch.acceptedAt)}</strong></div>
          </section>

          <section className="packet-driver-acknowledgement">
            <span>DRIVER ACKNOWLEDGEMENT</span>
            <p>
              I acknowledge receipt of this load assignment and confirm that I reviewed the load information supplied by dispatch. My electronic signature records my acceptance of this assignment after the owner / authorized signer approval.
            </p>
          </section>

          <section className="packet-signature-section driver-signature-section">
            <div className="packet-signature-heading two-column">
              <div><span>DRIVER</span><strong>{driverName}</strong></div>
              <div><span>SIGNED AT</span><strong>{fmt(driverDocument?.signedAt || dispatch.acceptedAt)}</strong></div>
            </div>
            <div className="packet-signature-box driver-signature-box">
              {driverDocument?.dataBase64 ? (
                <img
                  src={documentDataUri(driverDocument)}
                  alt="Driver signed acceptance"
                  className="packet-driver-document-image"
                />
              ) : (
                <div className="packet-signature-placeholder">
                  {ownerSigned
                    ? 'Owner authorization complete. Waiting for driver acceptance and signature.'
                    : 'Driver acceptance is blocked until owner authorization is signed.'}
                </div>
              )}
            </div>
          </section>

          <footer className="packet-page-footer">
            <span>MAVTRACK · Secure Load Documentation</span>
            <span>Page 2 · Driver Acceptance</span>
          </footer>
        </section>

        {supportingDocuments.map((document: any) => {
          const pageStart = attachmentPageStart.get(document.id) || 3
          const mimeType = String(document.mimeType || '').toLowerCase()
          const isPdf = mimeType.includes('application/pdf')
          const renderedPdfPages = pdfPagesByDocument[document.id] || []

          if (isPdf && renderedPdfPages.length > 0) {
            return (
              <Fragment key={document.id}>
                {renderedPdfPages.map((pageImage, pdfPageIndex) => (
                  <section className="packet-page attachment-page pdf-attachment-page" key={`${document.id}-${pdfPageIndex}`}>
                    <header className="packet-letterhead compact">
                      <div className="packet-brand-lockup">
                        <img src={mavtrackLogo} alt="MAVTRACK" />
                        <div><strong>MAVTRACK</strong><span>Supporting Load Document</span></div>
                      </div>
                      <div className="packet-header-meta">
                        <span>LOAD NUMBER</span><strong>{dispatch.loadNumber}</strong>
                      </div>
                    </header>

                    <div className="packet-title-row attachment-title-row">
                      <div>
                        <span>PAGE {pageStart + pdfPageIndex}</span>
                        <h1>Supporting Document</h1>
                        <p>{document.originalName} · PDF page {pdfPageIndex + 1} of {renderedPdfPages.length}</p>
                      </div>
                    </div>

                    <div className="packet-attachment-image-wrap packet-pdf-page-wrap">
                      <img src={pageImage} alt={`${document.originalName} page ${pdfPageIndex + 1}`} />
                    </div>

                    <div className="packet-attachment-meta">
                      <div><span>Uploaded By</span><strong>{value(document.uploadedByName || document.uploadedByRole)}</strong></div>
                      <div><span>Uploaded At</span><strong>{fmt(document.createdAt)}</strong></div>
                    </div>

                    <footer className="packet-page-footer">
                      <span>MAVTRACK · Supporting Documents</span>
                      <span>Page {pageStart + pdfPageIndex}</span>
                    </footer>
                  </section>
                ))}
              </Fragment>
            )
          }

          return (
            <section className="packet-page attachment-page" key={document.id}>
              <header className="packet-letterhead compact">
                <div className="packet-brand-lockup">
                  <img src={mavtrackLogo} alt="MAVTRACK" />
                  <div><strong>MAVTRACK</strong><span>Supporting Load Document</span></div>
                </div>
                <div className="packet-header-meta">
                  <span>LOAD NUMBER</span><strong>{dispatch.loadNumber}</strong>
                </div>
              </header>

              <div className="packet-title-row attachment-title-row">
                <div>
                  <span>PAGE {pageStart}</span>
                  <h1>{document.category === 'PHOTO' ? 'BOL / POD / Load Photo' : 'Supporting Document'}</h1>
                  <p>{document.originalName}</p>
                </div>
              </div>

              {document.dataBase64 && mimeType.startsWith('image/') ? (
                <div className="packet-attachment-image-wrap">
                  <img src={documentDataUri(document)} alt={document.originalName} />
                </div>
              ) : (
                <div className="packet-attachment-cover">
                  <strong>{document.originalName}</strong>
                  <span>{document.mimeType}</span>
                  <p>{isPdf && pdfRenderErrors[document.id]
                    ? pdfRenderErrors[document.id]
                    : 'This file is attached to the MAVTRACK load record. Open the original document from Documents & Signatures for its complete contents.'}</p>
                </div>
              )}

              <div className="packet-attachment-meta">
                <div><span>Uploaded By</span><strong>{value(document.uploadedByName || document.uploadedByRole)}</strong></div>
                <div><span>Uploaded At</span><strong>{fmt(document.createdAt)}</strong></div>
              </div>

              <footer className="packet-page-footer">
                <span>MAVTRACK · Supporting Documents</span>
                <span>Page {pageStart}</span>
              </footer>
            </section>
          )
        })}

        <section className="packet-page audit-page">
          <header className="packet-letterhead compact">
            <div className="packet-brand-lockup">
              <img src={mavtrackLogo} alt="MAVTRACK" />
              <div><strong>MAVTRACK</strong><span>Document Audit Summary</span></div>
            </div>
            <div className="packet-header-meta">
              <span>LOAD NUMBER</span><strong>{dispatch.loadNumber}</strong>
            </div>
          </header>

          <div className="packet-title-row">
            <div>
              <span>FINAL PAGE</span>
              <h1>Load Document Audit</h1>
              <p>Signature and document summary for this load packet.</p>
            </div>
          </div>

          <section className="packet-audit-list">
            <article className={ownerSigned ? 'complete' : 'pending'}>
              <span>01</span>
              <div><strong>Owner Authorization</strong><small>{ownerSigned ? `Signed by ${value(request?.signerName)} · ${fmt(request?.signedAt)}` : ownerStatus.replaceAll('_', ' ')}</small></div>
              <b>{ownerSigned ? '✓' : '—'}</b>
            </article>
            <article className={driverSigned ? 'complete' : 'pending'}>
              <span>02</span>
              <div><strong>Driver Acceptance</strong><small>{driverSigned ? `Signed by ${value(driverDocument?.signedBy || driverName)} · ${fmt(driverDocument?.signedAt || dispatch.acceptedAt)}` : 'Not signed yet'}</small></div>
              <b>{driverSigned ? '✓' : '—'}</b>
            </article>
            <article className={supportingDocuments.length > 0 ? 'complete' : 'pending'}>
              <span>03</span>
              <div><strong>Supporting Documents</strong><small>{supportingDocuments.length} file{supportingDocuments.length === 1 ? '' : 's'} currently attached</small></div>
              <b>{supportingDocuments.length}</b>
            </article>
          </section>

          <section className="packet-audit-details">
            <div><span>Company</span><strong>{value(dispatch.company?.name)}</strong></div>
            <div><span>Generated</span><strong>{fmt(data.generatedAt)}</strong></div>
            <div><span>Load Status</span><strong>{value(dispatch.status)}</strong></div>
            <div><span>Assignment Status</span><strong>{value(dispatch.assignmentStatus)}</strong></div>
            <div><span>Route Stops</span><strong>{orderedStops.length || 2}</strong></div>
            <div><span>Total Stored Documents</span><strong>{documents.length}</strong></div>
          </section>

          <footer className="packet-page-footer">
            <span>MAVTRACK · Document Audit Summary</span>
            <span>Page {auditPageNumber} · Final</span>
          </footer>
        </section>
      </main>
    </div>
  )
}

function App() {
  useEffect(() => {
    document.title = 'MAVTRACK'

    let favicon =
      document.querySelector<HTMLLinkElement>(
        "link[rel~='icon']"
      )

    if (!favicon) {
      favicon = document.createElement('link')
      favicon.rel = 'icon'
      document.head.appendChild(favicon)
    }

    favicon.type = 'image/svg+xml'
    favicon.href = '/favicon.svg?v=mavtrack-2'
  }, [])

  // =====================================================
  // LOGIN / SESSION
  // =====================================================

  const [
    isLoggedIn,
    setIsLoggedIn
  ] = useState(
    () =>
      Boolean(
        localStorage.getItem(
          'maverick_token'
        )
      )
  )

  const [
    currentUser,
    setCurrentUser
  ] = useState<any>(
    () => readStoredUser()
  )

  useEffect(() => {
    const token =
      localStorage.getItem(
        'maverick_token'
      )

    if (!token) {
      setIsLoggedIn(false)
      return
    }

    fetch(
      `${API_BASE}/api/auth/me`,
      {
        headers: {
          Authorization:
            `Bearer ${token}`
        }
      }
    )
      .then(async (res) => {
        const data =
          await res.json()

        if (
          !res.ok ||
          !data.ok
        ) {
          localStorage.removeItem(
            'maverick_token'
          )

          localStorage.removeItem(
            'maverick_user'
          )

          setCurrentUser(null)
          setIsLoggedIn(false)
          return
        }

        localStorage.setItem(
          'maverick_user',
          JSON.stringify(
            data.user
          )
        )

        setCurrentUser(
          data.user
        )

        setIsLoggedIn(true)
      })
      .catch(() => {
        setIsLoggedIn(false)
      })
  }, [])

  // =====================================================
  // DASHBOARD STATE
  // =====================================================

  const [
    activeView,
    setActiveView
  ] = useState<ViewName>('map')

  const [
    apiStatus,
    setApiStatus
  ] = useState('Checking...')

  const [
    telemetry,
    setTelemetry
  ] = useState<any>(null)

  const [
    assets,
    setAssets
  ] = useState<any[]>([])

  const [
    assetDeletingId,
    setAssetDeletingId
  ] = useState<number | null>(null)

  const [
    fleetTelemetry,
    setFleetTelemetry
  ] = useState<Record<string, any | null>>({})



  // =====================================================
  // DISPATCH / OPERATIONS STATE
  // =====================================================

  const [
    dispatches,
    setDispatches
  ] = useState<DispatchRecord[]>([])

  const [
    dispatchLoading,
    setDispatchLoading
  ] = useState(false)

  const [
    dispatchError,
    setDispatchError
  ] = useState('')

  const [
    dispatchDeletingId,
    setDispatchDeletingId
  ] = useState<number | null>(null)

  const [
    dispatchSearch,
    setDispatchSearch
  ] = useState('')

  const [
    dispatchStatusFilter,
    setDispatchStatusFilter
  ] = useState<'all' | DispatchStatus>('all')

  const [
    dispatchGroupFilter,
    setDispatchGroupFilter
  ] = useState('all')

  const [
    newDispatchAssetGroup,
    setNewDispatchAssetGroup
  ] = useState('all')

  const [
    operationsTab,
    setOperationsTab
  ] = useState<'active' | 'history'>('active')

  const [
    selectedOperationsDispatchId,
    setSelectedOperationsDispatchId
  ] = useState<number | null>(null)

  const [
    newDispatchOpen,
    setNewDispatchOpen
  ] = useState(false)

  const [
    newDispatchSaving,
    setNewDispatchSaving
  ] = useState(false)

  const [
    drivers,
    setDrivers
  ] = useState<DriverRecord[]>([])

  const [
    managedDrivers,
    setManagedDrivers
  ] = useState<DriverRecord[]>([])

  const [
    driverManagerLoading,
    setDriverManagerLoading
  ] = useState(false)

  const [
    driverManagerError,
    setDriverManagerError
  ] = useState('')

  const [
    driverModalOpen,
    setDriverModalOpen
  ] = useState(false)

  const [
    editingDriverId,
    setEditingDriverId
  ] = useState<number | null>(null)

  const [
    driverSaving,
    setDriverSaving
  ] = useState(false)

  const [
    driverForm,
    setDriverForm
  ] = useState({
    firstName: '',
    lastName: '',
    email: '',
    password: '',
    phone: '',
    currentTruckNumber: '',
    physicalTruckNumber: '',
    licenseNumber: '',
    licenseState: '',
    currentTrailerNumber: '',
    currentTrailerLicense: ''
  })

  const [
    newDispatchForm,
    setNewDispatchForm
  ] = useState({
    loadNumber: generateAutomaticLoadNumber(),
    dispatcherName: '',
    dispatcherPhone: '',
    poNumber: '',
    bolNumber: '',
    referenceNumber: '',
    driverId: '',
    manualDriverName: '',
    assetId: '',
    truckNumber: '',
    trailerNumber: '',
    trailerLicense: '',
    carrierName: '',
    lessorName: '',
    authorizedSignerEmail: '',
    pickupCustomerCode: '',
    pickupName: '',
    pickupAddress: '',
    pickupPhone: '',
    pickupLatitude: null as number | null,
    pickupLongitude: null as number | null,
    pickupReference: '',
    pickupScheduledAt: '',
    deliveryCustomerCode: '',
    deliveryName: '',
    deliveryAddress: '',
    deliveryPhone: '',
    deliveryLatitude: null as number | null,
    deliveryLongitude: null as number | null,
    deliveryReference: '',
    deliveryScheduledAt: '',
    commodity: '',
    units: '',
    weightLbs: '',
    miles: '',
    carrierPay: '',
    rateType: '',
    temperatureSetpointF: '',
    temperatureMinF: '',
    temperatureMaxF: '',
    driverInstructions: '',
    termsAndAgreement: '',
    notes: ''
  })

  const [
    newStopPairs,
    setNewStopPairs
  ] = useState<ExtraDispatchStop[]>([])

  const [
    editStopPairs,
    setEditStopPairs
  ] = useState<ExtraDispatchStop[]>([])

  const [
    documentUploadingId,
    setDocumentUploadingId
  ] = useState<number | null>(null)

  const [
    backendNotifications,
    setBackendNotifications
  ] = useState<NotificationRecord[]>([])

  const [
    shareDispatchOpen,
    setShareDispatchOpen
  ] = useState(false)

  const [
    shareDispatchSaving,
    setShareDispatchSaving
  ] = useState(false)

  const [
    shareDispatchId,
    setShareDispatchId
  ] = useState<number | null>(null)

  const [
    shareDispatchLoadNumber,
    setShareDispatchLoadNumber
  ] = useState('')

  const [
    shareDispatchError,
    setShareDispatchError
  ] = useState('')

  const [
    shareExisting,
    setShareExisting
  ] = useState<DispatchShareRecord[]>([])

  const [
    shareDispatchForm,
    setShareDispatchForm
  ] = useState({
    customerName: '',
    customerEmail: '',
    expirationDays: '7',
    allowLocation: true,
    allowTemperature: true,
    allowDriverInfo: true,
    allowEta: true
  })

  const [
    editDispatchOpen,
    setEditDispatchOpen
  ] = useState(false)

  const [
    editDispatchSaving,
    setEditDispatchSaving
  ] = useState(false)

  const [
    editingDispatchId,
    setEditingDispatchId
  ] = useState<number | null>(null)

  const [
    editDispatchForm,
    setEditDispatchForm
  ] = useState({
    loadNumber: '',
    dispatcherName: '',
    dispatcherPhone: '',
    poNumber: '',
    bolNumber: '',
    referenceNumber: '',
    driverId: '',
    manualDriverName: '',
    assetId: '',
    truckNumber: '',
    trailerNumber: '',
    trailerLicense: '',
    carrierName: '',
    lessorName: '',
    authorizedSignerEmail: '',
    pickupCustomerCode: '',
    pickupName: '',
    pickupAddress: '',
    pickupPhone: '',
    pickupLatitude: null as number | null,
    pickupLongitude: null as number | null,
    pickupReference: '',
    pickupScheduledAt: '',
    deliveryCustomerCode: '',
    deliveryName: '',
    deliveryAddress: '',
    deliveryPhone: '',
    deliveryLatitude: null as number | null,
    deliveryLongitude: null as number | null,
    deliveryReference: '',
    deliveryScheduledAt: '',
    commodity: '',
    units: '',
    weightLbs: '',
    miles: '',
    carrierPay: '',
    rateType: '',
    temperatureSetpointF: '',
    temperatureMinF: '',
    temperatureMaxF: '',
    driverInstructions: '',
    termsAndAgreement: '',
    notes: ''
  })

  const [
    routePoints,
    setRoutePoints
  ] = useState<RoutePoint[]>([])

  const [
    liveRoadSegments,
    setLiveRoadSegments
  ] = useState<[number, number][][]>([])

  const [
    historyRoadTracks,
    setHistoryRoadTracks
  ] = useState<RoadMatchedTrack[]>([])

  const [
    roadMatchLoading,
    setRoadMatchLoading
  ] = useState(false)

  const liveRoadProcessedRef =
    useRef<string | null>(null)

  const [
    showRoute,
    setShowRoute
  ] = useState(true)

  const [
    mapLayer,
    setMapLayer
  ] = useState<'street' | 'satellite'>('street')

  const [
    historyOpen,
    setHistoryOpen
  ] = useState(false)

  const [
    historyRange,
    setHistoryRange
  ] = useState<HistoryRange>('today')

  const [
    historyCustomDate,
    setHistoryCustomDate
  ] = useState(() => {
    const now = new Date()
    const year = now.getFullYear()
    const month = String(now.getMonth() + 1).padStart(2, '0')
    const day = String(now.getDate()).padStart(2, '0')
    return `${year}-${month}-${day}`
  })

  const [
    historyCalendarMonth,
    setHistoryCalendarMonth
  ] = useState(() => {
    const now = new Date()
    return `${now.getFullYear()}-${String(
      now.getMonth() + 1
    ).padStart(2, '0')}`
  })

  const [
    historyActivityDays,
    setHistoryActivityDays
  ] = useState<Record<string, number>>({})

  const [
    historyCalendarLoading,
    setHistoryCalendarLoading
  ] = useState(false)

  const [
    selectedHistoryTripId,
    setSelectedHistoryTripId
  ] = useState<number | 'all'>('all')

  const [
    selectedHistoryLegId,
    setSelectedHistoryLegId
  ] = useState<HistoryLegId>('all')

  const [
    historyPoints,
    setHistoryPoints
  ] = useState<HistoryPoint[]>([])

  const [
    historyLoading,
    setHistoryLoading
  ] = useState(false)

  const [
    historyError,
    setHistoryError
  ] = useState('')

  const [
    reportRange,
    setReportRange
  ] = useState<HistoryRange>('today')

  const [
    reportCustomDate,
    setReportCustomDate
  ] = useState('')

  const [
    reportPoints,
    setReportPoints
  ] = useState<HistoryPoint[]>([])

  const [
    reportLoading,
    setReportLoading
  ] = useState(false)

  const [
    reportError,
    setReportError
  ] = useState('')

  const [
    reportGeneratedAt,
    setReportGeneratedAt
  ] = useState<string | null>(null)

  const [
    selectedDeviceId,
    setSelectedDeviceId
  ] = useState('')

  const [
    mapFocusRequest,
    setMapFocusRequest
  ] = useState(0)

  const [
    now,
    setNow
  ] = useState(Date.now())

  const [
    searchTerm,
    setSearchTerm
  ] = useState('')

  const [
    assetSearchTerm,
    setAssetSearchTerm
  ] = useState('')

  const [
    statusFilter,
    setStatusFilter
  ] = useState<StatusFilter>(
    'all'
  )

  const [
    assetTypeFilter,
    setAssetTypeFilter
  ] = useState('all')

  const [
    groupFilter,
    setGroupFilter
  ] = useState('all')

  const [
    filtersOpen,
    setFiltersOpen
  ] = useState(true)

  const [
    detailsOpen,
    setDetailsOpen
  ] = useState(false)

  const [
    renameOpen,
    setRenameOpen
  ] = useState(false)

  const [
    renameValue,
    setRenameValue
  ] = useState('')

  const [
    renameSaving,
    setRenameSaving
  ] = useState(false)

  const [
    renameError,
    setRenameError
  ] = useState('')

  const [
    assetGroupOpen,
    setAssetGroupOpen
  ] = useState(false)

  const [
    assetGroupValue,
    setAssetGroupValue
  ] = useState('')

  const [
    assetGroupSaving,
    setAssetGroupSaving
  ] = useState(false)

  const [
    assetGroupError,
    setAssetGroupError
  ] = useState('')

  const [
    temperatureLimitsOpen,
    setTemperatureLimitsOpen
  ] = useState(false)

  const [
    temperatureMinF,
    setTemperatureMinF
  ] = useState('')

  const [
    temperatureMaxF,
    setTemperatureMaxF
  ] = useState('')

  const [
    temperatureAlertsEnabled,
    setTemperatureAlertsEnabled
  ] = useState(false)

  const [
    temperatureAlertEmail,
    setTemperatureAlertEmail
  ] = useState('')

  const [
    temperatureLimitsSaving,
    setTemperatureLimitsSaving
  ] = useState(false)

  const [
    temperatureLimitsError,
    setTemperatureLimitsError
  ] = useState('')

  const [
    speedLimitMph,
    setSpeedLimitMph
  ] = useState('')

  const [
    speedAlertsEnabled,
    setSpeedAlertsEnabled
  ] = useState(false)

  const [
    speedAlertEmails,
    setSpeedAlertEmails
  ] = useState('')

  const [
    speedAlertSaving,
    setSpeedAlertSaving
  ] = useState(false)

  const [
    speedAlertError,
    setSpeedAlertError
  ] = useState('')

  const [
    speedLimitOpen,
    setSpeedLimitOpen
  ] = useState(false)

  const [
    speedAlertEmailDraft,
    setSpeedAlertEmailDraft
  ] = useState('')

  const [
    mav2ReportingOpen,
    setMav2ReportingOpen
  ] = useState(false)

  const [
    mav2ReportingSaving,
    setMav2ReportingSaving
  ] = useState(false)

  const [
    mav2ReportingError,
    setMav2ReportingError
  ] = useState('')

  const [
    mav2ReportingForm,
    setMav2ReportingForm
  ] = useState({
    locationMovingMin: '1',
    temperatureMovingMin: '1',
    locationParkedMin: '30',
    temperatureParkedMin: '5',
    movementCheckSec: '15'
  })

  const [
    mav2ReportingTarget,
    setMav2ReportingTarget
  ] = useState<any>(null)

  const [
    mav2AdminSection,
    setMav2AdminSection
  ] = useState<
    'overview' |
    'reporting' |
    'firmware' |
    'commands'
  >('overview')

  const [
    mav2AdminData,
    setMav2AdminData
  ] = useState<any>({
    assets: [],
    firmwares: [],
    commands: []
  })

  const [
    mav2AdminLoading,
    setMav2AdminLoading
  ] = useState(false)

  const [
    mav2AdminError,
    setMav2AdminError
  ] = useState('')

  const [
    mav2SelectedAssetIds,
    setMav2SelectedAssetIds
  ] = useState<number[]>([])

  const [
    mav2AdminSearch,
    setMav2AdminSearch
  ] = useState('')

  const [
    mav2AdminStatusFilter,
    setMav2AdminStatusFilter
  ] = useState<
    'ALL' | 'ONLINE' | 'OFFLINE'
  >('ALL')

  const [
    mav2AdminFirmwareFilter,
    setMav2AdminFirmwareFilter
  ] = useState<
    'ALL' | 'OTA' | 'BOOTSTRAP'
  >('ALL')

  const [
    mav2FirmwareVersion,
    setMav2FirmwareVersion
  ] = useState('')

  const [
    mav2FirmwareFile,
    setMav2FirmwareFile
  ] = useState<File | null>(null)

  const [
    mav2AdminAction,
    setMav2AdminAction
  ] = useState('')

  const [
    mav2QuickRefresh,
    setMav2QuickRefresh
  ] = useState<{
    assetId: number
    deviceId: string
    receivedAt: string | null
  } | null>(null)

  const [
    notificationsOpen,
    setNotificationsOpen
  ] = useState(false)

  const [
    helpOpen,
    setHelpOpen
  ] = useState(false)

  const [
    showOnline,
    setShowOnline
  ] = useState(true)

  const [
    showDelayed,
    setShowDelayed
  ] = useState(true)

  const [
    showOffline,
    setShowOffline
  ] = useState(true)

  useEffect(() => {
    const timer =
      setInterval(() => {
        setNow(Date.now())
      }, 5000)

    return () =>
      clearInterval(timer)
  }, [])

  // =====================================================
  // TELEMETRY
  // =====================================================

  const telemetryControllerRef = useRef<AbortController | null>(null)
  const fleetControllerRef = useRef<AbortController | null>(null)
  const historyRequestRef = useRef(0)

  // Clear every device-specific view immediately when the user changes asset.
  useEffect(() => {
    telemetryControllerRef.current?.abort()
    historyRequestRef.current += 1
    setHistoryLoading(false)
    setHistoryError('')
    setTelemetry(null)
    setRoutePoints([])
    setLiveRoadSegments([])
    setHistoryPoints([])
    setHistoryRoadTracks([])
    liveRoadProcessedRef.current = null
    setDetailsOpen(false)
    setHistoryOpen(false)
  }, [selectedDeviceId])

  const loadTelemetry = useCallback(async () => {
    telemetryControllerRef.current?.abort()
    const controller = new AbortController()
    telemetryControllerRef.current = controller
    const token = localStorage.getItem('maverick_token')
    if (!token) { setIsLoggedIn(false); return }
    if (!selectedDeviceId) { setTelemetry(null); return }
    try {
      const res = await fetch(
        `${API_BASE}/api/telemetry/latest?deviceId=${encodeURIComponent(selectedDeviceId)}`,
        { headers: { Authorization: `Bearer ${token}` }, signal: controller.signal }
      )
      const data = await res.json()
      if (controller.signal.aborted || telemetryControllerRef.current !== controller) return
      if (res.status === 401) { handleLogout(); return }
      if (res.ok && data.ok && data.telemetry?.deviceId === selectedDeviceId) {
        setTelemetry(data.telemetry)
        setApiStatus('online')
      } else if (res.status === 404) {
        setTelemetry(null)
        setApiStatus('online')
      } else {
        // A failed refresh must not erase the last known location or readings.
        setApiStatus('offline')
      }
    } catch {
      if (!controller.signal.aborted && telemetryControllerRef.current === controller) {
        setApiStatus('offline')
      }
    } finally {
      if (telemetryControllerRef.current === controller) telemetryControllerRef.current = null
    }
  }, [selectedDeviceId])

  useEffect(() => {
    if (!selectedDeviceId || !isLoggedIn) return
    loadTelemetry()
    const interval = window.setInterval(() => {
      // Skip overlapping polls on a slow connection.
      if (telemetryControllerRef.current?.signal.aborted !== false) loadTelemetry()
    }, 5000)
    return () => {
      window.clearInterval(interval)
      telemetryControllerRef.current?.abort()
    }
  }, [selectedDeviceId, isLoggedIn, loadTelemetry])

  useEffect(() => {
    if (!mav2QuickRefresh) {
      return
    }

    const currentReceivedAt =
      telemetry?.deviceId ===
        mav2QuickRefresh.deviceId
        ? telemetry?.receivedAt ??
          null
        : null

    if (
      currentReceivedAt &&
      currentReceivedAt !==
        mav2QuickRefresh.receivedAt
    ) {
      setMav2QuickRefresh(null)
      return
    }

    const timeout =
      window.setTimeout(
        () =>
          setMav2QuickRefresh(
            null
          ),
        75000
      )

    return () =>
      window.clearTimeout(timeout)
  }, [
    mav2QuickRefresh,
    telemetry?.deviceId,
    telemetry?.receivedAt
  ])


  // =====================================================
  // LIVE ROUTE FOR THIS BROWSER SESSION
  // =====================================================
  // Every fresh valid GPS position is appended once.
  // This gives us a live breadcrumb trail immediately,
  // without requiring a historical endpoint yet.

  useEffect(() => {
    if (
      !telemetry?.hasCurrentGps ||
      telemetry?.latitude == null ||
      telemetry?.longitude == null
    ) {
      return
    }

    const timestamp =
      telemetry.locationReceivedAt ||
      telemetry.recordedAt ||
      telemetry.receivedAt

    if (!timestamp) {
      return
    }

    const nextPoint: RoutePoint = {
      latitude: Number(telemetry.latitude),
      longitude: Number(telemetry.longitude),
      timestamp: String(timestamp)
    }

    setRoutePoints((current) => {
      const last =
        current[current.length - 1]

      if (
        last?.timestamp ===
        nextPoint.timestamp
      ) {
        return current
      }

      const next = [
        ...current,
        nextPoint
      ]

      return next.slice(-300)
    })
  }, [telemetry])

  const loadAssets =
    useCallback(
      async () => {
        const token =
          localStorage.getItem(
            'maverick_token'
          )

        if (!token) {
          return
        }

        try {
          const res =
            await fetch(
              `${API_BASE}/api/assets`,
              {
                headers: {
                  Authorization:
                    `Bearer ${token}`
                }
              }
            )

          const data =
            await res.json()

          if (res.status === 401) {
            localStorage.removeItem(
              'maverick_token'
            )
            localStorage.removeItem(
              'maverick_user'
            )
            setCurrentUser(null)
            setAssets([])
            setIsLoggedIn(false)
            return
          }

          if (res.ok && data.ok) {
            setAssets(
              data.assets || []
            )
          }
        } catch (error) {
          console.error(
            'Unable to load assets:',
            error
          )
        }
      },
      []
    )

  useEffect(() => {
    if (!isLoggedIn) {
      return
    }

    loadAssets()
  }, [
    isLoggedIn,
    loadAssets
  ])

  // =====================================================
  // FLEET TELEMETRY
  // =====================================================
  // Fleet view needs the latest reading for every asset,
  // not only the currently selected trailer.

  const loadFleetTelemetry = useCallback(async () => {
    fleetControllerRef.current?.abort()
    const controller = new AbortController()
    fleetControllerRef.current = controller
    const token = localStorage.getItem('maverick_token')
    if (!token) return
    try {
      const res = await fetch(`${API_BASE}/api/telemetry/fleet`, {
        headers: { Authorization: `Bearer ${token}` },
        signal: controller.signal
      })
      const data = await res.json()
      if (controller.signal.aborted || fleetControllerRef.current !== controller) return
      if (res.status === 401) { handleLogout(); return }
      if (!res.ok || !data.ok) throw new Error('Unable to load fleet telemetry')
      setFleetTelemetry(data.telemetry || {})
      setApiStatus('online')
    } catch {
      if (!controller.signal.aborted && fleetControllerRef.current === controller) {
        setApiStatus('offline')
      }
    } finally {
      if (fleetControllerRef.current === controller) fleetControllerRef.current = null
    }
  }, [])

  useEffect(() => {
    if (!isLoggedIn) { setFleetTelemetry({}); return }
    loadFleetTelemetry()
    const interval = window.setInterval(() => {
      if (!fleetControllerRef.current) loadFleetTelemetry()
    }, 5000)
    return () => {
      window.clearInterval(interval)
      fleetControllerRef.current?.abort()
    }
  }, [isLoggedIn, assets, loadFleetTelemetry])


  // =====================================================
  // DISPATCH / OPERATIONS
  // =====================================================

  const dispatchStatusLabel = (
    status: DispatchStatus
  ) =>
    status === 'ASSIGNED'
      ? 'Assigned'
      : status === 'EN_ROUTE_TO_PICKUP'
        ? 'En Route to Pickup'
        : status === 'AT_PICKUP'
          ? 'At Pickup'
          : status === 'LOADED'
            ? 'Loaded'
            : status === 'IN_TRANSIT'
              ? 'In Transit'
              : status === 'AT_DELIVERY'
                ? 'At Delivery'
                : status === 'DELIVERED'
                  ? 'Delivered'
                  : 'Cancelled'

  const dispatchStatusOptions:
    DispatchStatus[] = [
      'ASSIGNED',
      'EN_ROUTE_TO_PICKUP',
      'AT_PICKUP',
      'LOADED',
      'IN_TRANSIT',
      'AT_DELIVERY',
      'DELIVERED',
      'CANCELLED'
    ]

  const dispatchProgressRank = (
    status: DispatchStatus
  ) => {
    const order: Record<DispatchStatus, number> = {
      ASSIGNED: 0,
      EN_ROUTE_TO_PICKUP: 1,
      AT_PICKUP: 2,
      LOADED: 3,
      IN_TRANSIT: 4,
      AT_DELIVERY: 5,
      DELIVERED: 6,
      CANCELLED: 7
    }

    return order[status] ?? 0
  }

  const loadDispatches =
    useCallback(
      async () => {
        const token =
          localStorage.getItem(
            'maverick_token'
          )

        if (!token) {
          return
        }

        setDispatchLoading(true)
        setDispatchError('')

        try {
          const res =
            await fetch(
              `${API_BASE}/api/dispatches`,
              {
                headers: {
                  Authorization:
                    `Bearer ${token}`
                }
              }
            )

          const data =
            await res.json()

          if (res.status === 401) {
            handleLogout()
            return
          }

          if (!res.ok || !data.ok) {
            setDispatchError(
              data.message ||
              'Unable to load dispatches.'
            )
            return
          }

          setDispatches(
            data.dispatches || []
          )
        } catch {
          setDispatchError(
            'Unable to connect to MAVTRACK.'
          )
        } finally {
          setDispatchLoading(false)
        }
      },
      []
    )

  useEffect(() => {
    if (!isLoggedIn) {
      return
    }

    loadDispatches()

    const interval =
      setInterval(
        loadDispatches,
        15000
      )

    return () =>
      clearInterval(interval)
  }, [
    isLoggedIn,
    loadDispatches
  ])

  const loadDrivers =
    useCallback(
      async () => {
        const token =
          localStorage.getItem(
            'maverick_token'
          )

        if (!token) {
          return
        }

        try {
          const response =
            await fetch(
              `${API_BASE}/api/drivers`,
              {
                headers: {
                  Authorization:
                    `Bearer ${token}`
                }
              }
            )

          const payload =
            await response.json()

          if (
            response.ok &&
            payload.ok
          ) {
            setDrivers(
              payload.drivers || []
            )
          }
        } catch {
          // Driver list is optional for the load screen.
        }
      },
      []
    )

  useEffect(() => {
    if (!isLoggedIn) {
      return
    }

    loadDrivers()
  }, [
    isLoggedIn,
    loadDrivers
  ])


  const loadManagedDrivers =
    useCallback(
      async () => {
        const token =
          localStorage.getItem(
            'maverick_token'
          )

        if (!token) {
          return
        }

        setDriverManagerLoading(true)
        setDriverManagerError('')

        try {
          const response =
            await fetch(
              `${API_BASE}/api/drivers`,
              {
                headers: {
                  Authorization:
                    `Bearer ${token}`
                }
              }
            )

          const payload =
            await response.json()

          if (!response.ok || !payload.ok) {
            setDriverManagerError(
              payload.message ||
              'Unable to load driver accounts.'
            )
            return
          }

          setManagedDrivers(
            payload.drivers || []
          )
        } catch {
          setDriverManagerError(
            'Unable to connect to MAVTRACK.'
          )
        } finally {
          setDriverManagerLoading(false)
        }
      },
      []
    )

  useEffect(() => {
    if (
      !isLoggedIn ||
      activeView !== 'drivers'
    ) {
      return
    }

    void loadManagedDrivers()
  }, [
    isLoggedIn,
    activeView,
    loadManagedDrivers
  ])

  const blankDriverForm = () => ({
    firstName: '',
    lastName: '',
    email: '',
    password: '',
    phone: '',
    currentTruckNumber: '',
    physicalTruckNumber: '',
    licenseNumber: '',
    licenseState: '',
    currentTrailerNumber: '',
    currentTrailerLicense: ''
  })

  const openCreateDriver = () => {
    setEditingDriverId(null)
    setDriverManagerError('')
    setDriverForm(blankDriverForm())
    setDriverModalOpen(true)
  }

  const openEditDriver = (
    driver: DriverRecord
  ) => {
    setEditingDriverId(driver.id)
    setDriverManagerError('')
    setDriverForm({
      firstName:
        driver.profile?.firstName || '',
      lastName:
        driver.profile?.lastName || '',
      email:
        driver.email || '',
      password: '',
      phone:
        driver.profile?.phone || '',
      currentTruckNumber:
        driver.profile?.currentTruckNumber || '',
      physicalTruckNumber:
        driver.profile?.physicalTruckNumber || '',
      licenseNumber:
        driver.profile?.licenseNumber || '',
      licenseState:
        driver.profile?.licenseState || '',
      currentTrailerNumber:
        driver.profile?.currentTrailerNumber || '',
      currentTrailerLicense:
        driver.profile?.currentTrailerLicense || ''
    })
    setDriverModalOpen(true)
  }

  const saveDriverAccount =
    async () => {
      const token =
        localStorage.getItem(
          'maverick_token'
        )

      if (!token) {
        return
      }

      if (
        !driverForm.firstName.trim() ||
        !driverForm.lastName.trim() ||
        !driverForm.email.trim()
      ) {
        setDriverManagerError(
          'First name, last name and email are required.'
        )
        return
      }

      if (
        editingDriverId == null &&
        driverForm.password.length < 8
      ) {
        setDriverManagerError(
          'New drivers need a password of at least 8 characters.'
        )
        return
      }

      setDriverSaving(true)
      setDriverManagerError('')

      try {
        const isEditing =
          editingDriverId != null

        const body: Record<string, unknown> = {
          firstName:
            driverForm.firstName.trim(),
          lastName:
            driverForm.lastName.trim(),
          email:
            driverForm.email.trim().toLowerCase(),
          phone:
            formatDispatchPhone(
              driverForm.phone
            ),
          currentTruckNumber:
            driverForm.currentTruckNumber
              .trim()
              .toUpperCase() || null,
          physicalTruckNumber:
            driverForm.physicalTruckNumber
              .trim()
              .toUpperCase() || null,
          licenseNumber:
            driverForm.licenseNumber.trim(),
          licenseState:
            driverForm.licenseState
              .trim()
              .toUpperCase(),
          currentTrailerNumber:
            driverForm.currentTrailerNumber
              .trim(),
          currentTrailerLicense:
            driverForm.currentTrailerLicense
              .trim()
        }

        if (
          driverForm.password.trim()
        ) {
          body.password =
            driverForm.password
        }

        const response =
          await fetch(
            isEditing
              ? `${API_BASE}/api/drivers/${editingDriverId}`
              : `${API_BASE}/api/drivers`,
            {
              method:
                isEditing
                  ? 'PATCH'
                  : 'POST',
              headers: {
                'Content-Type':
                  'application/json',
                Authorization:
                  `Bearer ${token}`
              },
              body:
                JSON.stringify(body)
            }
          )

        const payload =
          await response.json()

        if (!response.ok || !payload.ok) {
          setDriverManagerError(
            payload.message ||
            'Unable to save driver.'
          )
          return
        }

        setDriverModalOpen(false)
        setEditingDriverId(null)
        setDriverForm(blankDriverForm())

        await Promise.all([
          loadManagedDrivers(),
          loadDrivers(),
          loadAssets()
        ])
      } catch {
        setDriverManagerError(
          'Unable to connect to MAVTRACK.'
        )
      } finally {
        setDriverSaving(false)
      }
    }

  const setDriverActiveState =
    async (
      driver: DriverRecord,
      active: boolean
    ) => {
      const token =
        localStorage.getItem(
          'maverick_token'
        )

      if (!token) {
        return
      }

      if (
        !window.confirm(
          active
            ? `Reactivate ${driver.name}?`
            : `Disable ${driver.name}? The driver will no longer be able to sign in.`
        )
      ) {
        return
      }

      setDriverManagerError('')

      try {
        const response =
          await fetch(
            `${API_BASE}/api/drivers/${driver.id}`,
            {
              method: 'PATCH',
              headers: {
                'Content-Type':
                  'application/json',
                Authorization:
                  `Bearer ${token}`
              },
              body:
                JSON.stringify({
                  active
                })
            }
          )

        const payload =
          await response.json()

        if (!response.ok || !payload.ok) {
          setDriverManagerError(
            payload.message ||
            'Unable to update driver.'
          )
          return
        }

        await Promise.all([
          loadManagedDrivers(),
          loadDrivers()
        ])
      } catch {
        setDriverManagerError(
          'Unable to connect to MAVTRACK.'
        )
      }
    }


  const loadBackendNotifications =
    useCallback(
      async () => {
        const token =
          localStorage.getItem(
            'maverick_token'
          )

        if (!token) {
          return
        }

        try {
          const response =
            await fetch(
              `${API_BASE}/api/notifications`,
              {
                headers: {
                  Authorization:
                    `Bearer ${token}`
                }
              }
            )

          const payload =
            await response.json()

          if (
            response.ok &&
            payload.ok
          ) {
            setBackendNotifications(
              payload.notifications ||
              []
            )
          }
        } catch {
          // Keep the dashboard usable if the
          // notification service is temporarily unavailable.
        }
      },
      []
    )

  useEffect(() => {
    if (!isLoggedIn) {
      return
    }

    loadBackendNotifications()

    const interval =
      setInterval(
        loadBackendNotifications,
        15000
      )

    return () =>
      clearInterval(interval)
  }, [
    isLoggedIn,
    loadBackendNotifications
  ])

  const openShareDispatch = async (
    dispatch: DispatchRecord
  ) => {
    setShareDispatchId(
      dispatch.id
    )
    setShareDispatchLoadNumber(
      dispatch.loadNumber
    )
    setShareDispatchError('')
    setShareExisting(
      dispatch.shares || []
    )
    setShareDispatchForm({
      customerName: '',
      customerEmail: '',
      expirationDays: '7',
      allowLocation: true,
      allowTemperature: true,
      allowDriverInfo: true,
      allowEta: true
    })
    setShareDispatchOpen(true)

    // Always reload persisted share links from the backend when the modal
    // opens. Dispatch list responses may not contain the full share URL,
    // while this endpoint returns every saved link with trackingUrl.
    const token =
      localStorage.getItem(
        'maverick_token'
      )

    if (!token) {
      return
    }

    try {
      const response =
        await fetch(
          `${API_BASE}/api/dispatches/${dispatch.id}/shares`,
          {
            headers: {
              Authorization:
                `Bearer ${token}`
            }
          }
        )

      const payload =
        await response.json()

      if (
        response.ok &&
        payload.ok
      ) {
        const persistedShares =
          Array.isArray(payload.shares)
            ? payload.shares
            : []

        setShareExisting(
          persistedShares
        )

      }
    } catch {
      // Keep any share data already present on the dispatch. Creating a new
      // link still remains available even if this refresh temporarily fails.
    }
  }

  const createDispatchShare =
    async () => {
      const token =
        localStorage.getItem(
          'maverick_token'
        )

      if (
        !token ||
        shareDispatchId == null
      ) {
        setShareDispatchError(
          'Session or load information is unavailable.'
        )
        return
      }

      if (
        !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(
          shareDispatchForm.customerEmail.trim()
        )
      ) {
        setShareDispatchError(
          'Enter a valid customer email.'
        )
        return
      }

      setShareDispatchSaving(true)
      setShareDispatchError('')

      try {
        const response =
          await fetch(
            `${API_BASE}/api/dispatches/${shareDispatchId}/share`,
            {
              method: 'POST',
              headers: {
                'Content-Type':
                  'application/json',
                Authorization:
                  `Bearer ${token}`
              },
              body: JSON.stringify({
                customerName:
                  shareDispatchForm.customerName,
                customerEmail:
                  shareDispatchForm.customerEmail,
                expirationDays:
                  Number(
                    shareDispatchForm.expirationDays
                  ),
                allowLocation:
                  shareDispatchForm.allowLocation,
                allowTemperature:
                  shareDispatchForm.allowTemperature,
                allowDriverInfo:
                  shareDispatchForm.allowDriverInfo,
                allowEta:
                  shareDispatchForm.allowEta
              })
            }
          )

        const payload =
          await response.json()

        if (
          !response.ok ||
          !payload.ok
        ) {
          setShareDispatchError(
            payload.message ||
            'Unable to share this load.'
          )
          return
        }

        setShareExisting(
          (current) => [
            payload.share,
            ...current
          ]
        )

        await Promise.all([
          loadDispatches(),
          loadBackendNotifications()
        ])
      } catch {
        setShareDispatchError(
          'Unable to connect to MAVTRACK.'
        )
      } finally {
        setShareDispatchSaving(false)
      }
    }

  const revokeDispatchShare =
    async (
      shareId: number
    ) => {
      const token =
        localStorage.getItem(
          'maverick_token'
        )

      if (
        !token ||
        shareDispatchId == null
      ) {
        return
      }

      setShareDispatchSaving(true)
      setShareDispatchError('')

      try {
        const response =
          await fetch(
            `${API_BASE}/api/dispatches/${shareDispatchId}/shares/${shareId}`,
            {
              method: 'DELETE',
              headers: {
                Authorization:
                  `Bearer ${token}`
              }
            }
          )

        const payload =
          await response.json()

        if (
          !response.ok ||
          !payload.ok
        ) {
          setShareDispatchError(
            payload.message ||
            'Unable to revoke this link.'
          )
          return
        }

        setShareExisting(
          (current) =>
            current.map(
              (share) =>
                share.id === shareId
                  ? {
                      ...share,
                      revokedAt:
                        payload.share
                          .revokedAt
                    }
                  : share
            )
        )

        await loadDispatches()
      } catch {
        setShareDispatchError(
          'Unable to connect to MAVTRACK.'
        )
      } finally {
        setShareDispatchSaving(false)
      }
    }

  const createExtraDispatchStop = (
    type: 'PICKUP' | 'DROP',
    pairNumber: number
  ): ExtraDispatchStop => ({
    key:
      `${Date.now()}-${Math.random()
        .toString(16)
        .slice(2)}-${type}`,
    pairNumber,
    type,
    customerCode: '',
    name: '',
    address: '',
    phone: '',
    latitude: null,
    longitude: null,
    reference: '',
    scheduledAt: ''
  })

  const addDispatchStop = (
    current: ExtraDispatchStop[],
    type: 'PICKUP' | 'DROP'
  ) => {
    const highestNumber =
      current
        .filter((stop) => stop.type === type)
        .reduce(
          (max, stop) =>
            Math.max(max, stop.pairNumber || 1),
          1
        )

    return [
      ...current,
      createExtraDispatchStop(
        type,
        highestNumber + 1
      )
    ]
  }

  const buildStopsPayload = (
    form: typeof newDispatchForm,
    extras: ExtraDispatchStop[]
  ) => {
    const extraPickups =
      extras
        .filter((stop) => stop.type === 'PICKUP')
        .sort((a, b) => a.pairNumber - b.pairNumber)

    const extraDrops =
      extras
        .filter((stop) => stop.type === 'DROP')
        .sort((a, b) => a.pairNumber - b.pairNumber)

    const mapStop = (stop: ExtraDispatchStop) => ({
      pairNumber: stop.pairNumber,
      type: stop.type,
      customerCode: stop.customerCode,
      name: stop.name,
      address: stop.address,
      phone: stop.phone,
      latitude: stop.latitude,
      longitude: stop.longitude,
      reference: stop.reference,
      scheduledAt:
        stop.scheduledAt
          ? new Date(stop.scheduledAt).toISOString()
          : null
    })

    return [
      {
        pairNumber: 1,
        type: 'PICKUP',
        customerCode: form.pickupCustomerCode,
        name: form.pickupName,
        address: form.pickupAddress,
        phone: form.pickupPhone,
        latitude: form.pickupLatitude,
        longitude: form.pickupLongitude,
        reference: form.pickupReference,
        scheduledAt:
          form.pickupScheduledAt
            ? new Date(form.pickupScheduledAt).toISOString()
            : null
      },
      ...extraPickups.map(mapStop),
      {
        pairNumber: 1,
        type: 'DROP',
        customerCode: form.deliveryCustomerCode,
        name: form.deliveryName,
        address: form.deliveryAddress,
        phone: form.deliveryPhone,
        latitude: form.deliveryLatitude,
        longitude: form.deliveryLongitude,
        reference: form.deliveryReference,
        scheduledAt:
          form.deliveryScheduledAt
            ? new Date(form.deliveryScheduledAt).toISOString()
            : null
      },
      ...extraDrops.map(mapStop)
    ]
  }

  const readBrowserFileAsBase64 = (
    file: File
  ) =>
    new Promise<string>(
      (resolve, reject) => {
        const reader =
          new FileReader()

        reader.onload = () => {
          const result =
            String(
              reader.result || ''
            )

          const commaIndex =
            result.indexOf(',')

          resolve(
            commaIndex >= 0
              ? result.slice(
                  commaIndex + 1
                )
              : result
          )
        }

        reader.onerror = () =>
          reject(
            new Error(
              'Unable to read file'
            )
          )

        reader.readAsDataURL(
          file
        )
      }
    )

  const uploadDispatchDocument =
    async (
      dispatchId: number,
      file: File
    ) => {
      const token =
        localStorage.getItem(
          'maverick_token'
        )

      if (!token) {
        return
      }

      if (
        file.size >
        8 * 1024 * 1024
      ) {
        setDispatchError(
          'Documents must be 8 MB or smaller.'
        )
        return
      }

      setDocumentUploadingId(
        dispatchId
      )

      try {
        const dataBase64 =
          await readBrowserFileAsBase64(
            file
          )

        const response =
          await fetch(
            `${API_BASE}/api/dispatches/${dispatchId}/documents`,
            {
              method: 'POST',
              headers: {
                'Content-Type':
                  'application/json',
                Authorization:
                  `Bearer ${token}`
              },
              body: JSON.stringify({
                originalName:
                  file.name,
                mimeType:
                  file.type ||
                  'application/octet-stream',
                category:
                  file.type.startsWith(
                    'image/'
                  )
                    ? 'PHOTO'
                    : 'DOCUMENT',
                dataBase64,
                customerVisible:
                  true
              })
            }
          )

        const payload =
          await response.json()

        if (
          !response.ok ||
          !payload.ok
        ) {
          setDispatchError(
            payload.message ||
            'Unable to upload document.'
          )
          return
        }

        await loadDispatches()
      } catch {
        setDispatchError(
          'Unable to upload document.'
        )
      } finally {
        setDocumentUploadingId(
          null
        )
      }
    }

  const [ownerEmailBusy, setOwnerEmailBusy] = useState<number | null>(null)
  const sendOwnerEmail = async (dispatchId: number) => {
    const token = localStorage.getItem('maverick_token')
    if (!token) return
    setOwnerEmailBusy(dispatchId)
    setDispatchError('')
    try {
      const response = await fetch(API_BASE + '/api/dispatches/' + dispatchId + '/owner-authorization', {
        method: 'POST', headers: { Authorization: 'Bearer ' + token }
      })
      const payload = await response.json()
      if (!response.ok || !payload.ok) throw new Error(payload.message || 'Unable to send owner email.')
      await loadDispatches()
      window.alert('Owner authorization email sent. The driver can accept only after the owner signs.')
    } catch (error) {
      setDispatchError(error instanceof Error ? error.message : 'Unable to send owner email.')
    } finally { setOwnerEmailBusy(null) }
  }

  const openLoadDocumentPacket =
    (dispatchId: number) => {
      window.open(
        `/packet/${dispatchId}`,
        '_blank',
        'noopener,noreferrer'
      )
    }

  const openDispatchDocument =
    async (
      dispatchId: number,
      documentId: number,
      fileName: string
    ) => {
      const token =
        localStorage.getItem(
          'maverick_token'
        )

      if (!token) {
        return
      }

      try {
        const response =
          await fetch(
            `${API_BASE}/api/dispatches/${dispatchId}/documents/${documentId}/file`,
            {
              headers: {
                Authorization:
                  `Bearer ${token}`
              }
            }
          )

        if (!response.ok) {
          throw new Error(
            'Unable to open document'
          )
        }

        const blob =
          await response.blob()

        const url =
          URL.createObjectURL(
            blob
          )

        window.open(
          url,
          '_blank',
          'noopener,noreferrer'
        )

        window.setTimeout(
          () =>
            URL.revokeObjectURL(
              url
            ),
          60_000
        )
      } catch {
        setDispatchError(
          `Unable to open ${fileName}.`
        )
      }
    }

  const resetNewDispatchForm = () => {
    setNewStopPairs([])
    setNewDispatchAssetGroup('all')
    setNewDispatchForm({
      loadNumber: generateAutomaticLoadNumber(dispatches),
      dispatcherName: currentUser?.name || currentUser?.email || '',
      dispatcherPhone: formatDispatchPhone(currentUser?.phone || ''),
      poNumber: '',
      bolNumber: '',
      referenceNumber: '',
      driverId: '',
      manualDriverName: '',
      assetId: '',
      truckNumber: '',
      trailerNumber: '',
      trailerLicense: '',
      carrierName: '',
      lessorName: '',
      authorizedSignerEmail: '',
      pickupCustomerCode: '',
      pickupName: '',
      pickupAddress: '',
      pickupPhone: '',
      pickupLatitude: null,
      pickupLongitude: null,
      pickupReference: '',
      pickupScheduledAt: '',
      deliveryCustomerCode: '',
      deliveryName: '',
      deliveryAddress: '',
      deliveryPhone: '',
      deliveryLatitude: null,
      deliveryLongitude: null,
      deliveryReference: '',
      deliveryScheduledAt: '',
      commodity: '',
      units: '',
      weightLbs: '',
      miles: '',
      carrierPay: '',
      rateType: '',
      temperatureSetpointF: '',
      temperatureMinF: '',
      temperatureMaxF: '',
      driverInstructions: '',
      termsAndAgreement: '',
      notes: ''
    })
  }

  const createDispatch =
    async () => {
      const token =
        localStorage.getItem(
          'maverick_token'
        )

      if (!token) {
        return
      }

      const toCelsius = (
        value: string
      ) => {
        if (!value.trim()) {
          return null
        }

        const fahrenheit =
          Number(value)

        return Number.isFinite(fahrenheit)
          ? (fahrenheit - 32) * 5 / 9
          : null
      }

      if (
        !newDispatchForm.loadNumber.trim() ||
        !newDispatchForm.pickupName.trim() ||
        !newDispatchForm.pickupAddress.trim() ||
        !newDispatchForm.deliveryName.trim() ||
        !newDispatchForm.deliveryAddress.trim()
      ) {
        setDispatchError(
          'Load number, pickup and delivery are required.'
        )
        return
      }

      const authorizedSignerEmail =
        newDispatchForm.authorizedSignerEmail
          .trim()
          .toLowerCase()

      if (
        !authorizedSignerEmail ||
        !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(
          authorizedSignerEmail
        )
      ) {
        setDispatchError(
          'Owner / authorized signer email is required.'
        )
        return
      }

      const newAsset =
        assets.find((asset) =>
          String(asset.id) === newDispatchForm.assetId
        )

      if (
        newAsset &&
        trackingSourceCode(newAsset) !== 'PHONE' &&
        !newDispatchForm.manualDriverName.trim()
      ) {
        setDispatchError(
          'Driver name is required for MAV2 assets.'
        )
        return
      }

      setNewDispatchSaving(true)
      setDispatchError('')

      try {
        const res =
          await fetch(
            `${API_BASE}/api/dispatches`,
            {
              method: 'POST',
              headers: {
                'Content-Type':
                  'application/json',
                Authorization:
                  `Bearer ${token}`
              },
              body: JSON.stringify({
                loadNumber:
                  newDispatchForm.loadNumber,
                assetId:
                  newDispatchForm.assetId
                    ? Number(
                        newDispatchForm.assetId
                      )
                    : null,
                pickupCustomerCode:
                  newDispatchForm.pickupCustomerCode,
                pickupName:
                  newDispatchForm.pickupName,
                pickupAddress:
                  newDispatchForm.pickupAddress,
                pickupLatitude:
                  newDispatchForm.pickupLatitude,
                pickupLongitude:
                  newDispatchForm.pickupLongitude,
                pickupScheduledAt:
                  newDispatchForm.pickupScheduledAt
                    ? new Date(
                        newDispatchForm.pickupScheduledAt
                      ).toISOString()
                    : null,
                deliveryCustomerCode:
                  newDispatchForm.deliveryCustomerCode,
                deliveryName:
                  newDispatchForm.deliveryName,
                deliveryAddress:
                  newDispatchForm.deliveryAddress,
                deliveryLatitude:
                  newDispatchForm.deliveryLatitude,
                deliveryLongitude:
                  newDispatchForm.deliveryLongitude,
                deliveryScheduledAt:
                  newDispatchForm.deliveryScheduledAt
                    ? new Date(
                        newDispatchForm.deliveryScheduledAt
                      ).toISOString()
                    : null,
                commodity:
                  newDispatchForm.commodity,
                referenceNumber:
                  newDispatchForm.referenceNumber,
                dispatcherName:
                  newDispatchForm.dispatcherName,
                dispatcherPhone:
                  newDispatchForm.dispatcherPhone,
                poNumber:
                  newDispatchForm.poNumber,
                bolNumber:
                  newDispatchForm.bolNumber,
                driverId:
                  newDispatchForm.driverId
                    ? Number(newDispatchForm.driverId)
                    : null,
                manualDriverName:
                  newDispatchForm.manualDriverName,
                truckNumber:
                  newDispatchForm.truckNumber,
                trailerNumber:
                  newDispatchForm.trailerNumber,
                trailerLicense:
                  newDispatchForm.trailerLicense,
                carrierName:
                  newDispatchForm.carrierName,
                lessorName:
                  newDispatchForm.lessorName,
                authorizedSignerEmail,
                pickupPhone:
                  newDispatchForm.pickupPhone,
                pickupReference:
                  newDispatchForm.pickupReference,
                deliveryPhone:
                  newDispatchForm.deliveryPhone,
                deliveryReference:
                  newDispatchForm.deliveryReference,
                units:
                  newDispatchForm.units.trim()
                    ? Number(newDispatchForm.units)
                    : null,
                weightLbs:
                  newDispatchForm.weightLbs.trim()
                    ? Number(newDispatchForm.weightLbs)
                    : null,
                miles:
                  newDispatchForm.miles.trim()
                    ? Number(newDispatchForm.miles)
                    : null,
                carrierPay:
                  newDispatchForm.carrierPay.trim()
                    ? Number(newDispatchForm.carrierPay)
                    : null,
                rateType:
                  newDispatchForm.rateType,
                driverInstructions:
                  newDispatchForm.driverInstructions,
                termsAndAgreement:
                  newDispatchForm.termsAndAgreement,
                temperatureSetpointC:
                  toCelsius(
                    newDispatchForm.temperatureSetpointF
                  ),
                temperatureMinC:
                  toCelsius(
                    newDispatchForm.temperatureMinF
                  ),
                temperatureMaxC:
                  toCelsius(
                    newDispatchForm.temperatureMaxF
                  ),
                stops:
                  buildStopsPayload(
                    newDispatchForm,
                    newStopPairs
                  ),
                notes:
                  newDispatchForm.notes
              })
            }
          )

        const data =
          await res.json()

        if (!res.ok || !data.ok) {
          setDispatchError(
            data.message ||
            'Unable to create dispatch.'
          )
          return
        }

        setNewDispatchOpen(false)
        resetNewDispatchForm()
        await loadDispatches()
        if (data.warning) setDispatchError(data.warning)
      } catch {
        setDispatchError(
          'Unable to connect to MAVTRACK.'
        )
      } finally {
        setNewDispatchSaving(false)
      }
    }

  const toDateTimeLocalValue = (
    value?: string | null
  ) => {
    if (!value) {
      return ''
    }

    const date =
      new Date(value)

    if (
      Number.isNaN(
        date.getTime()
      )
    ) {
      return ''
    }

    const pad = (
      number: number
    ) =>
      String(number).padStart(
        2,
        '0'
      )

    return (
      `${date.getFullYear()}-` +
      `${pad(
        date.getMonth() + 1
      )}-` +
      `${pad(
        date.getDate()
      )}T` +
      `${pad(
        date.getHours()
      )}:` +
      `${pad(
        date.getMinutes()
      )}`
    )
  }

  const openEditDispatch = (
    dispatch: DispatchRecord
  ) => {
    setDispatchError('')
    setEditingDispatchId(
      dispatch.id
    )

    const sortedStops =
      [...(
        dispatch.stops || []
      )].sort(
        (a, b) =>
          a.sequence -
          b.sequence
      )

    const primaryPickupStop =
      sortedStops.find(
        (stop) =>
          stop.type === 'PICKUP' &&
          Number(stop.pairNumber || 1) === 1
      ) ||
      sortedStops.find(
        (stop) => stop.type === 'PICKUP'
      )

    const primaryDropStop =
      sortedStops.find(
        (stop) =>
          stop.type === 'DROP' &&
          Number(stop.pairNumber || 1) === 1
      ) ||
      sortedStops.find(
        (stop) => stop.type === 'DROP'
      )

    setEditDispatchForm({
      loadNumber:
        dispatch.loadNumber || '',
      dispatcherName:
        dispatch.dispatcherName || '',
      dispatcherPhone:
        dispatch.dispatcherPhone || '',
      poNumber:
        dispatch.poNumber || '',
      bolNumber:
        dispatch.bolNumber || '',
      referenceNumber:
        dispatch.referenceNumber || '',
      driverId:
        dispatch.driverId != null
          ? String(dispatch.driverId)
          : '',
      manualDriverName:
        dispatch.manualDriverName || '',
      assetId:
        dispatch.asset?.id != null
          ? String(
              dispatch.asset.id
            )
          : '',
      truckNumber:
        dispatch.truckNumber || '',
      trailerNumber:
        dispatch.trailerNumber || '',
      trailerLicense:
        dispatch.trailerLicense || '',
      carrierName:
        dispatch.carrierName || '',
      lessorName:
        dispatch.lessorName || '',
      authorizedSignerEmail:
        dispatch.authorizedSignerEmail || '',
      pickupCustomerCode:
        primaryPickupStop?.customerCode || '',
      pickupName:
        dispatch.pickupName || '',
      pickupAddress:
        dispatch.pickupAddress || '',
      pickupPhone:
        dispatch.pickupPhone || '',
      pickupLatitude:
        primaryPickupStop?.latitude ?? null,
      pickupLongitude:
        primaryPickupStop?.longitude ?? null,
      pickupReference:
        dispatch.pickupReference || '',
      pickupScheduledAt:
        toDateTimeLocalValue(
          dispatch.pickupScheduledAt
        ),
      deliveryCustomerCode:
        primaryDropStop?.customerCode || '',
      deliveryName:
        dispatch.deliveryName || '',
      deliveryAddress:
        dispatch.deliveryAddress || '',
      deliveryPhone:
        dispatch.deliveryPhone || '',
      deliveryLatitude:
        primaryDropStop?.latitude ?? null,
      deliveryLongitude:
        primaryDropStop?.longitude ?? null,
      deliveryReference:
        dispatch.deliveryReference || '',
      deliveryScheduledAt:
        toDateTimeLocalValue(
          dispatch.deliveryScheduledAt
        ),
      commodity:
        dispatch.commodity || '',
      units:
        dispatch.units != null
          ? String(dispatch.units)
          : '',
      weightLbs:
        dispatch.weightLbs != null
          ? String(dispatch.weightLbs)
          : '',
      miles:
        dispatch.miles != null
          ? String(dispatch.miles)
          : '',
      carrierPay:
        dispatch.carrierPay != null
          ? String(dispatch.carrierPay)
          : '',
      rateType:
        dispatch.rateType || '',
      driverInstructions:
        dispatch.driverInstructions || '',
      termsAndAgreement:
        dispatch.termsAndAgreement || '',
      temperatureSetpointF:
        dispatch.temperatureSetpointC != null
          ? celsiusToFahrenheit(
              Number(
                dispatch.temperatureSetpointC
              )
            ).toFixed(1)
          : '',
      temperatureMinF:
        dispatch.temperatureMinC != null
          ? celsiusToFahrenheit(
              Number(
                dispatch.temperatureMinC
              )
            ).toFixed(1)
          : '',
      temperatureMaxF:
        dispatch.temperatureMaxC != null
          ? celsiusToFahrenheit(
              Number(
                dispatch.temperatureMaxC
              )
            ).toFixed(1)
          : '',
      notes:
        dispatch.notes || ''
    })

    const pairTypeCounts: Record<
      'PICKUP' | 'DROP',
      number
    > = {
      PICKUP: 0,
      DROP: 0
    }

    const normalizedStops =
      sortedStops.map(
        (stop) => {
          pairTypeCounts[stop.type] += 1

          return {
            key:
              String(
                stop.id ??
                `${stop.sequence}-${stop.type}`
              ),
            pairNumber:
              Number(
                stop.pairNumber ||
                pairTypeCounts[stop.type]
              ),
            type: stop.type,
            name: stop.name || '',
            address: stop.address || '',
            phone: formatDispatchPhone(stop.phone || ''),
            customerCode: stop.customerCode || '',
            latitude: stop.latitude ?? null,
            longitude: stop.longitude ?? null,
            reference: stop.reference || '',
            scheduledAt:
              stop.scheduledAt
                ? toDateTimeLocalValue(stop.scheduledAt)
                : ''
          }
        }
      )

    setEditStopPairs(
      normalizedStops.filter(
        (stop) => stop.pairNumber > 1
      )
    )

    setEditDispatchOpen(true)
  }

  const saveEditedDispatch =
    async () => {
      const token =
        localStorage.getItem(
          'maverick_token'
        )

      if (
        !token ||
        editingDispatchId == null
      ) {
        return
      }

      const toCelsius = (
        value: string
      ) => {
        if (!value.trim()) {
          return null
        }

        const fahrenheit =
          Number(value)

        return Number.isFinite(
          fahrenheit
        )
          ? (
              fahrenheit - 32
            ) * 5 / 9
          : null
      }

      if (
        !editDispatchForm.loadNumber.trim() ||
        !editDispatchForm.pickupName.trim() ||
        !editDispatchForm.pickupAddress.trim() ||
        !editDispatchForm.deliveryName.trim() ||
        !editDispatchForm.deliveryAddress.trim()
      ) {
        setDispatchError(
          'Load number, pickup and delivery are required.'
        )
        return
      }

      const authorizedSignerEmail =
        editDispatchForm.authorizedSignerEmail
          .trim()
          .toLowerCase()

      if (
        !authorizedSignerEmail ||
        !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(
          authorizedSignerEmail
        )
      ) {
        setDispatchError(
          'Owner / authorized signer email is required.'
        )
        return
      }

      const minF =
        editDispatchForm
          .temperatureMinF.trim()
          ? Number(
              editDispatchForm.temperatureMinF
            )
          : null

      const maxF =
        editDispatchForm
          .temperatureMaxF.trim()
          ? Number(
              editDispatchForm.temperatureMaxF
            )
          : null

      if (
        minF != null &&
        maxF != null &&
        (
          !Number.isFinite(minF) ||
          !Number.isFinite(maxF) ||
          minF >= maxF
        )
      ) {
        setDispatchError(
          'Minimum temperature must be lower than maximum temperature.'
        )
        return
      }

      setEditDispatchSaving(true)
      setDispatchError('')

      try {
        const res =
          await fetch(
            `${API_BASE}/api/dispatches/${editingDispatchId}`,
            {
              method: 'PATCH',
              headers: {
                'Content-Type':
                  'application/json',
                Authorization:
                  `Bearer ${token}`
              },
              body: JSON.stringify({
                loadNumber:
                  editDispatchForm.loadNumber,
                assetId:
                  editDispatchForm.assetId
                    ? Number(
                        editDispatchForm.assetId
                      )
                    : null,
                pickupCustomerCode:
                  editDispatchForm.pickupCustomerCode,
                pickupName:
                  editDispatchForm.pickupName,
                pickupAddress:
                  editDispatchForm.pickupAddress,
                pickupLatitude:
                  editDispatchForm.pickupLatitude,
                pickupLongitude:
                  editDispatchForm.pickupLongitude,
                pickupScheduledAt:
                  editDispatchForm.pickupScheduledAt
                    ? new Date(
                        editDispatchForm.pickupScheduledAt
                      ).toISOString()
                    : null,
                deliveryCustomerCode:
                  editDispatchForm.deliveryCustomerCode,
                deliveryName:
                  editDispatchForm.deliveryName,
                deliveryAddress:
                  editDispatchForm.deliveryAddress,
                deliveryLatitude:
                  editDispatchForm.deliveryLatitude,
                deliveryLongitude:
                  editDispatchForm.deliveryLongitude,
                deliveryScheduledAt:
                  editDispatchForm.deliveryScheduledAt
                    ? new Date(
                        editDispatchForm.deliveryScheduledAt
                      ).toISOString()
                    : null,
                commodity:
                  editDispatchForm.commodity,
                referenceNumber:
                  editDispatchForm.referenceNumber,
                dispatcherName:
                  editDispatchForm.dispatcherName,
                dispatcherPhone:
                  editDispatchForm.dispatcherPhone,
                poNumber:
                  editDispatchForm.poNumber,
                bolNumber:
                  editDispatchForm.bolNumber,
                driverId:
                  editDispatchForm.driverId
                    ? Number(editDispatchForm.driverId)
                    : null,
                manualDriverName:
                  editDispatchForm.manualDriverName,
                truckNumber:
                  editDispatchForm.truckNumber,
                trailerNumber:
                  editDispatchForm.trailerNumber,
                trailerLicense:
                  editDispatchForm.trailerLicense,
                carrierName:
                  editDispatchForm.carrierName,
                lessorName:
                  editDispatchForm.lessorName,
                authorizedSignerEmail,
                pickupPhone:
                  editDispatchForm.pickupPhone,
                pickupReference:
                  editDispatchForm.pickupReference,
                deliveryPhone:
                  editDispatchForm.deliveryPhone,
                deliveryReference:
                  editDispatchForm.deliveryReference,
                units:
                  editDispatchForm.units.trim()
                    ? Number(editDispatchForm.units)
                    : null,
                weightLbs:
                  editDispatchForm.weightLbs.trim()
                    ? Number(editDispatchForm.weightLbs)
                    : null,
                miles:
                  editDispatchForm.miles.trim()
                    ? Number(editDispatchForm.miles)
                    : null,
                carrierPay:
                  editDispatchForm.carrierPay.trim()
                    ? Number(editDispatchForm.carrierPay)
                    : null,
                rateType:
                  editDispatchForm.rateType,
                driverInstructions:
                  editDispatchForm.driverInstructions,
                termsAndAgreement:
                  editDispatchForm.termsAndAgreement,
                temperatureSetpointC:
                  toCelsius(
                    editDispatchForm.temperatureSetpointF
                  ),
                temperatureMinC:
                  toCelsius(
                    editDispatchForm.temperatureMinF
                  ),
                temperatureMaxC:
                  toCelsius(
                    editDispatchForm.temperatureMaxF
                  ),
                stops:
                  buildStopsPayload(
                    editDispatchForm,
                    editStopPairs
                  ),
                notes:
                  editDispatchForm.notes
              })
            }
          )

        const data =
          await res.json()

        if (!res.ok || !data.ok) {
          setDispatchError(
            data.message ||
            'Unable to update dispatch.'
          )
          return
        }

        setEditDispatchOpen(false)
        setEditingDispatchId(null)

        await loadDispatches()
        if (data.warning) setDispatchError(data.warning)
      } catch {
        setDispatchError(
          'Unable to connect to MAVTRACK.'
        )
      } finally {
        setEditDispatchSaving(false)
      }
    }

  const updateDispatchStatus =
    async (
      dispatchId: number,
      status: DispatchStatus
    ) => {
      const token =
        localStorage.getItem(
          'maverick_token'
        )

      if (!token) {
        return
      }

      setDispatchError('')

      try {
        const res =
          await fetch(
            `${API_BASE}/api/dispatches/${dispatchId}/status`,
            {
              method: 'POST',
              headers: {
                'Content-Type':
                  'application/json',
                Authorization:
                  `Bearer ${token}`
              },
              body: JSON.stringify({
                status
              })
            }
          )

        const data =
          await res.json()

        if (!res.ok || !data.ok) {
          setDispatchError(
            data.message ||
            'Unable to update dispatch status.'
          )
          return
        }

        setDispatches((current) =>
          current.map((item) =>
            item.id === dispatchId
              ? data.dispatch
              : item
          )
        )
      } catch {
        setDispatchError(
          'Unable to connect to MAVTRACK.'
        )
      }
    }


  const updateDispatchStopStatus =
    async (
      dispatchId: number,
      stopId: number,
      status: DispatchStopRecord['status']
    ) => {
      const token =
        localStorage.getItem(
          'maverick_token'
        )

      if (!token) {
        return
      }

      setDispatchError('')

      try {
        const res =
          await fetch(
            `${API_BASE}/api/dispatches/${dispatchId}/stops/${stopId}/status`,
            {
              method: 'POST',
              headers: {
                'Content-Type':
                  'application/json',
                Authorization:
                  `Bearer ${token}`
              },
              body: JSON.stringify({
                status
              })
            }
          )

        const data =
          await res.json()

        if (!res.ok || !data.ok) {
          setDispatchError(
            data.message ||
            'Unable to update stop status.'
          )
          return
        }

        setDispatches((current) =>
          current.map((item) =>
            item.id === dispatchId
              ? data.dispatch
              : item
          )
        )
      } catch {
        setDispatchError(
          'Unable to connect to MAVTRACK.'
        )
      }
    }

  const deleteHistoricalDispatch =
    async (
      dispatch: DispatchRecord
    ) => {
      if (
        dispatch.status !== 'DELIVERED' &&
        dispatch.status !== 'CANCELLED'
      ) {
        setDispatchError(
          'Only completed or cancelled loads can be deleted from history.'
        )
        return
      }

      const confirmed =
        window.confirm(
          `Delete load ${dispatch.loadNumber}?\n\nThis permanently removes the load from Load History and cannot be undone.`
        )

      if (!confirmed) {
        return
      }

      const token =
        localStorage.getItem(
          'maverick_token'
        )

      if (!token) {
        return
      }

      setDispatchError('')
      setDispatchDeletingId(
        dispatch.id
      )

      try {
        const response =
          await fetch(
            `${API_BASE}/api/dispatches/${dispatch.id}`,
            {
              method: 'DELETE',
              headers: {
                Authorization:
                  `Bearer ${token}`
              }
            }
          )

        const payload =
          await response.json()

        if (
          !response.ok ||
          !payload.ok
        ) {
          setDispatchError(
            payload.message ||
            'Unable to delete this load.'
          )
          return
        }

        setDispatches(
          (current) =>
            current.filter(
              (item) =>
                item.id !==
                dispatch.id
            )
        )

        if (
          selectedOperationsDispatchId ===
          dispatch.id
        ) {
          setSelectedOperationsDispatchId(
            -1
          )
        }
      } catch {
        setDispatchError(
          'Unable to connect to MAVTRACK.'
        )
      } finally {
        setDispatchDeletingId(null)
      }
    }

  const activeDispatches =
    dispatches.filter(
      (dispatch) =>
        dispatch.status !== 'DELIVERED' &&
        dispatch.status !== 'CANCELLED'
    )

  const completedDispatches =
    dispatches.filter(
      (dispatch) =>
        dispatch.status === 'DELIVERED' ||
        dispatch.status === 'CANCELLED'
    )

  const selectedActiveDispatch =
    activeDispatches.find(
      (dispatch) =>
        dispatch.asset?.deviceId ===
        (
          selectedDeviceId ||
          telemetry?.deviceId
        )
    ) || null

  const operationsDispatches =
    operationsTab === 'active'
      ? activeDispatches
      : completedDispatches

  const filteredDispatches =
    operationsDispatches.filter(
      (dispatch) => {
        const query =
          dispatchSearch
            .trim()
            .toLowerCase()

        const matchesText =
          !query ||
          dispatch.loadNumber
            .toLowerCase()
            .includes(query) ||
          String(
            dispatch.asset?.name || ''
          )
            .toLowerCase()
            .includes(query) ||
          String(
            dispatch.asset?.deviceId || ''
          )
            .toLowerCase()
            .includes(query) ||
          dispatch.pickupName
            .toLowerCase()
            .includes(query) ||
          dispatch.deliveryName
            .toLowerCase()
            .includes(query)

        const matchesStatus =
          dispatchStatusFilter === 'all' ||
          dispatch.status ===
            dispatchStatusFilter

        const dispatchAssetGroup =
          String(dispatch.asset?.groupName || '').trim()

        const matchesGroup =
          dispatchGroupFilter === 'all' ||
          (dispatchGroupFilter === '__unassigned__'
            ? !dispatchAssetGroup
            : dispatchAssetGroup === dispatchGroupFilter)

        return (
          matchesText &&
          matchesStatus &&
          matchesGroup
        )
      }
    )

  const selectedOperationsDispatch =
    selectedOperationsDispatchId === -1
      ? null
      : (
          filteredDispatches.find(
            (dispatch) =>
              dispatch.id ===
              selectedOperationsDispatchId
          ) ||
          filteredDispatches[0] ||
          null
        )

  const unassignedAssets =
    assets.filter(
      (asset) =>
        !activeDispatches.some(
          (dispatch) =>
            dispatch.asset?.id ===
            asset.id
        )
    )


  // =====================================================
  // DEVICE STATUS
  // =====================================================

  const getLatestValidTimestamp = (
    values: Array<unknown>
  ): string | null => {
    const timestamps =
      values
        .map((value) =>
          value
            ? new Date(String(value)).getTime()
            : NaN
        )
        .filter((value) =>
          Number.isFinite(value)
        )

    if (timestamps.length === 0) {
      return null
    }

    return new Date(
      Math.max(...timestamps)
    ).toISOString()
  }

  const getPhoneLastContactAt = (
    item: any
  ): string | null =>
    getLatestValidTimestamp([
      item?.lastContactAt,
      item?.lastHeartbeatAt,
      item?.lastPhoneGpsAt,
      item?.receivedAt
    ])

  const getPhoneLastGpsAt = (
    item: any
  ): string | null =>
    getLatestValidTimestamp([
      item?.lastPhoneGpsAt,
      item?.locationReceivedAt
    ])

  const getPhoneConnectionStatus = (
    item: any
  ): PhoneConnectionStatus => {
    if (!item) {
      return 'offline'
    }

    if (item?.trackingActive === false) {
      return 'offline'
    }

    const lastContactAt =
      getPhoneLastContactAt(item)

    if (!lastContactAt) {
      return item?.trackingActive === true
        ? 'stale'
        : 'offline'
    }

    const lastContactMs =
      new Date(lastContactAt).getTime()

    if (!Number.isFinite(lastContactMs)) {
      return 'offline'
    }

    const ageMs =
      Math.max(
        0,
        now - lastContactMs
      )

    if (
      ageMs <
      PHONE_CONNECTED_MAX_AGE_MS
    ) {
      return 'connected'
    }

    if (
      ageMs <
      PHONE_STALE_MAX_AGE_MS
    ) {
      return 'stale'
    }

    return 'offline'
  }

  const phoneConnectionToDeviceStatus = (
    connection: PhoneConnectionStatus
  ): DeviceStatus =>
    connection === 'connected'
      ? 'online'
      : connection === 'stale'
        ? 'delayed'
        : 'offline'

  const getPhoneConnectionLabel = (
    item: any
  ) => {
    const connection =
      getPhoneConnectionStatus(item)

    return connection === 'connected'
      ? 'Connected'
      : connection === 'stale'
        ? 'Stale'
        : 'Offline'
  }

  const getTrackingSessionLabel = (
    item: any
  ) =>
    item?.trackingActive === true
      ? 'Active'
      : item?.trackingActive === false
        ? 'Stopped'
        : 'Unknown'

  const getDeviceStatusForTelemetry =
    (item: any): DeviceStatus => {
      if (!item) {
        return 'offline'
      }

      const trackingSource =
        String(
          item?.trackingSource ||
          item?.source ||
          ''
        ).toUpperCase()

      if (trackingSource === 'PHONE') {
        return phoneConnectionToDeviceStatus(
          getPhoneConnectionStatus(item)
        )
      }

      if (!item?.receivedAt) {
        return 'offline'
      }

      const receivedAtMs =
        new Date(
          item.receivedAt
        ).getTime()

      if (!Number.isFinite(receivedAtMs)) {
        return 'offline'
      }

      const ageMs =
        Math.max(
          0,
          now - receivedAtMs
        )

      const expectedIntervalSec =
        Number(
          item?.expectedTelemetryIntervalSec
        )

      if (
        Number.isFinite(
          expectedIntervalSec
        ) &&
        expectedIntervalSec > 0
      ) {
        const expectedMs =
          expectedIntervalSec * 1000

        const backendMovement =
          String(
            item?.movementStatus || ''
          ).toUpperCase()

        const reeferPowerOn =
          item?.reeferPower === true

        let onlineMultiplier = 2.5
        let delayedMultiplier = 5

        if (backendMovement === 'PARKED') {
          if (reeferPowerOn) {
            // Default 5 min heartbeat:
            // ONLINE < 12 min, DELAYED < 20 min.
            onlineMultiplier = 2.4
            delayedMultiplier = 4
          } else {
            // Default 30 min heartbeat:
            // ONLINE < 40 min, DELAYED < 70 min.
            onlineMultiplier = 4 / 3
            delayedMultiplier = 7 / 3
          }
        }

        const onlineMaxAgeMs =
          expectedMs * onlineMultiplier

        const delayedMaxAgeMs =
          expectedMs * delayedMultiplier

        if (ageMs < onlineMaxAgeMs) {
          return 'online'
        }

        if (ageMs < delayedMaxAgeMs) {
          return 'delayed'
        }

        return 'offline'
      }

      if (ageMs < 120000) {
        return 'online'
      }

      if (ageMs < 300000) {
        return 'delayed'
      }

      return 'offline'
    }

  const getStatusLabelForAsset = (
    asset: any,
    item: any,
    status: DeviceStatus
  ) =>
    trackingSourceCode(asset) === 'PHONE'
      ? getPhoneConnectionLabel(item)
      : status === 'online'
        ? 'Online'
        : status === 'delayed'
          ? 'Delayed'
          : 'Offline'

  const getLastContactAtForAsset = (
    asset: any,
    item: any
  ): string | null =>
    trackingSourceCode(asset) === 'PHONE'
      ? getPhoneLastContactAt(item)
      : item?.receivedAt || null

  const isAssetAssignableToDispatch = (
    _asset: any
  ) => {
    // Assignment is a planning action, not a connectivity action.
    // Keep offline/delayed TRK assets selectable so a dispatcher can
    // assign the load before the driver opens MavDriver. The driver
    // assignment is stored in PostgreSQL and will appear when the app
    // next connects and refreshes /api/driver/assignments.
    return true
  }

  const availableAssets =
    unassignedAssets.filter(
      (asset) =>
        (
          newDispatchAssetGroup === 'all' ||
          (newDispatchAssetGroup === '__unassigned__'
            ? !String(asset.groupName || '').trim()
            : String(asset.groupName || '').trim() === newDispatchAssetGroup)
        ) &&
        (isAssetAssignableToDispatch(asset) ||
          String(asset.id) === newDispatchForm.assetId)
    )

  const editableAssets =
    assets.filter((asset) => {
      if (
        String(asset.id) ===
        editDispatchForm.assetId
      ) {
        return true
      }

      return (
        !activeDispatches.some(
          (dispatch) =>
            dispatch.asset?.id === asset.id &&
            dispatch.id !== editingDispatchId
        ) &&
        isAssetAssignableToDispatch(asset)
      )
    })

  const getDriverForTruckAsset = (
    asset: any
  ) => {
    if (
      !asset ||
      assetTypeCode(asset) !== 'TRK'
    ) {
      return null
    }

    const deviceId =
      String(asset.deviceId || '')
        .trim()
        .toLowerCase()

    return (
      drivers.find((driver) =>
        String(
          driver.profile?.currentTruckNumber || ''
        )
          .trim()
          .toLowerCase() === deviceId
      ) || null
    )
  }

  const applyTrackedAssetSelection = (
    assetIdValue: string,
    mode: 'new' | 'edit'
  ) => {
    const asset =
      assets.find(
        (item) =>
          String(item.id) === assetIdValue
      )

    const matchedDriver =
      getDriverForTruckAsset(asset)

    const applySelection = (
      current: typeof newDispatchForm
    ) => ({
      ...current,
      assetId: assetIdValue,
      ...(asset && trackingSourceCode(asset) === 'PHONE'
        ? {
            driverId:
              matchedDriver
                ? String(matchedDriver.id)
                : '',
            manualDriverName: '',
            truckNumber:
              matchedDriver?.profile?.physicalTruckNumber ||
              asset.deviceId || '',
            trailerNumber:
              matchedDriver?.profile?.currentTrailerNumber ||
              current.trailerNumber,
            trailerLicense:
              matchedDriver?.profile?.currentTrailerLicense ||
              current.trailerLicense,
            temperatureSetpointF: '',
            temperatureMinF: '',
            temperatureMaxF: ''
          }
        : asset
          ? { driverId: '', manualDriverName: current.manualDriverName }
          : {})
    })

    if (mode === 'new') {
      setNewDispatchForm(
        (current) =>
          applySelection(current)
      )
    } else {
      setEditDispatchForm(
        (current) =>
          applySelection(current)
      )
    }
  }

  const selectedNewDispatchAsset =
    assets.find(
      (asset) =>
        String(asset.id) === newDispatchForm.assetId
    )

  const selectedEditDispatchAsset =
    assets.find(
      (asset) =>
        String(asset.id) === editDispatchForm.assetId
    )

  const selectedNewIsPhone =
    trackingSourceCode(selectedNewDispatchAsset) === 'PHONE'

  const selectedEditIsPhone =
    trackingSourceCode(selectedEditDispatchAsset) === 'PHONE'

  const selectedNewTruckDriver =
    getDriverForTruckAsset(
      assets.find(
        (asset) =>
          String(asset.id) ===
          newDispatchForm.assetId
      )
    )

  const selectedEditTruckDriver =
    getDriverForTruckAsset(
      assets.find(
        (asset) =>
          String(asset.id) ===
          editDispatchForm.assetId
      )
    )

  const deviceStatus =
    getDeviceStatusForTelemetry(
      telemetry
    )

  const selectedTelemetryIsPhone =
    String(
      telemetry?.trackingSource ||
      telemetry?.source ||
      ''
    ).toUpperCase() === 'PHONE'

  const statusLabel =
    selectedTelemetryIsPhone
      ? getPhoneConnectionLabel(
          telemetry
        )
      : deviceStatus === 'online'
        ? 'Online'
        : deviceStatus ===
            'delayed'
          ? 'Delayed'
          : 'Offline'

  const getMovementStatusForTelemetry = (
    item: any,
    status: DeviceStatus
  ): MovementStatus => {
    if (status === 'offline') {
      return 'offline'
    }

    const hasKnownLocation =
      item?.latitude != null &&
      item?.longitude != null

    if (
      !Boolean(item?.hasCurrentGps) &&
      !hasKnownLocation
    ) {
      return 'acquiring'
    }

    const rawSpeed =
      item?.speedKph != null
        ? Number(item.speedKph)
        : 0

    const safeSpeed =
      Number.isFinite(rawSpeed)
        ? Math.max(0, rawSpeed)
        : 0

    const backendMovement =
      String(
        item?.movementStatus || ''
      ).toUpperCase()

    return (
      backendMovement === 'MOVING' ||
      safeSpeed >= 5
        ? 'moving'
        : 'parked'
    )
  }

  const getDetailedMovementLabel = (
    item: any,
    status: DeviceStatus,
    dispatch?: DispatchRecord | null
  ) => {
    const movement =
      getMovementStatusForTelemetry(
        item,
        status
      )

    const rawSpeedKph =
      item?.speedKph != null
        ? Number(item.speedKph)
        : 0

    const speedMph =
      (
        Number.isFinite(rawSpeedKph)
          ? Math.max(
              0,
              rawSpeedKph
            )
          : 0
      ) * 0.621371

    if (status === 'offline') {
      return 'Offline · last known state'
    }

    if (status === 'delayed') {
      if (movement === 'moving') {
        return `Last seen moving · ${speedMph.toFixed(1)} mph · telemetry delayed`
      }

      if (movement === 'parked') {
        return 'Last seen parked · telemetry delayed'
      }

      return 'Telemetry delayed · movement unavailable'
    }

    if (movement === 'acquiring') {
      if (!dispatch) {
        return 'Acquiring GPS · movement pending'
      }

      return `${dispatchStatusLabel(
        dispatch.status
      )} · Acquiring GPS`
    }

    const statusContext =
      !dispatch
        ? ''
        : dispatch.status ===
            'EN_ROUTE_TO_PICKUP'
          ? 'To pickup'
          : dispatch.status ===
              'AT_PICKUP'
            ? 'At pickup'
            : dispatch.status ===
                'LOADED'
              ? 'Loaded'
              : dispatch.status ===
                  'IN_TRANSIT'
                ? 'In transit'
                : dispatch.status ===
                    'AT_DELIVERY'
                  ? 'At delivery'
                  : dispatch.status ===
                      'DELIVERED'
                    ? 'Delivered'
                    : dispatch.status ===
                        'CANCELLED'
                      ? 'Cancelled'
                      : 'Assigned'

    if (movement === 'moving') {
      return statusContext
        ? `${statusContext} · Moving ${speedMph.toFixed(1)} mph`
        : `Moving · ${speedMph.toFixed(1)} mph`
    }

    if (dispatch?.status === 'IN_TRANSIT') {
      return 'In transit · Stopped'
    }

    if (
      dispatch?.status ===
        'EN_ROUTE_TO_PICKUP'
    ) {
      return 'To pickup · Stopped'
    }

    return statusContext
      ? `${statusContext} · Parked`
      : 'Parked'
  }

  const fleetStatusCounts =
    assets.reduce(
      (counts, asset) => {
        const item =
          fleetTelemetry[
            asset.deviceId
          ]

        const status =
          getDeviceStatusForTelemetry(
            item
          )

        counts[status] += 1
        return counts
      },
      {
        online: 0,
        delayed: 0,
        offline: 0
      } as Record<DeviceStatus, number>
    )

  const assetGroups =
    Array.from(
      assets.reduce(
        (
          groups: Map<string, number>,
          asset
        ) => {
          const groupName =
            String(
              asset.groupName || ''
            ).trim()

          if (groupName) {
            groups.set(
              groupName,
              (groups.get(groupName) || 0) + 1
            )
          }

          return groups
        },
        new Map<string, number>()
      )
    )
      .map(([name, count]) => ({
        name,
        count
      }))
      .sort((a, b) =>
        a.name.localeCompare(b.name)
      )

  const unassignedGroupCount =
    assets.filter(
      (asset) =>
        !String(
          asset.groupName || ''
        ).trim()
    ).length

  const fleetMapAssets =
    assets
      .map((asset) => {
        const item =
          fleetTelemetry[
            asset.deviceId
          ] ??
          (
            telemetry?.deviceId ===
              asset.deviceId
              ? telemetry
              : null
          )

        if (
          item?.latitude == null ||
          item?.longitude == null
        ) {
          return null
        }

        const latitude =
          Number(item.latitude)

        const longitude =
          Number(item.longitude)

        if (
          !Number.isFinite(latitude) ||
          !Number.isFinite(longitude)
        ) {
          return null
        }

        const status =
          getDeviceStatusForTelemetry(
            item
          )

        const movement =
          getMovementStatusForTelemetry(
            item,
            status
          )

        const activeDispatch =
          activeDispatches.find(
            (dispatch) =>
              dispatch.asset?.deviceId ===
              asset.deviceId
          ) || null

        const selected =
          selectedDeviceId ===
          asset.deviceId

        const statusEnabled =
          status === 'online'
            ? showOnline
            : status === 'delayed'
              ? showDelayed
              : showOffline

        const statusMatches =
          statusFilter === 'all' ||
          statusFilter === status

        const mapFilterSearch =
          searchTerm
            .trim()
            .toLowerCase()

        const searchMatches =
          !mapFilterSearch ||
          String(
            asset.deviceId || ''
          )
            .toLowerCase()
            .includes(
              mapFilterSearch
            ) ||
          String(
            asset.name || ''
          )
            .toLowerCase()
            .includes(
              mapFilterSearch
            )
          ||
          String(
            asset.groupName || ''
          )
            .toLowerCase()
            .includes(
              mapFilterSearch
            )

        const typeCode =
          assetTypeCode(asset)

        const assetTypeMatches =
          assetTypeFilter === 'all' ||
          (
            assetTypeFilter === 'trailer' &&
            typeCode === 'TRL'
          ) ||
          (
            assetTypeFilter === 'truck' &&
            typeCode === 'TRK'
          )

        const assetGroupName =
          String(
            asset.groupName || ''
          ).trim()

        const groupMatches =
          groupFilter === 'all' ||
          (
            groupFilter === '__unassigned__' &&
            !assetGroupName
          ) ||
          assetGroupName === groupFilter

        return {
          asset,
          item,
          latitude,
          longitude,
          status,
          movement,
          activeDispatch,
          selected,
          visible:
            statusEnabled &&
            statusMatches &&
            searchMatches &&
            assetTypeMatches &&
            groupMatches
        }
      })
      .filter(
        (
          entry
        ): entry is NonNullable<
          typeof entry
        > =>
          Boolean(entry)
      )

  const visibleFleetMapAssets =
    fleetMapAssets.filter(
      (entry) =>
        entry.visible
    )

  const fleetMapPoints =
    visibleFleetMapAssets.map(
      (entry) =>
        [
          entry.latitude,
          entry.longitude
        ] as [number, number]
    )

  const fleetMapViewKey =
    visibleFleetMapAssets
      .map((entry) =>
        String(
          entry.asset?.id ??
          entry.asset?.deviceId ??
          ''
        )
      )
      .sort()
      .join('|')

  const formatDateTime = (
    value?: string | null
  ) => {
    if (!value) {
      return 'Unknown'
    }

    return new Date(
      value
    ).toLocaleString([], {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit'
    })
  }

  const formatOperationsTime = (
    value?: string | null
  ) => {
    if (!value) {
      return '--'
    }

    const date = new Date(value)

    if (Number.isNaN(date.getTime())) {
      return '--'
    }

    return date.toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit'
    })
  }

  const formatOperationsDate = (
    value?: string | null
  ) => {
    if (!value) {
      return '--'
    }

    const date = new Date(value)

    if (Number.isNaN(date.getTime())) {
      return '--'
    }

    return date.toLocaleDateString([], {
      month: '2-digit',
      day: '2-digit'
    })
  }

  const formatAge = (
    value?: string | null
  ) => {
    if (!value) {
      return 'No data'
    }

    const diff =
      Math.max(
        0,
        now -
          new Date(
            value
          ).getTime()
      )

    const seconds =
      Math.floor(
        diff / 1000
      )

    if (seconds < 60) {
      return `${seconds}s ago`
    }

    const minutes =
      Math.floor(
        seconds / 60
      )

    if (minutes < 60) {
      return `${minutes}m ago`
    }

    const hours =
      Math.floor(
        minutes / 60
      )

    if (hours < 24) {
      return `${hours}h ago`
    }

    return `${
      Math.floor(
        hours / 24
      )
    }d ago`
  }

  // =====================================================
  // USER
  // =====================================================

  const userName =
    currentUser?.name ||
    currentUser?.email ||
    'MAVTRACK User'

  const isAdmin =
    ['company_admin', 'superadmin']
      .includes(
        String(
          currentUser?.role || ''
        ).toLowerCase()
      )

  const userRole =
    currentUser?.role
      ? String(
          currentUser.role
        )
          .replaceAll(
            '_',
            ' '
          )
          .replace(
            /\b\w/g,
            (letter) =>
              letter.toUpperCase()
          )
      : 'Fleet Operator'

  const userInitials =
    String(userName)
      .split(/[\s@.]+/)
      .filter(Boolean)
      .slice(0, 2)
      .map(
        (part) =>
          part[0]?.toUpperCase()
      )
      .join('') || 'MU'

  // =====================================================
  // CURRENT ASSET VALUES
  // =====================================================

  const temperatureF =
    telemetry?.temperature != null
      ? (
          (
            telemetry.temperature *
              9
          ) /
            5 +
          32
        ).toFixed(1)
      : '--'

  const temperatureLabel =
    telemetry?.hasCurrentTemperature && deviceStatus === 'online'
      ? 'Temperature'
      : 'Last Temperature'

  const batteryPercentRaw =
    telemetry?.batteryPercent != null
      ? Number(
          telemetry.batteryPercent
        )
      : null

  const batteryPercent =
    batteryPercentRaw != null &&
    Number.isFinite(
      batteryPercentRaw
    )
      ? Math.max(
          0,
          Math.min(
            100,
            Math.round(
              batteryPercentRaw
            )
          )
        )
      : null

  const batteryVoltageRaw =
    telemetry?.batteryVoltage != null
      ? Number(
          telemetry.batteryVoltage
        )
      : null

  const batteryVoltage =
    batteryVoltageRaw != null &&
    Number.isFinite(
      batteryVoltageRaw
    )
      ? batteryVoltageRaw
      : null

  const batteryLevel =
    getBatteryLevel(
      batteryPercent
    )

  const batteryLabel =
    getBatteryLabel(
      batteryPercent
    )

  const powerSource =
    telemetry?.powerSource != null &&
    String(
      telemetry.powerSource
    ).trim()
      ? String(
          telemetry.powerSource
        ).trim().toUpperCase()
      : 'UNKNOWN'

  const reeferPowerConnected =
    telemetry?.reeferPower === true ||
    String(
      telemetry?.reeferPower ?? ''
    ).toLowerCase() === 'true' ||
    Number(
      telemetry?.reeferPower
    ) === 1

  const reeferPowerLabel =
    telemetry?.reeferPower == null
      ? 'Unknown'
      : reeferPowerConnected
        ? 'Connected'
        : 'Disconnected'

  const selectedAsset =
    assets.find(
      (asset) =>
        asset.deviceId ===
        selectedDeviceId
    )

  const selectedAssetName =
    selectedAsset?.name ||
    selectedDeviceId ||
    'Select an asset'

  const selectedAssetType =
    assetTypeCode(
      selectedAsset
    )

  const isSelectedTruck =
    selectedAssetType === 'TRK'

  const isSelectedTrailer =
    selectedAssetType === 'TRL'

  const isSelectedPhoneTracker =
    trackingSourceCode(
      selectedAsset
    ) === 'PHONE'

  const selectedPhoneConnection =
    isSelectedPhoneTracker
      ? getPhoneConnectionStatus(
          telemetry
        )
      : null

  const selectedPhoneLastContactAt =
    isSelectedPhoneTracker
      ? getPhoneLastContactAt(
          telemetry
        )
      : null

  const selectedPhoneLastGpsAt =
    isSelectedPhoneTracker
      ? getPhoneLastGpsAt(
          telemetry
        )
      : null

  const hasLocation =
    telemetry?.latitude != null &&
    telemetry?.longitude != null

  // =====================================================
  // GPS DISPLAY STATE
  // =====================================================
  // Device connectivity and GPS availability are separate.
  // A trailer can be ONLINE while the GNSS is still
  // acquiring a fresh fix. In that case MAVTRACK keeps
  // the previous valid position only as "last known".

  const gpsAcquiring =
    deviceStatus === 'online' &&
    !Boolean(
      telemetry?.hasCurrentGps
    ) &&
    !hasLocation

  const gpsStatusText =
    telemetry?.hasCurrentGps
      ? 'Current'
      : gpsAcquiring
        ? '🟡 Acquiring location...'
        : hasLocation
          ? 'Last known'
          : 'Unavailable'

  const gpsDetailText =
    telemetry?.hasCurrentGps
      ? 'Current GPS'
      : gpsAcquiring
        ? '🟡 Acquiring GPS location...'
        : hasLocation
          ? 'Last known GPS'
          : 'No GPS'

  const locationLabel =
    telemetry?.hasCurrentGps
      ? 'Location'
      : hasLocation
        ? 'Last known location'
        : 'Location'

  const locationTimeLabel =
    telemetry?.hasCurrentGps
      ? 'Location Updated'
      : 'Last Valid Location'

  const speedKphRaw =
    telemetry?.speedKph != null
      ? Number(telemetry.speedKph)
      : null

  const speedKph =
    speedKphRaw != null &&
    Number.isFinite(speedKphRaw)
      ? Math.max(0, speedKphRaw)
      : 0

  const speedMph =
    speedKph * 0.621371

  const backendMovement =
    String(
      telemetry?.movementStatus || ''
    ).toUpperCase()

  const movementStatus: MovementStatus =
    deviceStatus === 'offline'
      ? 'offline'
      : gpsAcquiring
        ? 'acquiring'
        : backendMovement === 'MOVING' ||
            speedKph >= 5
          ? 'moving'
          : 'parked'

  const movementLabel =
    movementStatus === 'moving'
      ? 'Moving'
      : movementStatus === 'parked'
        ? 'Parked'
        : movementStatus === 'acquiring'
          ? 'Acquiring GPS'
          : 'Offline'

  const requestRoadMatch =
    useCallback(
      async (
        tracks: Array<{
          id: string
          points: Array<{
            latitude: number
            longitude: number
            timestamp: string
          }>
        }>
      ): Promise<RoadMatchedTrack[]> => {
        const token =
          localStorage.getItem(
            'maverick_token'
          )

        if (!token || tracks.length === 0) {
          return []
        }

        const res = await fetch(
          `${API_BASE}/api/road-match`,
          {
            method: 'POST',
            headers: {
              'Content-Type':
                'application/json',
              Authorization:
                `Bearer ${token}`
            },
            body: JSON.stringify({ tracks })
          }
        )

        const data = await res.json()

        if (res.status === 401) {
          handleLogout()
          return []
        }

        if (!res.ok || !data.ok) {
          return []
        }

        return (data.tracks || [])
          .map((track: any) => ({
            id: String(track.id),
            source:
              track.source === 'match' ||
              track.source === 'road'
                ? track.source
                : 'raw',
            confidence:
              track.confidence == null
                ? null
                : Number(track.confidence),
            coverage:
              Number(track.coverage || 0),
            segments:
              Array.isArray(track.segments)
                ? track.segments
                    .map((segment: any) =>
                      Array.isArray(segment)
                        ? segment
                            .map((pair: any) => [
                              Number(pair[0]),
                              Number(pair[1])
                            ] as [number, number])
                            .filter(
                              (pair: [number, number]) =>
                                Number.isFinite(pair[0]) &&
                                Number.isFinite(pair[1])
                            )
                        : []
                    )
                    .filter(
                      (segment: [number, number][]) =>
                        segment.length > 1
                    )
                : []
          }))
          .filter(
            (track: RoadMatchedTrack) =>
              track.segments.length > 0
          )
      },
      []
    )


  const routeLatLngs =
    routePoints.map(
      (point) => [
        point.latitude,
        point.longitude
      ] as [number, number]
    )

  useEffect(() => {
    if (routePoints.length < 2) {
      setLiveRoadSegments([])
      liveRoadProcessedRef.current = null
      return
    }

    const lastPoint =
      routePoints[routePoints.length - 1]

    if (
      liveRoadProcessedRef.current ===
      lastPoint.timestamp
    ) {
      return
    }

    liveRoadProcessedRef.current =
      lastPoint.timestamp

    // Use recent context for matching the newest road segment.
    // The previously matched geometry stays on screen, so we do
    // not re-send the entire trip to OSRM every minute.
    const contextPoints =
      routePoints.slice(-6)

    requestRoadMatch([
      {
        id: 'live',
        points: contextPoints
      }
    ])
      .then((matched) => {
        const newest = matched[0]

        if (!newest?.segments?.length) {
          return
        }

        const newestSegment =
          newest.segments[
            newest.segments.length - 1
          ]

        if (!newestSegment?.length) {
          return
        }

        setLiveRoadSegments(
          (current) => [
            ...current,
            newestSegment
          ].slice(-320)
        )
      })
      .catch(() => {
        // Keep the raw breadcrumb as a fallback.
      })
  }, [routePoints, requestRoadMatch])

  const normalizedSearch =
    searchTerm
      .trim()
      .toLowerCase()

  const matchesSearch =
    !normalizedSearch ||
    String(
      telemetry?.deviceId || ''
    )
      .toLowerCase()
      .includes(
        normalizedSearch
      ) ||
    String(
      selectedAssetName || ''
    )
      .toLowerCase()
      .includes(
        normalizedSearch
      )
    ||
    String(
      selectedAsset?.groupName || ''
    )
      .toLowerCase()
      .includes(
        normalizedSearch
      )

  const matchesStatus =
    statusFilter === 'all' ||
    statusFilter ===
      deviceStatus

  const matchesAssetType =
    assetTypeFilter === 'all' ||
    (
      assetTypeFilter === 'trailer' &&
      selectedAssetType === 'TRL'
    ) ||
    (
      assetTypeFilter === 'truck' &&
      selectedAssetType === 'TRK'
    )

  const selectedAssetGroupName =
    String(
      selectedAsset?.groupName || ''
    ).trim()

  const matchesGroup =
    groupFilter === 'all' ||
    (
      groupFilter === '__unassigned__' &&
      !selectedAssetGroupName
    ) ||
    selectedAssetGroupName === groupFilter

  const statusToggleEnabled =
    deviceStatus === 'online'
      ? showOnline
      : deviceStatus ===
          'delayed'
        ? showDelayed
        : showOffline

  const assetVisible =
    Boolean(telemetry) &&
    matchesSearch &&
    matchesStatus &&
    matchesAssetType &&
    matchesGroup &&
    statusToggleEnabled

  const markerVisible =
    hasLocation &&
    assetVisible

  const currentTemperatureC =
    telemetry?.temperature != null
      ? Number(telemetry.temperature)
      : null

  const assetTemperatureBelowLimit =
    Boolean(
      selectedAsset
        ?.temperatureAlertsEnabled
    ) &&
    currentTemperatureC != null &&
    selectedAsset?.temperatureMinC != null &&
    currentTemperatureC <
      Number(
        selectedAsset.temperatureMinC
      )

  const assetTemperatureAboveLimit =
    Boolean(
      selectedAsset
        ?.temperatureAlertsEnabled
    ) &&
    currentTemperatureC != null &&
    selectedAsset?.temperatureMaxC != null &&
    currentTemperatureC >
      Number(
        selectedAsset.temperatureMaxC
      )

  const dispatchTemperatureBelowLimit =
    currentTemperatureC != null &&
    selectedActiveDispatch
      ?.temperatureMinC != null &&
    currentTemperatureC <
      Number(
        selectedActiveDispatch.temperatureMinC
      )

  const dispatchTemperatureAboveLimit =
    currentTemperatureC != null &&
    selectedActiveDispatch
      ?.temperatureMaxC != null &&
    currentTemperatureC >
      Number(
        selectedActiveDispatch.temperatureMaxC
      )

  const assetTemperatureOutOfRange =
    assetTemperatureBelowLimit ||
    assetTemperatureAboveLimit

  const dispatchTemperatureOutOfRange =
    dispatchTemperatureBelowLimit ||
    dispatchTemperatureAboveLimit

  // Asset and Dispatch limits are monitored together.
  // A violation of either one activates the same asset alert.


  const temperatureOutOfRange =
    assetTemperatureOutOfRange ||
    dispatchTemperatureOutOfRange

  const temperatureAboveLimit =
    assetTemperatureAboveLimit ||
    dispatchTemperatureAboveLimit

  const dispatchHasTemperatureLimits =
    Boolean(
      selectedActiveDispatch &&
      (
        selectedActiveDispatch.temperatureMinC != null ||
        selectedActiveDispatch.temperatureMaxC != null
      )
    )

  const temperatureAlertSource =
    assetTemperatureOutOfRange &&
    dispatchTemperatureOutOfRange
      ? 'Asset + Dispatch'
      : dispatchTemperatureOutOfRange
        ? 'Dispatch'
        : assetTemperatureOutOfRange
          ? 'Asset'
          : ''

  const temperatureAlertLimitText = (() => {
    const parts: string[] = []

    if (assetTemperatureBelowLimit) {
      parts.push(
        `Asset min ${celsiusToFahrenheit(
          Number(
            selectedAsset?.temperatureMinC
          )
        ).toFixed(1)}°F`
      )
    }

    if (assetTemperatureAboveLimit) {
      parts.push(
        `Asset max ${celsiusToFahrenheit(
          Number(
            selectedAsset?.temperatureMaxC
          )
        ).toFixed(1)}°F`
      )
    }

    if (dispatchTemperatureBelowLimit) {
      parts.push(
        `Dispatch min ${celsiusToFahrenheit(
          Number(
            selectedActiveDispatch?.temperatureMinC
          )
        ).toFixed(1)}°F`
      )
    }

    if (dispatchTemperatureAboveLimit) {
      parts.push(
        `Dispatch max ${celsiusToFahrenheit(
          Number(
            selectedActiveDispatch?.temperatureMaxC
          )
        ).toFixed(1)}°F`
      )
    }

    return parts.join(' · ')
  })()

  const deviceAlertCount =
    deviceStatus === 'online'
      ? 0
      : 1

  const temperatureAlertCount =
    temperatureOutOfRange
      ? 1
      : 0

  const activeAlertCount =
    deviceAlertCount +
    temperatureAlertCount

  const { readIds: readNotificationIds, markRead: markNotificationsRead } =
    useNotificationReadState(notificationReadKey(currentUser))

  useEffect(() => {
    if (notificationsOpen) markNotificationsRead(backendNotifications)
  }, [notificationsOpen, backendNotifications, markNotificationsRead])

  const notificationBadgeCount =
    unreadNotificationCount(backendNotifications, readNotificationIds)

  const isMav2Admin =
    currentUser?.role ===
      'company_admin' ||
    currentUser?.role ===
      'superadmin'

  const loadMav2AdminControl =
    useCallback(
      async () => {
        if (!isMav2Admin) {
          return
        }

        const token =
          localStorage.getItem(
            'maverick_token'
          )

        if (!token) {
          return
        }

        setMav2AdminLoading(true)

        try {
          const res =
            await fetch(
              `${API_BASE}/api/admin/mav2/control`,
              {
                headers: {
                  Authorization:
                    `Bearer ${token}`
                }
              }
            )

          const data =
            await res.json()

          if (!res.ok || !data.ok) {
            throw new Error(
              data.message ||
              'Unable to load MAV2 control'
            )
          }

          setMav2AdminData({
            assets:
              data.assets || [],
            firmwares:
              data.firmwares || [],
            commands:
              data.commands || []
          })

          setMav2AdminError('')
        } catch (error) {
          setMav2AdminError(
            error instanceof Error
              ? error.message
              : 'Unable to load MAV2 control'
          )
        } finally {
          setMav2AdminLoading(false)
        }
      },
      [isMav2Admin]
    )

  useEffect(() => {
    if (
      activeView !== 'admin' ||
      !isMav2Admin
    ) {
      return
    }

    void loadMav2AdminControl()

    const timer =
      window.setInterval(
        () => {
          void loadMav2AdminControl()
        },
        5000
      )

    return () =>
      window.clearInterval(
        timer
      )
  }, [
    activeView,
    isMav2Admin,
    loadMav2AdminControl
  ])

  useEffect(() => {
    if (
      activeView === 'admin' &&
      !isMav2Admin
    ) {
      setActiveView('map')
    }
  }, [
    activeView,
    isMav2Admin
  ])

  const toggleMav2AdminAsset =
    (assetId: number) => {
      setMav2SelectedAssetIds(
        (current) =>
          current.includes(
            assetId
          )
            ? current.filter(
                (id) =>
                  id !== assetId
              )
            : [
                ...current,
                assetId
              ]
      )
    }

  const queueMav2Refresh =
    async (
      assetIds: number[],
      all = false
    ) => {
      const token =
        localStorage.getItem(
          'maverick_token'
        )

      if (!token) {
        return
      }

      setMav2AdminAction(
        'refresh'
      )
      setMav2AdminError('')

      try {
        const res =
          await fetch(
            `${API_BASE}/api/admin/mav2/refresh`,
            {
              method: 'POST',
              headers: {
                'Content-Type':
                  'application/json',
                Authorization:
                  `Bearer ${token}`
              },
              body: JSON.stringify({
                assetIds,
                all
              })
            }
          )

        const data =
          await res.json()

        if (!res.ok || !data.ok) {
          throw new Error(
            data.message ||
            'Unable to queue refresh'
          )
        }

        await loadMav2AdminControl()
      } catch (error) {
        setMav2AdminError(
          error instanceof Error
            ? error.message
            : 'Unable to queue refresh'
        )
      } finally {
        setMav2AdminAction('')
      }
    }

  const queueMav2Restart =
    async (
      assetIds: number[]
    ) => {
      const token =
        localStorage.getItem(
          'maverick_token'
        )

      if (
        !token ||
        assetIds.length === 0
      ) {
        return
      }

      const selectedNames =
        mav2AdminAssets
          .filter(
            (asset: any) =>
              assetIds.includes(
                asset.id
              )
          )
          .map(
            (asset: any) =>
              asset.name ||
              asset.deviceId
          )

      const label =
        selectedNames.length === 1
          ? selectedNames[0]
          : `${selectedNames.length} selected M2 devices`

      if (
        !window.confirm(
          `Restart ${label}? The device(s) will briefly go offline and reconnect automatically.`
        )
      ) {
        return
      }

      setMav2AdminAction(
        'restart'
      )
      setMav2AdminError('')

      try {
        const res =
          await fetch(
            `${API_BASE}/api/admin/mav2/restart`,
            {
              method: 'POST',
              headers: {
                'Content-Type':
                  'application/json',
                Authorization:
                  `Bearer ${token}`
              },
              body: JSON.stringify({
                assetIds
              })
            }
          )

        const data =
          await res.json()

        if (!res.ok || !data.ok) {
          throw new Error(
            data.message ||
            'Unable to queue M2 restart'
          )
        }

        await loadMav2AdminControl()
      } catch (error) {
        setMav2AdminError(
          error instanceof Error
            ? error.message
            : 'Unable to queue M2 restart'
        )
      } finally {
        setMav2AdminAction('')
      }
    }

  const queueMav2QuickRefresh =
    async (
      assetId: number,
      deviceId: string
    ) => {
      const token =
        localStorage.getItem(
          'maverick_token'
        )

      if (!token) {
        return
      }

      setMav2QuickRefresh({
        assetId,
        deviceId,
        receivedAt:
          telemetry?.receivedAt ??
          null
      })

      try {
        const res =
          await fetch(
            `${API_BASE}/api/admin/mav2/refresh`,
            {
              method: 'POST',
              headers: {
                'Content-Type':
                  'application/json',
                Authorization:
                  `Bearer ${token}`
              },
              body: JSON.stringify({
                assetIds: [
                  assetId
                ],
                all: false
              })
            }
          )

        const data =
          await res.json()

        if (!res.ok || !data.ok) {
          throw new Error(
            data.message ||
            'Unable to queue refresh'
          )
        }

        await loadTelemetry()
      } catch (error) {
        setMav2QuickRefresh(null)
        console.error(
          'MAV2 quick refresh failed:',
          error
        )
      }
    }

  const uploadMav2Firmware =
    async () => {
      const token =
        localStorage.getItem(
          'maverick_token'
        )

      if (
        !token ||
        !mav2FirmwareFile ||
        !mav2FirmwareVersion.trim()
      ) {
        setMav2AdminError(
          'Choose an OTA-compatible .ino file and enter a version.'
        )
        return
      }

      setMav2AdminAction(
        'upload'
      )
      setMav2AdminError('')

      try {
        const sketchSource =
          await mav2FirmwareFile.text()

        const res =
          await fetch(
            `${API_BASE}/api/admin/mav2/firmware`,
            {
              method: 'POST',
              headers: {
                'Content-Type':
                  'application/json',
                Authorization:
                  `Bearer ${token}`
              },
              body: JSON.stringify({
                version:
                  mav2FirmwareVersion.trim(),
                fileName:
                  mav2FirmwareFile.name,
                sketchSource
              })
            }
          )

        const data =
          await res.json()

        if (!res.ok || !data.ok) {
          throw new Error(
            data.message ||
            'Unable to upload firmware'
          )
        }

        setMav2FirmwareVersion('')
        setMav2FirmwareFile(null)

        const input =
          document.getElementById(
            'mav2-firmware-file'
          ) as HTMLInputElement | null

        if (input) {
          input.value = ''
        }

        await loadMav2AdminControl()
      } catch (error) {
        setMav2AdminError(
          error instanceof Error
            ? error.message
            : 'Unable to upload firmware'
        )
      } finally {
        setMav2AdminAction('')
      }
    }

  const retryMav2Firmware =
    async (
      firmwareId: number
    ) => {
      const token =
        localStorage.getItem(
          'maverick_token'
        )

      if (!token) {
        return
      }

      setMav2AdminAction(
        `compile-${firmwareId}`
      )

      try {
        const res =
          await fetch(
            `${API_BASE}/api/admin/mav2/firmware/${firmwareId}/compile`,
            {
              method: 'POST',
              headers: {
                Authorization:
                  `Bearer ${token}`
              }
            }
          )

        const data =
          await res.json()

        if (!res.ok || !data.ok) {
          throw new Error(
            data.message ||
            'Unable to compile firmware'
          )
        }

        await loadMav2AdminControl()
      } catch (error) {
        setMav2AdminError(
          error instanceof Error
            ? error.message
            : 'Unable to compile firmware'
        )
      } finally {
        setMav2AdminAction('')
      }
    }

  const deployMav2Firmware =
    async (
      firmware: any
    ) => {
      if (
        mav2SelectedAssetIds.length ===
        0
      ) {
        setMav2AdminError(
          'Select at least one OTA-enabled M2 first.'
        )
        return
      }

      const confirmed =
        window.confirm(
          `Deploy MAV2 firmware ${firmware.version} to ${mav2SelectedAssetIds.length} selected device(s)?`
        )

      if (!confirmed) {
        return
      }

      const token =
        localStorage.getItem(
          'maverick_token'
        )

      if (!token) {
        return
      }

      setMav2AdminAction(
        `deploy-${firmware.id}`
      )
      setMav2AdminError('')

      try {
        const res =
          await fetch(
            `${API_BASE}/api/admin/mav2/firmware/${firmware.id}/deploy`,
            {
              method: 'POST',
              headers: {
                'Content-Type':
                  'application/json',
                Authorization:
                  `Bearer ${token}`
              },
              body: JSON.stringify({
                assetIds:
                  mav2SelectedAssetIds
              })
            }
          )

        const data =
          await res.json()

        if (!res.ok || !data.ok) {
          throw new Error(
            data.message ||
            'Unable to deploy firmware'
          )
        }

        if (
          data.targeted <
          mav2SelectedAssetIds.length
        ) {
          setMav2AdminError(
            'Some selected M2 units are not OTA-enabled yet. They need the bootstrap firmware installed by cable once.'
          )
        }

        await loadMav2AdminControl()
      } catch (error) {
        setMav2AdminError(
          error instanceof Error
            ? error.message
            : 'Unable to deploy firmware'
        )
      } finally {
        setMav2AdminAction('')
      }
    }

  // =====================================================
  // ACTIONS
  // =====================================================

  const handleLogout = () => {
    localStorage.removeItem(
      'maverick_token'
    )

    localStorage.removeItem(
      'maverick_user'
    )

    setCurrentUser(null)
    setBackendNotifications([])
    setNotificationsOpen(false)
    setTelemetry(null)
    setAssets([])
    setFleetTelemetry({})
    setIsLoggedIn(false)
  }

  const handleLogin = () => {
    setCurrentUser(
      readStoredUser()
    )

    setIsLoggedIn(true)
  }

  const deleteAsset =
    async (asset: any) => {
      const token =
        localStorage.getItem(
          'maverick_token'
        )

      if (!token || !asset?.id) {
        return
      }

      const displayName =
        String(
          asset.name ||
          asset.deviceId ||
          'this asset'
        )

      const deviceId =
        String(
          asset.deviceId || ''
        )

      const confirmed =
        window.confirm(
          `Delete ${displayName}?\n\nDevice: ${deviceId}\n\nThis removes the asset from Fleet. Historical loads and telemetry records are preserved, but they will no longer be attached to this asset. This cannot be undone.`
        )

      if (!confirmed) {
        return
      }

      setAssetDeletingId(asset.id)

      try {
        const res =
          await fetch(
            `${API_BASE}/api/assets/${asset.id}`,
            {
              method: 'DELETE',
              headers: {
                Authorization:
                  `Bearer ${token}`
              }
            }
          )

        const data =
          await res.json()

        if (res.status === 401) {
          handleLogout()
          return
        }

        if (!res.ok || !data.ok) {
          window.alert(
            data.message ||
            'Unable to delete asset.'
          )
          return
        }

        setAssets(
          (currentAssets) =>
            currentAssets.filter(
              (currentAsset) =>
                currentAsset.id !== asset.id
            )
        )

        setFleetTelemetry(
          (current) => {
            const next = { ...current }
            delete next[deviceId]
            return next
          }
        )

        if (
          selectedDeviceId ===
          deviceId
        ) {
          setSelectedDeviceId('')
          setTelemetry(null)
          setDetailsOpen(false)
          setRenameOpen(false)
          setTemperatureLimitsOpen(false)
        }
      } catch {
        window.alert(
          'Unable to connect to MAVTRACK.'
        )
      } finally {
        setAssetDeletingId(null)
      }
    }

  const handleRenameAsset =
    async () => {
      const token =
        localStorage.getItem(
          'maverick_token'
        )

      const cleanName =
        renameValue.trim()

      if (!selectedAsset?.id) {
        setRenameError(
          'Asset information is not loaded yet.'
        )
        return
      }

      if (
        cleanName.length < 2 ||
        cleanName.length > 80
      ) {
        setRenameError(
          'Asset name must be between 2 and 80 characters.'
        )
        return
      }

      if (!token) {
        setRenameError(
          'Your session has expired.'
        )
        return
      }

      setRenameSaving(true)
      setRenameError('')

      try {
        const res =
          await fetch(
            `${API_BASE}/api/assets/${selectedAsset.id}`,
            {
              method: 'PATCH',
              headers: {
                'Content-Type':
                  'application/json',
                Authorization:
                  `Bearer ${token}`
              },
              body: JSON.stringify({
                name: cleanName
              })
            }
          )

        const data =
          await res.json()

        if (res.status === 401) {
          handleLogout()
          return
        }

        if (!res.ok || !data.ok) {
          setRenameError(
            data.message ||
            'Unable to rename asset.'
          )
          return
        }

        setAssets(
          (currentAssets) =>
            currentAssets.map(
              (asset) =>
                asset.id ===
                  data.asset.id
                  ? data.asset
                  : asset
            )
        )

        setRenameOpen(false)
        setRenameValue('')
      } catch {
        setRenameError(
          'Unable to connect to MAVTRACK.'
        )
      } finally {
        setRenameSaving(false)
      }
    }

  const handleAssetGroup =
    async () => {
      const token =
        localStorage.getItem(
          'maverick_token'
        )

      if (!selectedAsset?.id) {
        setAssetGroupError(
          'Asset information is not loaded yet.'
        )
        return
      }

      if (!token) {
        setAssetGroupError(
          'Your session has expired.'
        )
        return
      }

      const cleanGroup =
        assetGroupValue.trim().slice(0, 80)

      setAssetGroupSaving(true)
      setAssetGroupError('')

      try {
        const res =
          await fetch(
            `${API_BASE}/api/assets/${selectedAsset.id}`,
            {
              method: 'PATCH',
              headers: {
                'Content-Type': 'application/json',
                Authorization: `Bearer ${token}`
              },
              body: JSON.stringify({
                groupName: cleanGroup || null
              })
            }
          )

        const data = await res.json()

        if (res.status === 401) {
          handleLogout()
          return
        }

        if (!res.ok || !data.ok) {
          setAssetGroupError(
            data.message ||
            'Unable to update asset group.'
          )
          return
        }

        setAssets((currentAssets) =>
          currentAssets.map((asset) =>
            asset.id === data.asset.id
              ? data.asset
              : asset
          )
        )

        setAssetGroupOpen(false)
        setAssetGroupValue('')
      } catch {
        setAssetGroupError(
          'Unable to connect to MAVTRACK.'
        )
      } finally {
        setAssetGroupSaving(false)
      }
    }

  const openMav2Reporting = (
    asset: any = selectedAsset
  ) => {
    if (!asset) {
      return
    }

    const toMinutes = (
      value: unknown,
      fallbackSeconds: number
    ) => {
      const seconds =
        Number.isFinite(Number(value))
          ? Number(value)
          : fallbackSeconds

      return String(
        Math.max(
          1,
          Math.round(seconds / 60)
        )
      )
    }

    setMav2ReportingTarget(asset)
    setMav2ReportingError('')
    setMav2ReportingForm({
      locationMovingMin:
        toMinutes(
          asset.mav2LocationMovingSec,
          60
        ),
      temperatureMovingMin:
        toMinutes(
          asset.mav2TemperatureMovingSec,
          60
        ),
      locationParkedMin:
        toMinutes(
          asset.mav2LocationParkedSec ??
          asset.mav2LocationParkedOnSec,
          1800
        ),
      temperatureParkedMin:
        toMinutes(
          asset.mav2TemperatureParkedSec ??
          asset.mav2TemperatureParkedOnSec,
          300
        ),
      movementCheckSec:
        String(
          Number(
            asset.mav2MovementCheckSec ??
            15
          )
        )
    })
    setMav2ReportingOpen(true)
  }

  const handleSaveMav2Reporting =
    async () => {
      const token =
        localStorage.getItem(
          'maverick_token'
        )

      const reportingAsset =
        mav2ReportingTarget ||
        selectedAsset

      if (!reportingAsset?.id || !token) {
        setMav2ReportingError(
          'Asset or session information is unavailable.'
        )
        return
      }

      if (
        trackingSourceCode(reportingAsset) !==
        'MAV2'
      ) {
        setMav2ReportingError(
          'Reporting settings are only available for MAV2 assets.'
        )
        return
      }

      const entries = [
        [
          'locationMovingMin',
          'Moving location'
        ],
        [
          'temperatureMovingMin',
          'Moving temperature'
        ],
        [
          'locationParkedMin',
          'Parked location'
        ],
        [
          'temperatureParkedMin',
          'Parked temperature'
        ]
      ] as const

      const values: Record<string, number> = {}

      for (const [key, label] of entries) {
        const parsed =
          Number(
            mav2ReportingForm[key]
          )

        if (
          !Number.isInteger(parsed) ||
          parsed < 1 ||
          parsed > 1440
        ) {
          setMav2ReportingError(
            `${label} must be a whole number between 1 and 1440 minutes.`
          )
          return
        }

        values[key] = parsed
      }

      const movementCheckSec =
        Number(
          mav2ReportingForm.movementCheckSec
        )

      if (
        !Number.isInteger(
          movementCheckSec
        ) ||
        movementCheckSec < 5 ||
        movementCheckSec > 300
      ) {
        setMav2ReportingError(
          'Movement check must be a whole number between 5 and 300 seconds.'
        )
        return
      }

      setMav2ReportingSaving(true)
      setMav2ReportingError('')

      try {
        const res =
          await fetch(
            `${API_BASE}/api/assets/${reportingAsset.id}`,
            {
              method: 'PATCH',
              headers: {
                'Content-Type':
                  'application/json',
                Authorization:
                  `Bearer ${token}`
              },
              body: JSON.stringify({
                mav2LocationMovingSec:
                  values.locationMovingMin * 60,
                mav2TemperatureMovingSec:
                  values.temperatureMovingMin * 60,
                mav2LocationParkedSec:
                  values.locationParkedMin * 60,
                mav2TemperatureParkedSec:
                  values.temperatureParkedMin * 60,
                mav2MovementCheckSec:
                  movementCheckSec
              })
            }
          )

        const data =
          await res.json()

        if (res.status === 401) {
          handleLogout()
          return
        }

        if (!res.ok || !data.ok) {
          setMav2ReportingError(
            data.message ||
            'Unable to save MAV2 reporting settings.'
          )
          return
        }

        setAssets(
          (currentAssets) =>
            currentAssets.map(
              (asset) =>
                asset.id ===
                  data.asset.id
                  ? data.asset
                  : asset
            )
        )

        setMav2AdminData(
          (current: any) => ({
            ...current,
            assets: (
              current.assets || []
            ).map(
              (asset: any) =>
                asset.id ===
                  data.asset.id
                  ? {
                      ...asset,
                      ...data.asset
                    }
                  : asset
            )
          })
        )

        setMav2ReportingTarget(
          data.asset
        )
        setMav2ReportingOpen(false)
      } catch {
        setMav2ReportingError(
          'Unable to connect to MAVTRACK.'
        )
      } finally {
        setMav2ReportingSaving(false)
      }
    }

  const openTemperatureLimits = () => {
    if (!selectedAsset) {
      return
    }

    setTemperatureLimitsError('')

    // If an active dispatch defines temperature limits,
    // show those limits here so Asset + Dispatch remain
    // synchronized in the UI.
    const effectiveMinC =
      selectedActiveDispatch
        ?.temperatureMinC != null
        ? Number(
            selectedActiveDispatch.temperatureMinC
          )
        : selectedAsset.temperatureMinC != null
          ? Number(
              selectedAsset.temperatureMinC
            )
          : null

    const effectiveMaxC =
      selectedActiveDispatch
        ?.temperatureMaxC != null
        ? Number(
            selectedActiveDispatch.temperatureMaxC
          )
        : selectedAsset.temperatureMaxC != null
          ? Number(
              selectedAsset.temperatureMaxC
            )
          : null

    setTemperatureMinF(
      effectiveMinC != null
        ? celsiusToFahrenheit(
            effectiveMinC
          ).toFixed(1)
        : ''
    )

    setTemperatureMaxF(
      effectiveMaxC != null
        ? celsiusToFahrenheit(
            effectiveMaxC
          ).toFixed(1)
        : ''
    )

    setTemperatureAlertsEnabled(
      Boolean(
        (
          selectedActiveDispatch &&
          effectiveMinC != null &&
          effectiveMaxC != null
        ) ||
        selectedAsset
          .temperatureAlertsEnabled
      )
    )

    setTemperatureAlertEmail(
      selectedAsset
        .temperatureAlertEmail ||
      ''
    )

    setTemperatureLimitsOpen(true)
  }

  const handleSaveTemperatureLimits =
    async () => {
      const token =
        localStorage.getItem(
          'maverick_token'
        )

      if (!selectedAsset?.id) {
        setTemperatureLimitsError(
          'Asset information is not loaded yet.'
        )
        return
      }

      if (!token) {
        setTemperatureLimitsError(
          'Your session has expired.'
        )
        return
      }

      const cleanMin =
        temperatureMinF.trim()

      const cleanMax =
        temperatureMaxF.trim()

      const minF =
        cleanMin === ''
          ? null
          : Number(cleanMin)

      const maxF =
        cleanMax === ''
          ? null
          : Number(cleanMax)

      if (
        minF !== null &&
        !Number.isFinite(minF)
      ) {
        setTemperatureLimitsError(
          'Enter a valid minimum temperature.'
        )
        return
      }

      if (
        maxF !== null &&
        !Number.isFinite(maxF)
      ) {
        setTemperatureLimitsError(
          'Enter a valid maximum temperature.'
        )
        return
      }

      if (
        minF !== null &&
        maxF !== null &&
        minF >= maxF
      ) {
        setTemperatureLimitsError(
          'Minimum temperature must be lower than maximum temperature.'
        )
        return
      }

      if (
        temperatureAlertsEnabled &&
        (
          minF === null ||
          maxF === null
        )
      ) {
        setTemperatureLimitsError(
          'Set both minimum and maximum temperatures before enabling alerts.'
        )
        return
      }

      if (
        temperatureAlertsEnabled &&
        temperatureAlertEmail.trim() &&
        !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(
          temperatureAlertEmail.trim()
        )
      ) {
        setTemperatureLimitsError(
          'Enter a valid notification email.'
        )
        return
      }

      const temperatureMinC =
        minF === null
          ? null
          : fahrenheitToCelsius(
              minF
            )

      const temperatureMaxC =
        maxF === null
          ? null
          : fahrenheitToCelsius(
              maxF
            )

      setTemperatureLimitsSaving(true)
      setTemperatureLimitsError('')

      try {
        const res =
          await fetch(
            `${API_BASE}/api/assets/${selectedAsset.id}`,
            {
              method: 'PATCH',
              headers: {
                'Content-Type':
                  'application/json',
                Authorization:
                  `Bearer ${token}`
              },
              body: JSON.stringify({
                temperatureMinC,
                temperatureMaxC,
                temperatureAlertsEnabled,
                temperatureAlertEmail:
                  temperatureAlertEmail.trim() ||
                  null
              })
            }
          )

        const data =
          await res.json()

        if (res.status === 401) {
          handleLogout()
          return
        }

        if (!res.ok || !data.ok) {
          setTemperatureLimitsError(
            data.message ||
            'Unable to save temperature limits.'
          )
          return
        }

        setAssets(
          (currentAssets) =>
            currentAssets.map(
              (asset) =>
                asset.id ===
                  data.asset.id
                  ? data.asset
                  : asset
            )
        )

        setTemperatureLimitsOpen(false)
      } catch {
        setTemperatureLimitsError(
          'Unable to connect to MAVTRACK.'
        )
      } finally {
        setTemperatureLimitsSaving(false)
      }
    }

  const speedAlertRecipientList =
    speedAlertEmails
      .split(/[;,]/)
      .map((item) =>
        item.trim()
      )
      .filter(Boolean)

  const openSpeedLimit = () => {
    if (!selectedAsset) {
      return
    }

    setSpeedAlertError('')
    setSpeedAlertEmailDraft('')
    setSpeedLimitMph(
      selectedAsset.speedLimitMph != null
        ? String(
            selectedAsset.speedLimitMph
          )
        : ''
    )
    setSpeedAlertsEnabled(
      Boolean(
        selectedAsset.speedAlertsEnabled
      )
    )
    setSpeedAlertEmails(
      selectedAsset.speedAlertEmails ||
      ''
    )
    setSpeedLimitOpen(true)
  }

  const addSpeedAlertEmail = () => {
    const email =
      speedAlertEmailDraft
        .trim()
        .toLowerCase()

    if (
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(
        email
      )
    ) {
      setSpeedAlertError(
        'Enter a valid email address.'
      )
      return
    }

    const existing =
      speedAlertRecipientList.map(
        (item) =>
          item.toLowerCase()
      )

    if (existing.includes(email)) {
      setSpeedAlertError(
        'That email is already in the recipient list.'
      )
      return
    }

    setSpeedAlertEmails(
      [
        ...speedAlertRecipientList,
        email
      ].join(', ')
    )
    setSpeedAlertEmailDraft('')
    setSpeedAlertError('')
  }

  const removeSpeedAlertEmail = (
    email: string
  ) => {
    setSpeedAlertEmails(
      speedAlertRecipientList
        .filter(
          (item) =>
            item !== email
        )
        .join(', ')
    )
    setSpeedAlertError('')
  }

  const handleSaveSpeedAlert =
    async () => {
      const token =
        localStorage.getItem(
          'maverick_token'
        )

      if (!selectedAsset?.id) {
        setSpeedAlertError(
          'Asset information is not loaded yet.'
        )
        return
      }

      if (!token) {
        setSpeedAlertError(
          'Your session has expired.'
        )
        return
      }

      const cleanLimit =
        speedLimitMph.trim()

      const limit =
        cleanLimit === ''
          ? null
          : Number(cleanLimit)

      if (
        limit !== null &&
        (
          !Number.isFinite(limit) ||
          limit <= 0 ||
          limit > 150
        )
      ) {
        setSpeedAlertError(
          'Speed limit must be between 1 and 150 mph.'
        )
        return
      }

      if (
        speedAlertsEnabled &&
        limit === null
      ) {
        setSpeedAlertError(
          'Set a speed limit before enabling alerts.'
        )
        return
      }

      const recipients =
        Array.from(
          new Set(
            [
              ...speedAlertEmails
                .split(/[;,]/),
              speedAlertEmailDraft
            ]
              .map((item) =>
                item
                  .trim()
                  .toLowerCase()
              )
              .filter(Boolean)
          )
        )

      if (
        speedAlertsEnabled &&
        recipients.length === 0
      ) {
        setSpeedAlertError(
          'Add at least one alert recipient.'
        )
        return
      }

      if (
        recipients.some(
          (email) =>
            !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(
              email
            )
        )
      ) {
        setSpeedAlertError(
          'One or more recipient emails are invalid.'
        )
        return
      }

      setSpeedAlertSaving(true)
      setSpeedAlertError('')

      try {
        const res =
          await fetch(
            `${API_BASE}/api/assets/${selectedAsset.id}`,
            {
              method: 'PATCH',
              headers: {
                'Content-Type':
                  'application/json',
                Authorization:
                  `Bearer ${token}`
              },
              body: JSON.stringify({
                speedLimitMph:
                  limit,
                speedAlertsEnabled,
                speedAlertEmails:
                  recipients.length
                    ? recipients.join(', ')
                    : null
              })
            }
          )

        const data =
          await res.json()

        if (res.status === 401) {
          handleLogout()
          return
        }

        if (!res.ok || !data.ok) {
          setSpeedAlertError(
            data.message ||
            'Unable to save speed alert settings.'
          )
          return
        }

        setAssets(
          (currentAssets) =>
            currentAssets.map(
              (asset) =>
                asset.id ===
                  data.asset.id
                  ? data.asset
                  : asset
            )
        )

        setSpeedLimitOpen(false)
        setSpeedAlertEmailDraft('')
      } catch {
        setSpeedAlertError(
          'Unable to connect to MAVTRACK.'
        )
      } finally {
        setSpeedAlertSaving(false)
      }
    }

  const handleClearSpeedLimit =
    async () => {
      const token =
        localStorage.getItem(
          'maverick_token'
        )

      if (!selectedAsset?.id || !token) {
        setSpeedAlertError(
          'Asset or session information is unavailable.'
        )
        return
      }

      setSpeedAlertSaving(true)
      setSpeedAlertError('')

      try {
        const res =
          await fetch(
            `${API_BASE}/api/assets/${selectedAsset.id}`,
            {
              method: 'PATCH',
              headers: {
                'Content-Type':
                  'application/json',
                Authorization:
                  `Bearer ${token}`
              },
              body: JSON.stringify({
                speedLimitMph: null,
                speedAlertsEnabled:
                  false,
                speedAlertEmails: null
              })
            }
          )

        const data =
          await res.json()

        if (res.status === 401) {
          handleLogout()
          return
        }

        if (!res.ok || !data.ok) {
          setSpeedAlertError(
            data.message ||
            'Unable to remove speed limit settings.'
          )
          return
        }

        setAssets(
          (currentAssets) =>
            currentAssets.map(
              (asset) =>
                asset.id ===
                  data.asset.id
                  ? data.asset
                  : asset
            )
        )

        setSpeedLimitMph('')
        setSpeedAlertsEnabled(false)
        setSpeedAlertEmails('')
        setSpeedAlertEmailDraft('')
        setSpeedLimitOpen(false)
      } catch {
        setSpeedAlertError(
          'Unable to connect to MAVTRACK.'
        )
      } finally {
        setSpeedAlertSaving(false)
      }
    }

  const handleClearTemperatureLimits =
    async () => {
      const token =
        localStorage.getItem(
          'maverick_token'
        )

      if (!selectedAsset?.id || !token) {
        setTemperatureLimitsError(
          'Asset or session information is unavailable.'
        )
        return
      }

      setTemperatureLimitsSaving(true)
      setTemperatureLimitsError('')

      try {
        const res =
          await fetch(
            `${API_BASE}/api/assets/${selectedAsset.id}`,
            {
              method: 'PATCH',
              headers: {
                'Content-Type':
                  'application/json',
                Authorization:
                  `Bearer ${token}`
              },
              body: JSON.stringify({
                temperatureMinC: null,
                temperatureMaxC: null,
                temperatureAlertsEnabled:
                  false
              })
            }
          )

        const data =
          await res.json()

        if (res.status === 401) {
          handleLogout()
          return
        }

        if (!res.ok || !data.ok) {
          setTemperatureLimitsError(
            data.message ||
            'Unable to remove temperature limits.'
          )
          return
        }

        setAssets(
          (currentAssets) =>
            currentAssets.map(
              (asset) =>
                asset.id ===
                  data.asset.id
                  ? data.asset
                  : asset
            )
        )

        setTemperatureMinF('')
        setTemperatureMaxF('')
        setTemperatureAlertsEnabled(
          false
        )
        setTemperatureLimitsOpen(false)
      } catch {
        setTemperatureLimitsError(
          'Unable to connect to MAVTRACK.'
        )
      } finally {
        setTemperatureLimitsSaving(false)
      }
    }

  const getHistoryWindow = (
    range: HistoryRange,
    customDate = historyCustomDate
  ) => {
    const end = new Date()
    const start = new Date()

    if (range === 'today') {
      start.setHours(0, 0, 0, 0)
    } else if (range === 'yesterday') {
      start.setDate(start.getDate() - 1)
      start.setHours(0, 0, 0, 0)
      end.setDate(end.getDate() - 1)
      end.setHours(23, 59, 59, 999)
    } else if (range === '30days') {
      start.setDate(start.getDate() - 29)
      start.setHours(0, 0, 0, 0)
    } else if (range === 'custom') {
      const parsed =
        /^\d{4}-\d{2}-\d{2}$/.test(
          customDate
        )
          ? customDate
          : [
              end.getFullYear(),
              String(
                end.getMonth() + 1
              ).padStart(2, '0'),
              String(
                end.getDate()
              ).padStart(2, '0')
            ].join('-')

      const [year, month, day] =
        parsed
          .split('-')
          .map(Number)

      const selectedStart =
        new Date(
          year,
          month - 1,
          day,
          0,
          0,
          0,
          0
        )

      const selectedEnd =
        new Date(
          year,
          month - 1,
          day,
          23,
          59,
          59,
          999
        )

      return {
        from: selectedStart.toISOString(),
        to: selectedEnd.toISOString()
      }
    } else {
      start.setDate(start.getDate() - 6)
      start.setHours(0, 0, 0, 0)
    }

    return {
      from: start.toISOString(),
      to: end.toISOString()
    }
  }

  const loadHistory = useCallback(
    async (
      range: HistoryRange =
        historyRange,
      customDate = historyCustomDate
    ) => {
      const token =
        localStorage.getItem(
          'maverick_token'
        )

      const deviceId =
        selectedDeviceId ||
        telemetry?.deviceId

      if (!token || !deviceId) {
        return
      }

      const {
        from,
        to
      } = getHistoryWindow(
        range,
        customDate
      )

      const requestId = ++historyRequestRef.current
      setHistoryLoading(true)
      setHistoryError('')
      setSelectedHistoryTripId('all')

      try {
        const params =
          new URLSearchParams({
            deviceId,
            from,
            to
          })

        const res =
          await fetch(
            `${API_BASE}/api/telemetry/history?${params.toString()}`,
            {
              headers: {
                Authorization:
                  `Bearer ${token}`
              }
            }
          )

        const data =
          await res.json()

        if (requestId !== historyRequestRef.current) return

        if (res.status === 401) {
          handleLogout()
          return
        }

        if (!res.ok || !data.ok) {
          setHistoryPoints([])
          setHistoryError(
            data.message ||
            'Unable to load trip history.'
          )
          return
        }

        if (data.truncated) {
          setHistoryError('Showing the first 50,000 readings. Select a shorter date range for the complete history.')
        }

        setHistoryPoints(
          (data.points || []).map(
            (point: any) => ({
              id: Number(point.id),
              latitude:
                point.latitude == null
                  ? null
                  : Number(point.latitude),
              longitude:
                point.longitude == null
                  ? null
                  : Number(point.longitude),
              timestamp:
                String(point.timestamp),
              temperature:
                point.temperature == null ? NaN : Number(point.temperature),
              altitude:
                point.altitude == null
                  ? null
                  : Number(point.altitude),
              speedKph:
                point.speedKph == null
                  ? null
                  : Number(point.speedKph),
              movementStatus:
                point.movementStatus == null
                  ? null
                  : String(
                      point.movementStatus
                    )
            })
          )
        )
      } catch {
        if (requestId !== historyRequestRef.current) return
        setHistoryPoints([])
        setHistoryError(
          'Unable to connect to MAVTRACK.'
        )
      } finally {
        if (requestId === historyRequestRef.current) setHistoryLoading(false)
      }
    },
    [
      historyRange,
      historyCustomDate,
      selectedDeviceId,
      telemetry?.deviceId
    ]
  )

  const loadHistoryActivityMonth = async (
    monthKey = historyCalendarMonth
  ) => {
    const token =
      localStorage.getItem(
        'maverick_token'
      )

    const deviceId =
      selectedDeviceId ||
      telemetry?.deviceId

    if (!token || !deviceId) {
      return
    }

    const [year, month] =
      monthKey.split('-').map(Number)

    if (!year || !month) {
      return
    }

    const monthStart =
      new Date(
        year,
        month - 1,
        1,
        0,
        0,
        0,
        0
      )

    const nextMonth =
      new Date(
        year,
        month,
        1,
        0,
        0,
        0,
        0
      )

    const monthEnd =
      new Date(
        nextMonth.getTime() - 1
      )

    setHistoryCalendarLoading(true)

    try {
      const params =
        new URLSearchParams({
          deviceId,
          from:
            monthStart.toISOString(),
          to:
            monthEnd.toISOString()
        })

      const res =
        await fetch(
          `${API_BASE}/api/telemetry/history?${params.toString()}`,
          {
            headers: {
              Authorization:
                `Bearer ${token}`
            }
          }
        )

      const data =
        await res.json()

      if (res.status === 401) {
        handleLogout()
        return
      }

      if (!res.ok || !data.ok) {
        setHistoryActivityDays({})
        return
      }

      const counts:
        Record<string, number> = {}

      ;(data.points || []).forEach(
        (point: any) => {
          const date =
            new Date(
              String(
                point.timestamp
              )
            )

          if (
            Number.isNaN(
              date.getTime()
            )
          ) {
            return
          }

          const key =
            `${date.getFullYear()}-${String(
              date.getMonth() + 1
            ).padStart(2, '0')}-${String(
              date.getDate()
            ).padStart(2, '0')}`

          if (
            key.startsWith(
              monthKey
            )
          ) {
            counts[key] =
              (counts[key] || 0) + 1
          }
        }
      )

      setHistoryActivityDays(
        counts
      )

      const activeDates =
        Object.keys(counts).sort()

      if (
        activeDates.length > 0 &&
        !counts[
          historyCustomDate
        ]
      ) {
        const latestDate =
          activeDates[
            activeDates.length - 1
          ]

        setHistoryCustomDate(
          latestDate
        )

        void loadHistory(
          'custom',
          latestDate
        )
      }
    } catch {
      setHistoryActivityDays({})
    } finally {
      setHistoryCalendarLoading(
        false
      )
    }
  }

  const openTripHistory = () => {
    setHistoryOpen(true)
    loadHistory(
      historyRange,
      historyCustomDate
    )

    if (
      historyRange === 'custom'
    ) {
      const monthKey =
        historyCustomDate.slice(
          0,
          7
        )

      setHistoryCalendarMonth(
        monthKey
      )

      void loadHistoryActivityMonth(
        monthKey
      )
    }
  }

  const generateReport =
    async (
      rangeOverride?: HistoryRange,
      customDateOverride?: string
    ) => {
      const token =
        localStorage.getItem(
          'maverick_token'
        )

      const deviceId =
        selectedDeviceId ||
        telemetry?.deviceId

      if (!token) {
        setReportError(
          'Your session has expired.'
        )
        return
      }

      if (!deviceId) {
        setReportError(
          'Select an asset before generating a report.'
        )
        setReportPoints([])
        return
      }

      const effectiveRange =
        rangeOverride ??
        reportRange

      const effectiveCustomDate =
        customDateOverride ??
        reportCustomDate

      const {
        from,
        to
      } = getHistoryWindow(
        effectiveRange,
        effectiveCustomDate
      )

      setReportLoading(true)
      setReportError('')

      try {
        const params =
          new URLSearchParams({
            deviceId,
            from,
            to
          })

        const res =
          await fetch(
            `${API_BASE}/api/telemetry/history?${params.toString()}`,
            {
              headers: {
                Authorization:
                  `Bearer ${token}`
              }
            }
          )

        const data =
          await res.json()

        if (res.status === 401) {
          handleLogout()
          return
        }

        if (!res.ok || !data.ok) {
          setReportPoints([])
          setReportError(
            data.message ||
            'Unable to generate report.'
          )
          return
        }

        const points: HistoryPoint[] =
          (data.points || []).map(
            (point: any) => ({
              id: Number(point.id),
              latitude:
                point.latitude == null
                  ? null
                  : Number(
                      point.latitude
                    ),
              longitude:
                point.longitude == null
                  ? null
                  : Number(
                      point.longitude
                    ),
              timestamp:
                String(point.timestamp),
              temperature:
                point.temperature == null ? NaN : Number(point.temperature),
              altitude:
                point.altitude == null
                  ? null
                  : Number(
                      point.altitude
                    ),
              speedKph:
                point.speedKph == null
                  ? null
                  : Number(
                      point.speedKph
                    ),
              movementStatus:
                point.movementStatus == null
                  ? null
                  : String(
                      point.movementStatus
                    )
            })
          )

        setReportPoints(points)
        if (data.truncated) {
          setReportError('This report contains only the first 50,000 readings. Select a shorter date range for a complete report.')
        }
        setReportGeneratedAt(
          new Date().toISOString()
        )
      } catch {
        setReportPoints([])
        setReportError(
          'Unable to connect to MAVTRACK.'
        )
      } finally {
        setReportLoading(false)
      }
    }

  const exportReportPdf = () => {
    if (reportPoints.length === 0) {
      setReportError(
        'Generate the report before exporting it.'
      )
      return
    }

    const originalTitle =
      document.title

    const safeAssetName =
      (
        selectedAsset?.name ||
        selectedDeviceId ||
        'MAVTRACK'
      )
        .replace(
          /[^a-zA-Z0-9-_]+/g,
          '-'
        )

    document.title =
      `MAVTRACK-${safeAssetName}-Telemetry-Report`

    window.print()

    window.setTimeout(() => {
      document.title =
        originalTitle
    }, 500)
  }

  const exportReportCsv = () => {
    if (reportPoints.length === 0) {
      setReportError(
        'Generate the report before exporting it.'
      )
      return
    }

    const rows = [
      [
        'Date / Time',
        'Temperature F',
        'Speed mph',
        'Movement',
        'Latitude',
        'Longitude'
      ],
      ...reportPoints.map((point) => [
        new Date(point.timestamp).toLocaleString(),
        celsiusToFahrenheit(
          Number(point.temperature)
        ).toFixed(2),
        point.speedKph != null
          ? (
              Number(point.speedKph) *
              0.621371
            ).toFixed(1)
          : '',
        point.movementStatus || '',
        point.latitude != null
          ? Number(point.latitude).toFixed(6)
          : '',
        point.longitude != null
          ? Number(point.longitude).toFixed(6)
          : ''
      ])
    ]

    const csv = rows
      .map((row) =>
        row
          .map((value) =>
            `"${String(value).replace(/"/g, '""')}"`
          )
          .join(',')
      )
      .join('\n')

    const blob =
      new Blob(
        [csv],
        {
          type:
            'text/csv;charset=utf-8'
        }
      )

    const url =
      URL.createObjectURL(blob)

    const anchor =
      document.createElement('a')

    const safeAssetName =
      (
        selectedAsset?.name ||
        selectedDeviceId ||
        'MAVTRACK'
      ).replace(
        /[^a-zA-Z0-9-_]+/g,
        '-'
      )

    anchor.href = url
    anchor.download =
      `MAVTRACK-${safeAssetName}-Telemetry.csv`
    document.body.appendChild(anchor)
    anchor.click()
    anchor.remove()
    URL.revokeObjectURL(url)
  }

  const handleHistoryRangeChange = (
    range: HistoryRange
  ) => {
    setHistoryRange(range)

    if (range === 'custom') {
      const monthKey =
        historyCustomDate.slice(
          0,
          7
        )

      setHistoryCalendarMonth(
        monthKey
      )

      void loadHistoryActivityMonth(
        monthKey
      )

      return
    }

    loadHistory(
      range,
      historyCustomDate
    )
  }

  const stepHistoryCalendarMonth = (
    offset: number
  ) => {
    const [year, month] =
      historyCalendarMonth
        .split('-')
        .map(Number)

    const next =
      new Date(
        year,
        month - 1 + offset,
        1
      )

    const nextKey =
      `${next.getFullYear()}-${String(
        next.getMonth() + 1
      ).padStart(2, '0')}`

    setHistoryCalendarMonth(
      nextKey
    )

    void loadHistoryActivityMonth(
      nextKey
    )
  }

  const [
    historyCalendarYear,
    historyCalendarMonthNumber
  ] = historyCalendarMonth
    .split('-')
    .map(Number)

  const historyCalendarFirstDay =
    new Date(
      historyCalendarYear,
      historyCalendarMonthNumber - 1,
      1
    ).getDay()

  const historyCalendarDaysInMonth =
    new Date(
      historyCalendarYear,
      historyCalendarMonthNumber,
      0
    ).getDate()

  const historyCalendarCells =
    Array.from(
      {
        length:
          historyCalendarFirstDay +
          historyCalendarDaysInMonth
      },
      (_, index) => {
        if (
          index <
          historyCalendarFirstDay
        ) {
          return null
        }

        const day =
          index -
          historyCalendarFirstDay +
          1

        const key =
          `${historyCalendarMonth}-${String(
            day
          ).padStart(2, '0')}`

        return {
          day,
          key,
          count:
            historyActivityDays[
              key
            ] || 0
        }
      }
    )

  const historyCalendarMonthLabel =
    new Date(
      historyCalendarYear,
      historyCalendarMonthNumber - 1,
      1
    ).toLocaleDateString(
      undefined,
      {
        month: 'long',
        year: 'numeric'
      }
    )

  const openTemperatureReportFromHistory =
    () => {
      setReportRange(
        historyRange
      )

      setReportCustomDate(
        historyRange === 'custom'
          ? historyCustomDate
          : ''
      )

      setHistoryOpen(false)
      setActiveView('reports')

      void generateReport(
        historyRange,
        historyCustomDate
      )
    }

  const historyGpsPoints =
    historyPoints.filter(
      (point) =>
        point.latitude != null &&
        point.longitude != null
    )

  const buildHistoryTrips = (
    points: HistoryPoint[]
  ): HistoryTrip[] => {
    if (points.length < 2) {
      return []
    }

    const trips: HistoryTrip[] = []
    let current: HistoryPoint[] = []

    const flush = () => {
      if (current.length < 2) {
        current = []
        return
      }

      const distance =
        current.reduce(
          (total, point, index) => {
            if (index === 0) {
              return 0
            }

            const previous =
              current[index - 1]

            if (
              previous.latitude == null ||
              previous.longitude == null ||
              point.latitude == null ||
              point.longitude == null
            ) {
              return total
            }

            return total +
              distanceMiles(
                previous.latitude,
                previous.longitude,
                point.latitude,
                point.longitude
              )
          },
          0
        )

      const tripStartMs = new Date(current[0].timestamp).getTime()
      const tripEndMs = new Date(
        current[current.length - 1].timestamp
      ).getTime()
      const durationMinutes = Math.max(
        0,
        (tripEndMs - tripStartMs) / 60000
      )

      // Ignore GPS drift / tiny repositioning. A trip must either
      // cover a meaningful distance for a few minutes, or be
      // clearly long enough to be a real movement segment.
      const isRealTrip =
        (distance >= 0.75 && durationMinutes >= 3) ||
        distance >= 2

      if (isRealTrip) {
        trips.push({
          id: trips.length + 1,
          points: current,
          start: current[0].timestamp,
          end:
            current[
              current.length - 1
            ].timestamp,
          distanceMiles: distance
        })
      }

      current = []
    }

    points.forEach(
      (point, index) => {
        if (index === 0) {
          current = [point]
          return
        }

        const previous =
          points[index - 1]

        const previousTime =
          new Date(
            previous.timestamp
          ).getTime()

        const currentTime =
          new Date(
            point.timestamp
          ).getTime()

        const gapMinutes =
          (currentTime - previousTime) /
          60000

        const stepDistance =
          previous.latitude != null &&
          previous.longitude != null &&
          point.latitude != null &&
          point.longitude != null
            ? distanceMiles(
                previous.latitude,
                previous.longitude,
                point.latitude,
                point.longitude
              )
            : 0

        const movingSignal =
          String(
            point.movementStatus || ''
          ).toUpperCase() === 'MOVING' ||
          (point.speedKph ?? 0) >= 5 ||
          stepDistance >= 0.03

        const shouldBreak =
          gapMinutes > 15 ||
          (!movingSignal &&
            current.length > 1 &&
            gapMinutes > 5)

        if (shouldBreak) {
          flush()
          current = [previous, point]
        } else {
          if (current.length === 0) {
            current = [previous]
          }
          current.push(point)
        }
      }
    )

    flush()
    return trips
  }

  const historyTrips =
    buildHistoryTrips(
      historyGpsPoints
    )

  const calculateHistoryDistance = (
    points: HistoryPoint[]
  ) =>
    points.reduce(
      (total, point, index) => {
        if (index === 0) {
          return 0
        }

        const previous =
          points[index - 1]

        if (
          previous.latitude == null ||
          previous.longitude == null ||
          point.latitude == null ||
          point.longitude == null
        ) {
          return total
        }

        return total +
          distanceMiles(
            previous.latitude,
            previous.longitude,
            point.latitude,
            point.longitude
          )
      },
      0
    )

  const buildTripLegs = (
    trip: HistoryTrip | null
  ): HistoryLeg[] => {
    if (!trip || trip.points.length < 6) {
      return []
    }

    const startPoint = trip.points[0]

    if (
      startPoint.latitude == null ||
      startPoint.longitude == null
    ) {
      return []
    }

    const distancesFromStart =
      trip.points.map((point) =>
        point.latitude == null ||
        point.longitude == null
          ? 0
          : distanceMiles(
              startPoint.latitude as number,
              startPoint.longitude as number,
              point.latitude,
              point.longitude
            )
      )

    const maxDistance =
      Math.max(...distancesFromStart)

    if (maxDistance < 1) {
      return []
    }

    const nearTurnaroundIndexes =
      distancesFromStart
        .map((value, index) => ({
          value,
          index
        }))
        .filter(
          ({ value }) =>
            value >= maxDistance * 0.97
        )
        .map(({ index }) => index)

    if (nearTurnaroundIndexes.length === 0) {
      return []
    }

    const firstTurn =
      nearTurnaroundIndexes[0]
    const lastTurn =
      nearTurnaroundIndexes[
        nearTurnaroundIndexes.length - 1
      ]
    const turnaroundIndex =
      Math.round(
        (firstTurn + lastTurn) / 2
      )

    const minEdge =
      Math.max(2, Math.floor(trip.points.length * 0.15))
    const maxEdge =
      Math.min(
        trip.points.length - 3,
        Math.ceil(trip.points.length * 0.85)
      )

    if (
      turnaroundIndex < minEdge ||
      turnaroundIndex > maxEdge
    ) {
      return []
    }

    const outboundPoints =
      trip.points.slice(0, turnaroundIndex + 1)
    const returnPoints =
      trip.points.slice(turnaroundIndex)

    const outboundDistance =
      calculateHistoryDistance(outboundPoints)
    const returnDistance =
      calculateHistoryDistance(returnPoints)

    const endPoint =
      trip.points[trip.points.length - 1]
    const endDistanceFromStart =
      endPoint.latitude == null ||
      endPoint.longitude == null
        ? maxDistance
        : distanceMiles(
            startPoint.latitude,
            startPoint.longitude,
            endPoint.latitude,
            endPoint.longitude
          )

    const looksLikeReturn =
      endDistanceFromStart <= maxDistance * 0.65 &&
      outboundDistance >= 0.75 &&
      returnDistance >= 0.75

    if (!looksLikeReturn) {
      return []
    }

    return [
      {
        id: 'outbound',
        label: 'Outbound',
        points: outboundPoints,
        start: outboundPoints[0].timestamp,
        end: outboundPoints[outboundPoints.length - 1].timestamp,
        distanceMiles: outboundDistance
      },
      {
        id: 'return',
        label: 'Return',
        points: returnPoints,
        start: returnPoints[0].timestamp,
        end: returnPoints[returnPoints.length - 1].timestamp,
        distanceMiles: returnDistance
      }
    ]
  }

  const selectedHistoryTrip =
    selectedHistoryTripId === 'all'
      ? null
      : historyTrips.find(
          (trip) =>
            trip.id === selectedHistoryTripId
        ) || null

  const selectedTripLegs =
    buildTripLegs(selectedHistoryTrip)

  const selectedHistoryLeg =
    selectedHistoryLegId === 'all'
      ? null
      : selectedTripLegs.find(
          (leg) =>
            leg.id === selectedHistoryLegId
        ) || null

  const displayedHistoryPoints =
    selectedHistoryTripId === 'all'
      ? historyGpsPoints
      : selectedHistoryLeg?.points ||
        selectedHistoryTrip?.points ||
        []

  const historyLatLngs =
    displayedHistoryPoints.map(
      (point) => [
        point.latitude as number,
        point.longitude as number
      ] as [number, number]
    )

  const rawHistorySegments =
    selectedHistoryTripId === 'all'
      ? historyTrips.map(
          (trip) =>
            trip.points.map(
              (point) => [
                point.latitude as number,
                point.longitude as number
              ] as [number, number]
            )
        )
      : historyLatLngs.length > 1
        ? [historyLatLngs]
        : []

  useEffect(() => {
    if (!historyOpen) {
      setHistoryRoadTracks([])
      return
    }

    const tracks =
      selectedHistoryTripId === 'all'
        ? historyTrips.map((trip) => ({
            id: `trip-${trip.id}`,
            points: trip.points.map((point) => ({
              latitude: point.latitude as number,
              longitude: point.longitude as number,
              timestamp: point.timestamp
            }))
          }))
        : (() => {
            const trip = historyTrips.find(
              (candidate) =>
                candidate.id ===
                selectedHistoryTripId
            )

            const activePoints =
              selectedHistoryLeg?.points ||
              trip?.points ||
              []

            return trip && activePoints.length > 1
              ? [{
                  id: `trip-${trip.id}-${selectedHistoryLegId}`,
                  points: activePoints.map((point) => ({
                    latitude: point.latitude as number,
                    longitude: point.longitude as number,
                    timestamp: point.timestamp
                  }))
                }]
              : []
          })()

    if (tracks.length === 0) {
      setHistoryRoadTracks([])
      return
    }

    let cancelled = false
    setRoadMatchLoading(true)

    requestRoadMatch(tracks)
      .then((matched) => {
        if (!cancelled) {
          setHistoryRoadTracks(matched)
        }
      })
      .catch(() => {
        if (!cancelled) {
          setHistoryRoadTracks([])
        }
      })
      .finally(() => {
        if (!cancelled) {
          setRoadMatchLoading(false)
        }
      })

    return () => {
      cancelled = true
    }
  }, [
    historyOpen,
    historyPoints,
    selectedHistoryTripId,
    selectedHistoryLegId,
    requestRoadMatch
  ])

  const historyDisplaySegments =
    historyRoadTracks.length > 0
      ? historyRoadTracks.flatMap(
          (track) => track.segments
        )
      : rawHistorySegments

  const historyDirectionArrows =
    buildHistoryDirectionArrows(
      historyDisplaySegments
    )

  const historyDisplayedMapPoints =
    historyDisplaySegments.length > 0
      ? historyDisplaySegments.flat()
      : historyLatLngs

  const historyDistanceMiles =
    displayedHistoryPoints.reduce(
      (total, point, index) => {
        if (index === 0) {
          return 0
        }

        const previous =
          displayedHistoryPoints[
            index - 1
          ]

        return total +
          distanceMiles(
            previous.latitude as number,
            previous.longitude as number,
            point.latitude as number,
            point.longitude as number
          )
      },
      0
    )

  const pointsWithSpeed =
    displayedHistoryPoints.filter(
      (point) =>
        point.speedKph != null &&
        Number.isFinite(
          point.speedKph
        )
    )

  const historyAverageSpeedMph =
    pointsWithSpeed.length > 0
      ? pointsWithSpeed.reduce(
          (total, point) =>
            total +
            (point.speedKph as number) *
              0.621371,
          0
        ) /
        pointsWithSpeed.length
      : 0

  const temperatureHistoryWindow =
    selectedHistoryLeg ||
    selectedHistoryTrip

  const displayedTemperaturePoints =
    temperatureHistoryWindow == null
      ? historyPoints
      : historyPoints.filter((point) => {
          const time = new Date(
            point.timestamp
          ).getTime()
          return (
            time >= new Date(
              temperatureHistoryWindow.start
            ).getTime() &&
            time <= new Date(
              temperatureHistoryWindow.end
            ).getTime()
          )
        })

  const historyTemperaturesF =
    displayedTemperaturePoints
      .map(
        (point) =>
          point.temperature *
            9 /
            5 +
          32
      )
      .filter(Number.isFinite)

  const historyMinTemperatureF =
    historyTemperaturesF.length > 0
      ? Math.min(
          ...historyTemperaturesF
        )
      : null

  const historyMaxTemperatureF =
    historyTemperaturesF.length > 0
      ? Math.max(
          ...historyTemperaturesF
        )
      : null

  const historyAverageTemperatureF =
    historyTemperaturesF.length > 0
      ? historyTemperaturesF.reduce(
          (total, value) =>
            total + value,
          0
        ) /
        historyTemperaturesF.length
      : null

  const historyLatestTemperatureF =
    displayedTemperaturePoints.length > 0
      ? celsiusToFahrenheit(
          Number(
            displayedTemperaturePoints[
              displayedTemperaturePoints.length - 1
            ].temperature
          )
        )
      : null

  const temperatureChartWidth = 900
  const temperatureChartHeight = 420
  const temperatureChartPadding = 52

  const temperatureChartStartMs =
    displayedTemperaturePoints.length > 0
      ? new Date(
          displayedTemperaturePoints[0].timestamp
        ).getTime()
      : 0

  const temperatureChartEndMs =
    displayedTemperaturePoints.length > 0
      ? new Date(
          displayedTemperaturePoints[
            displayedTemperaturePoints.length - 1
          ].timestamp
        ).getTime()
      : temperatureChartStartMs + 1

  const temperatureChartDurationMs =
    Math.max(
      1,
      temperatureChartEndMs -
        temperatureChartStartMs
    )

  const temperatureMinLimitF =
    selectedAsset?.temperatureMinC == null
      ? null
      : selectedAsset.temperatureMinC *
          9 /
          5 +
        32

  const temperatureMaxLimitF =
    selectedAsset?.temperatureMaxC == null
      ? null
      : selectedAsset.temperatureMaxC *
          9 /
          5 +
        32

  const chartTemperatures =
    historyTemperaturesF.length > 0
      ? [
          ...historyTemperaturesF,
          ...(temperatureMinLimitF == null
            ? []
            : [temperatureMinLimitF]),
          ...(temperatureMaxLimitF == null
            ? []
            : [temperatureMaxLimitF])
        ]
      : []

  const chartMin =
    chartTemperatures.length > 0
      ? Math.floor(
          Math.min(...chartTemperatures) -
            2
        )
      : 0

  const chartMax =
    chartTemperatures.length > 0
      ? Math.ceil(
          Math.max(...chartTemperatures) +
            2
        )
      : 1

  const chartRange =
    Math.max(
      1,
      chartMax - chartMin
    )

  const temperatureChartPoints =
    displayedTemperaturePoints
      .map((point, index) => {
        const temperatureF =
          point.temperature * 9 / 5 + 32

        const pointTimeMs =
          new Date(point.timestamp).getTime()

        const x =
          temperatureChartPadding +
          (pointTimeMs - temperatureChartStartMs) /
            temperatureChartDurationMs *
            (temperatureChartWidth -
              temperatureChartPadding * 2)

        const previousTemperatureF =
          index === 0
            ? null
            : displayedTemperaturePoints[index - 1].temperature * 9 / 5 + 32

        const deltaF =
          previousTemperatureF == null
            ? null
            : temperatureF - previousTemperatureF

        const y =
          temperatureChartPadding +
          (chartMax - temperatureF) /
            chartRange *
            (temperatureChartHeight -
              temperatureChartPadding * 2)

        return {
          ...point,
          temperatureF,
          deltaF,
          x,
          y
        }
      })
      .filter(
        (point) =>
          Number.isFinite(
            point.temperatureF
          )
      )

  const temperaturePolyline =
    temperatureChartPoints
      .map(
        (point) =>
          `${point.x},${point.y}`
      )
      .join(' ')

  const temperatureTimeTicks =
    Array.from({ length: 5 }, (_, index) => {
      const ratio = index / 4
      const timestampMs =
        temperatureChartStartMs +
        temperatureChartDurationMs * ratio

      return {
        x:
          temperatureChartPadding +
          ratio *
            (temperatureChartWidth -
              temperatureChartPadding * 2),
        label: new Date(timestampMs)
          .toLocaleTimeString([], {
            hour: 'numeric',
            minute: '2-digit'
          })
      }
    })

  const significantTemperatureChanges =
    temperatureChartPoints
      .filter(
        (point) =>
          point.deltaF != null &&
          Math.abs(point.deltaF) >= 1.5
      )
      .sort(
        (a, b) =>
          Math.abs(b.deltaF as number) -
          Math.abs(a.deltaF as number)
      )
      .slice(0, 8)
      .sort(
        (a, b) =>
          new Date(a.timestamp).getTime() -
          new Date(b.timestamp).getTime()
      )

  const significantTemperatureChangeIds =
    new Set(
      significantTemperatureChanges.map(
        (point) => point.id
      )
    )

  const reportTemperatureValuesF =
    reportPoints
      .map(
        (point) =>
          celsiusToFahrenheit(
            Number(
              point.temperature
            )
          )
      )
      .filter(
        (value) =>
          Number.isFinite(value)
      )

  const reportGpsPoints =
    reportPoints.filter(
      (point) =>
        point.latitude != null &&
        point.longitude != null
    )

  const reportAverageTempF =
    reportTemperatureValuesF.length > 0
      ? reportTemperatureValuesF.reduce(
          (
            sum,
            value
          ) =>
            sum + value,
          0
        ) /
        reportTemperatureValuesF.length
      : null

  const reportMinTempF =
    reportTemperatureValuesF.length > 0
      ? Math.min(
          ...reportTemperatureValuesF
        )
      : null

  const reportMaxTempF =
    reportTemperatureValuesF.length > 0
      ? Math.max(
          ...reportTemperatureValuesF
        )
      : null

  const reportDistanceMiles =
    reportGpsPoints.reduce(
      (
        total,
        point,
        index
      ) => {
        if (index === 0) {
          return total
        }

        const previous =
          reportGpsPoints[
            index - 1
          ]

        return total +
          distanceMiles(
            Number(
              previous.latitude
            ),
            Number(
              previous.longitude
            ),
            Number(
              point.latitude
            ),
            Number(
              point.longitude
            )
          )
      },
      0
    )

  const reportEffectiveMinC =
    selectedActiveDispatch
      ?.temperatureMinC ??
    selectedAsset
      ?.temperatureMinC ??
    null

  const reportEffectiveMaxC =
    selectedActiveDispatch
      ?.temperatureMaxC ??
    selectedAsset
      ?.temperatureMaxC ??
    null

  const reportOutOfRangeCount =
    reportPoints.filter(
      (point) => {
        const tempC =
          Number(
            point.temperature
          )

        return (
          (
            reportEffectiveMinC != null &&
            tempC <
              Number(
                reportEffectiveMinC
              )
          ) ||
          (
            reportEffectiveMaxC != null &&
            tempC >
              Number(
                reportEffectiveMaxC
              )
          )
        )
      }
    ).length

  const reportPeriod =
    getHistoryWindow(
      reportRange,
      reportCustomDate
    )

  const getLimitY = (
    limitF: number
  ) =>
    temperatureChartPadding +
    (chartMax - limitF) /
      chartRange *
      (temperatureChartHeight -
        temperatureChartPadding * 2)

  const openAssetOnMap = () => {
    if (selectedDeviceId) {
      setMapFocusRequest(
        (value) => value + 1
      )
    }

    setSearchTerm('')
    setStatusFilter('all')
    setAssetTypeFilter('all')
    setGroupFilter('all')
    setShowOnline(true)
    setShowDelayed(true)
    setShowOffline(true)
    setFiltersOpen(true)
    setActiveView('map')
  }

  const normalizedAssetSearch =
    assetSearchTerm
      .trim()
      .toLowerCase()

  const assetSearchMatches =
    normalizedAssetSearch
      ? assets
          .filter((asset) => {
            const deviceId =
              String(
                asset.deviceId || ''
              ).toLowerCase()

            const name =
              String(
                asset.name || ''
              ).toLowerCase()

            const groupName =
              String(
                asset.groupName || ''
              ).toLowerCase()

            return (
              deviceId.includes(
                normalizedAssetSearch
              ) ||
              name.includes(
                normalizedAssetSearch
              ) ||
              groupName.includes(
                normalizedAssetSearch
              )
            )
          })
          .slice(0, 8)
      : []

  const selectAssetFromSearch = (
    asset: any
  ) => {
    if (!asset?.deviceId) {
      return
    }

    setSelectedDeviceId(
      asset.deviceId
    )
    setMapFocusRequest(
      (value) => value + 1
    )
    setAssetSearchTerm('')
    setSearchTerm('')
    setStatusFilter('all')
    setAssetTypeFilter('all')
    setGroupFilter('all')
    setShowOnline(true)
    setShowDelayed(true)
    setShowOffline(true)
    setFiltersOpen(true)
    setActiveView('map')
  }

  const handleSearchKeyDown = (
    event:
      React.KeyboardEvent<HTMLInputElement>
  ) => {
    if (event.key !== 'Enter') {
      return
    }

    const exactMatch =
      assets.find((asset) => {
        const deviceId =
          String(
            asset.deviceId || ''
          ).toLowerCase()

        const name =
          String(
            asset.name || ''
          ).toLowerCase()

        return (
          deviceId ===
            normalizedAssetSearch ||
          name ===
            normalizedAssetSearch
        )
      })

    const assetToSelect =
      exactMatch ||
      assetSearchMatches[0]

    if (assetToSelect) {
      event.preventDefault()
      selectAssetFromSearch(
        assetToSelect
      )
    }
  }

  const mav2AdminAssets =
    Array.isArray(
      mav2AdminData.assets
    )
      ? mav2AdminData.assets
      : []

  const mav2AdminNow =
    Date.now()

  const mav2AdminIsOnline = (
    asset: any
  ) =>
    Boolean(
      asset?.mav2LastCheckInAt &&
      (
        mav2AdminNow -
        new Date(
          asset.mav2LastCheckInAt
        ).getTime()
      ) < 120000
    )

  const mav2AdminFilteredAssets =
    mav2AdminAssets.filter(
      (asset: any) => {
        const query =
          mav2AdminSearch
            .trim()
            .toLowerCase()

        const matchesSearch =
          !query ||
          [
            asset.deviceId,
            asset.name,
            asset.groupName,
            asset.mav2FirmwareVersion
          ].some(
            (value) =>
              String(
                value ?? ''
              )
                .toLowerCase()
                .includes(query)
          )

        const online =
          mav2AdminIsOnline(
            asset
          )

        const matchesStatus =
          mav2AdminStatusFilter ===
            'ALL' ||
          (
            mav2AdminStatusFilter ===
              'ONLINE'
              ? online
              : !online
          )

        const otaReady =
          Boolean(
            asset.mav2FirmwareVersion
          )

        const matchesFirmware =
          mav2AdminFirmwareFilter ===
            'ALL' ||
          (
            mav2AdminFirmwareFilter ===
              'OTA'
              ? otaReady
              : !otaReady
          )

        return (
          matchesSearch &&
          matchesStatus &&
          matchesFirmware
        )
      }
    )

  const mav2AdminSelectedAssets =
    mav2AdminAssets.filter(
      (asset: any) =>
        mav2SelectedAssetIds.includes(
          asset.id
        )
    )

  const mav2AdminPrimaryAsset =
    mav2AdminSelectedAssets[0] ??
    null

  const mav2AdminOnlineCount =
    mav2AdminAssets.filter(
      (asset: any) =>
        mav2AdminIsOnline(
          asset
        )
    ).length

  const mav2AdminOtaCount =
    mav2AdminAssets.filter(
      (asset: any) =>
        Boolean(
          asset.mav2FirmwareVersion
        )
    ).length

  const mav2AdminPendingCount =
    (
      mav2AdminData.commands ||
      []
    ).filter(
      (command: any) =>
        [
          'PENDING',
          'INSTALLING'
        ].includes(
          String(
            command.status || ''
          ).toUpperCase()
        )
    ).length

  const publicSignatureMatch =
    window.location.pathname.match(
      /^\/sign\/([a-f0-9]{64})$/i
    )

  if (publicSignatureMatch) {
    return (
      <PublicSignaturePage
        token={publicSignatureMatch[1]}
      />
    )
  }

  const publicTrackingMatch =
    window.location.pathname.match(
      /^\/track\/([a-f0-9]{32,})$/i
    )

  if (publicTrackingMatch) {
    return (
      <PublicLoadTrackingPage
        token={
          publicTrackingMatch[1]
        }
      />
    )
  }

  const packetMatch =
    window.location.pathname.match(
      /^\/packet\/(\d+)$/i
    )

  if (packetMatch) {
    return (
      <LoadDocumentPacketPage
        dispatchId={Number(packetMatch[1])}
      />
    )
  }

  // =====================================================
  // LOGIN SCREEN
  // =====================================================

  if (!isLoggedIn) {
    return (
      <Login
        onLogin={
          handleLogin
        }
      />
    )
  }

  // =====================================================
  // MAIN DASHBOARD
  // =====================================================

  return (
    <div className="mav-shell">

      {/* ================================= */}
      {/* HEADER */}
      {/* ================================= */}

      <header className="mav-header">

        <button
          className="mav-brand"
          onClick={() =>
            setActiveView('map')
          }
          type="button"
        >
          <img
            src={mavtrackLogo}
            alt="MAVTRACK"
          />

          <strong>
            MAVTRACK
          </strong>
        </button>

        <div className="mav-search asset-search">
          <span>⌕</span>

          <input
            type="text"
            value={
              assetSearchTerm
            }
            onChange={
              (event) =>
                setAssetSearchTerm(
                  event.target.value
                )
            }
            onKeyDown={
              handleSearchKeyDown
            }
            placeholder="Search trailer ID or asset name"
            aria-label="Search and select trailer"
            autoComplete="off"
          />

          {
            assetSearchTerm && (
              <button
                className="clear-search"
                onClick={() =>
                  setAssetSearchTerm('')
                }
                type="button"
                aria-label="Clear trailer search"
              >
                ×
              </button>
            )
          }

          {
            normalizedAssetSearch && (
              <div className="asset-search-results">
                {
                  assetSearchMatches.length > 0
                    ? assetSearchMatches.map(
                        (asset) => {
                          const item =
                            fleetTelemetry[
                              asset.deviceId
                            ] ?? null

                          const status =
                            getDeviceStatusForTelemetry(
                              item
                            )

                          return (
                            <button
                              key={asset.id}
                              className="asset-search-result"
                              onMouseDown={(event) =>
                                event.preventDefault()
                              }
                              onClick={() =>
                                selectAssetFromSearch(
                                  asset
                                )
                              }
                              type="button"
                            >
                              <span
                                className={
                                  `mini-status ${status}`
                                }
                              >
                                ◈
                              </span>

                              <TrackingSourceIcon
                                asset={asset}
                                compact
                              />

                              <span className="asset-search-result-copy">
                                <strong>
                                  {
                                    asset.name ||
                                    asset.deviceId
                                  }
                                </strong>

                                <small>
                                  {asset.deviceId}
                                  {' · '}
                                  <span className={`asset-type-inline ${assetTypeCode(asset).toLowerCase()}`}>
                                    {assetTypeCode(asset)}
                                  </span>
                                </small>
                              </span>

                              <em>
                                {
                                  getStatusLabelForAsset(
                                    asset,
                                    item,
                                    status
                                  )
                                }
                              </em>
                            </button>
                          )
                        }
                      )
                    : (
                      <div className="asset-search-empty">
                        No trailer found
                      </div>
                    )
                }
              </div>
            )
          }
        </div>

        <nav className="mav-nav">
          <button
            className={
              activeView === 'map'
                ? 'active'
                : ''
            }
            onClick={() =>
              setActiveView('map')
            }
          >
            Map
          </button>

          <button
            className={
              activeView === 'fleet'
                ? 'active'
                : ''
            }
            onClick={() =>
              setActiveView('fleet')
            }
          >
            Fleet
          </button>

          <button
            className={
              (activeView ===
                'operations' || activeView === 'drivers')
                ? 'active'
                : ''
            }
            onClick={() =>
              setActiveView(
                'operations'
              )
            }
          >
            Operations
          </button>

          <button
            className={
              activeView ===
                'monitors'
                ? 'active'
                : ''
            }
            onClick={() =>
              setActiveView(
                'monitors'
              )
            }
          >
            Monitors
          </button>

          <button
            className={
              activeView ===
                'reports'
                ? 'active'
                : ''
            }
            onClick={() =>
              setActiveView(
                'reports'
              )
            }
          >
            Reports
          </button>
          {
            isMav2Admin && (
              <button
                className={
                  activeView ===
                    'admin'
                    ? 'active'
                    : ''
                }
                onClick={() =>
                  setActiveView(
                    'admin'
                  )
                }
              >
                Admin
              </button>
            )
          }
        </nav>

        <div className="mav-header-actions">
          <button
            className={
              `icon-button ${
                notificationsOpen
                  ? 'active'
                  : ''
              }`
            }
            aria-label="Notifications"
            onClick={() => {
              setNotificationsOpen(
                !notificationsOpen
              )
              setHelpOpen(false)
            }}
            type="button"
          >
            🔔

            {
              notificationBadgeCount >
                0 && (
                <span className="notification-badge">
                  {
                    notificationBadgeCount > 99 ? '99+' : notificationBadgeCount
                  }
                </span>
              )
            }
          </button>

          <button
            className={
              `icon-button ${
                helpOpen
                  ? 'active'
                  : ''
              }`
            }
            aria-label="Help"
            onClick={() => {
              setHelpOpen(
                !helpOpen
              )
              setNotificationsOpen(
                false
              )
            }}
            type="button"
          >
            ?
          </button>

          <div className="user-chip">
            <div className="user-avatar">
              {userInitials}
            </div>

            <div className="user-chip-text">
              <strong>
                {userName}
              </strong>

              <span>
                {userRole}
              </span>
            </div>

            <button
              className="logout-link"
              onClick={
                handleLogout
              }
              type="button"
            >
              Logout
            </button>
          </div>
        </div>

      </header>

      {/* ================================= */}
      {/* STATUS BAR */}
      {/* ================================= */}

      <section className="mav-statusbar">

        <div
          className={
            `selected-asset-chip ${
              selectedDeviceId
                ? 'active'
                : 'empty'
            }`
          }
          title={
            selectedDeviceId
              ? 'Selected asset'
              : 'Use Search Trailer ID above to select an asset'
          }
        >
          <span className="selected-asset-chip-icon">
            ◈
          </span>

          <span className="selected-asset-chip-copy">
            <strong>
              {
                selectedAsset
                  ? (
                    selectedAsset.name ||
                    selectedAsset.deviceId
                  )
                  : 'No asset selected'
              }
            </strong>

            {
              selectedAsset && (
                <small className="selected-asset-chip-meta">
                  {
                    selectedAsset.name !==
                      selectedAsset.deviceId && (
                      <span>
                        {selectedAsset.deviceId}
                      </span>
                    )
                  }

                  {
                    selectedAsset.name !==
                      selectedAsset.deviceId && (
                      <i aria-hidden="true">•</i>
                    )
                  }

                  <span>
                    {
                      String(
                        selectedAsset.groupName || ''
                      ).trim() || 'Unassigned'
                    }
                  </span>
                </small>
              )
            }
          </span>

          {
            selectedDeviceId && (
              <button
                type="button"
                aria-label="Clear selected asset"
                onClick={() => {
                  setSelectedDeviceId('')
                  setAssetSearchTerm('')
                  setSearchTerm('')
                }}
              >
                ×
              </button>
            )
          }
        </div>

        <div className="metric-pill neutral">
          <span className="metric-dot" />

          <strong>
            {assets.length}
          </strong>

          Assets
        </div>

        <div className="metric-pill online">
          <span className="metric-dot" />

          <strong>
            {fleetStatusCounts.online}
          </strong>

          Online
        </div>

        <div className="metric-pill delayed">
          <span className="metric-dot" />

          <strong>
            {fleetStatusCounts.delayed}
          </strong>

          Delayed
        </div>

        <div className="metric-pill offline">
          <span className="metric-dot" />

          <strong>
            {fleetStatusCounts.offline}
          </strong>

          Offline
        </div>

        <div className={`metric-pill movement ${movementStatus}`}>
          <span className="metric-dot" />

          <strong>
            {movementLabel}
          </strong>

          {movementStatus === 'moving'
            ? `${speedMph.toFixed(1)} mph`
            : ''}
        </div>

        <div className="statusbar-spacer" />

        {
          activeView === 'map' && (
            <>
              <button
                className="toolbar-button"
                onClick={() =>
                  setMapLayer(
                    mapLayer === 'street'
                      ? 'satellite'
                      : 'street'
                  )
                }
                type="button"
              >
                {mapLayer === 'street' ? 'Satellite' : 'Map'}
              </button>

              <button
                className="toolbar-button"
                onClick={() =>
                  setFiltersOpen(
                    !filtersOpen
                  )
                }
                type="button"
              >
                Filters
              </button>
            </>
          )
        }

        <button
          className="toolbar-button"
          onClick={() => {
            loadTelemetry()
            loadFleetTelemetry()
            loadAssets()
          }}
          type="button"
        >
          Refresh
        </button>

        <div className="map-mode">
          <span>
            {apiStatus === 'online' ? 'API online' : 'Update failed · Showing last known data'}
          </span>

          <span>•</span>

          <span>
            {
              activeView === 'map'
                ? 'Live Map'
                : activeView
                    .charAt(0)
                    .toUpperCase() +
                  activeView.slice(1)
            }
          </span>
        </div>

      </section>

      {/* ================================= */}
      {/* WORKSPACE */}
      {/* ================================= */}

      <main className="map-workspace">

        {
          activeView === 'map' && (
            <>
              <MapContainer
                center={[
                  39.8283,
                  -98.5795
                ]}
                zoom={4}
                minZoom={2}
                maxZoom={22}
                zoomControl={true}
                className="fleet-map"
              >

                <MapController
                  latitude={
                    markerVisible
                      ? telemetry?.latitude ??
                        null
                      : null
                  }
                  longitude={
                    markerVisible
                      ? telemetry?.longitude ??
                        null
                      : null
                  }
                  fleetPoints={
                    fleetMapPoints
                  }
                  fleetViewKey={
                    fleetMapViewKey
                  }
                  selectedAssetKey={
                    selectedDeviceId
                      ? `${selectedDeviceId}:${mapFocusRequest}`
                      : null
                  }
                />

                <ResponsiveMapSize />

                <MapBaseLayers mode={mapLayer} />

                {
                  showRoute &&
                  liveRoadSegments.length > 0
                    ? liveRoadSegments.map(
                        (segment, index) => (
                          <Polyline
                            key={`live-road-${index}`}
                            positions={segment}
                            pathOptions={{
                              color: '#22c55e',
                              weight: 5,
                              opacity: 0.9
                            }}
                          />
                        )
                      )
                    : showRoute &&
                      routeLatLngs.length > 1
                      ? (
                        <Polyline
                          positions={routeLatLngs}
                          pathOptions={{
                            color: '#22c55e',
                            weight: 4,
                            opacity: 0.65,
                            dashArray: '6 7'
                          }}
                        />
                      )
                      : null
                }

                {
                  visibleFleetMapAssets.map(
                    (entry) => {
                      const {
                        asset,
                        item,
                        latitude,
                        longitude,
                        status,
                        movement,
                        activeDispatch,
                        selected
                      } = entry

                      const assetName =
                        asset.name ||
                        asset.deviceId

                      const statusText =
                        getStatusLabelForAsset(
                          asset,
                          item,
                          status
                        )

                      const lastContactAt =
                        getLastContactAtForAsset(
                          asset,
                          item
                        )

                      const movementText =
                        movement === 'moving'
                          ? 'Moving'
                          : movement === 'parked'
                            ? 'Parked'
                            : movement === 'acquiring'
                              ? 'Acquiring GPS'
                              : 'Offline'

                      const speedMphForAsset =
                        item?.speedKph != null
                          ? Math.max(
                              0,
                              Number(
                                item.speedKph
                              )
                            ) * 0.621371
                          : 0

                      const tempFForAsset =
                        item?.temperature != null
                          ? celsiusToFahrenheit(
                              Number(
                                item.temperature
                              )
                            )
                          : null

                      return (
                        <Marker
                          key={
                            asset.deviceId
                          }
                          position={[
                            latitude,
                            longitude
                          ]}
                          icon={
                            assetTypeCode(
                              asset
                            ) === 'TRK'
                              ? createTruckIcon(
                                  movement,
                                  selected,
                                  Boolean(
                                    activeDispatch
                                  ),
                                  trackingSourceCode(asset)
                                )
                              : createTrailerIcon(
                                  movement,
                                  selected,
                                  Boolean(
                                    activeDispatch
                                  ),
                                  trackingSourceCode(asset)
                                )
                          }
                          opacity={1}
                          eventHandlers={{
                            click: () => {
                              setSelectedDeviceId(
                                asset.deviceId
                              )
                              setMapFocusRequest(
                                (value) => value + 1
                              )
                              setAssetSearchTerm('')
                              setSearchTerm('')
                              setStatusFilter('all')
                              setAssetTypeFilter('all')
                              setShowOnline(true)
                              setShowDelayed(true)
                              setShowOffline(true)
                              setActiveView('map')
                            }
                          }}
                        >
                          <Tooltip
                            direction="top"
                            offset={[0, -18]}
                          >
                            <strong>{assetName}</strong>
                            <br />
                            Group: {
                              String(
                                asset.groupName || ''
                              ).trim() || 'Unassigned'
                            }
                          </Tooltip>

                          <Popup>
                            <div
                              className={
                                `map-popup map-popup-${status}`
                              }
                            >
                              <strong>
                                {assetName}
                              </strong>

                              {
                                assetName !==
                                  asset.deviceId && (
                                  <>
                                    <br />
                                    Device ID:{' '}
                                    {
                                      asset.deviceId
                                    }
                                  </>
                                )
                              }

                              <br />
                              Group / Company:{' '}
                              <strong>
                                {
                                  String(
                                    asset.groupName || ''
                                  ).trim() || 'Unassigned'
                                }
                              </strong>

                              <br />
                              Type:{' '}
                              <strong>
                                {
                                  assetTypeCode(
                                    asset
                                  )
                                }
                              </strong>

                              <br />
                              Status:{' '}
                              <strong>
                                {statusText}
                              </strong>

                              {
                                activeDispatch && (
                                  <>
                                    <br />
                                    Load:{' '}
                                    <strong>
                                      {
                                        activeDispatch.loadNumber
                                      }
                                    </strong>
                                    {' · '}
                                    {
                                      dispatchStatusLabel(
                                        activeDispatch.status
                                      )
                                    }
                                  </>
                                )
                              }

                              <br />
                              Movement:{' '}
                              <strong
                                className={
                                  `popup-movement ${movement}`
                                }
                              >
                                {movementText}
                              </strong>

                              <br />
                              Speed:{' '}
                              {
                                speedMphForAsset.toFixed(
                                  1
                                )
                              } mph

                              {
                                assetTypeCode(
                                  asset
                                ) === 'TRL' && (
                                  <>
                                    <br />
                                    Temperature:{' '}
                                    {
                                      tempFForAsset != null
                                        ? `${tempFForAsset.toFixed(1)}°F`
                                        : 'No data'
                                    }
                                  </>
                                )
                              }

                              <br />
                              {
                                item?.hasCurrentGps
                                  ? 'Current GPS location'
                                  : 'Last known location'
                              }

                              <br />
                              {
                                trackingSourceCode(asset) === 'PHONE'
                                  ? 'Last Contact: '
                                  : 'Last Ping: '
                              }
                              {
                                lastContactAt
                                  ? formatAge(
                                      lastContactAt
                                    )
                                  : 'No data'
                              }

                              {
                                trackingSourceCode(asset) === 'PHONE' && (
                                  <>
                                    <br />
                                    Tracking Session:{' '}
                                    <strong>
                                      {getTrackingSessionLabel(item)}
                                    </strong>
                                  </>
                                )
                              }

                            </div>
                          </Popup>
                        </Marker>
                      )
                    }
                  )
                }

              </MapContainer>

              <div className="movement-legend">
                <span className="legend-title">Asset state</span>
                <span><i className="movement-dot moving" /> Moving</span>
                <span><i className="movement-dot parked" /> Parked</span>
                <span><i className="movement-dot acquiring" /> Acquiring</span>
                <span><i className="movement-dot offline" /> Offline</span>
                <button
                  type="button"
                  className={`route-toggle ${showRoute ? 'active' : ''}`}
                  onClick={() => setShowRoute(!showRoute)}
                >
                  {showRoute ? 'Hide route' : 'Show route'}
                </button>
              </div>

              {/* ================================= */}
              {/* FILTERS */}
              {/* ================================= */}

              {
                filtersOpen && (
                  <aside className="floating-panel filter-panel">

                    <div className="panel-title-row">
                      <h3>
                        Fleet Filters
                      </h3>

                      <button
                        className="panel-close"
                        onClick={() =>
                          setFiltersOpen(
                            false
                          )
                        }
                        type="button"
                        aria-label="Close filters"
                      >
                        ×
                      </button>
                    </div>

                    <select
                      value={groupFilter}
                      onChange={(event) => {
                        setGroupFilter(
                          event.target.value
                        )
                        setSearchTerm('')
                      }}
                      aria-label="Filter map by asset group"
                    >
                      <option value="all">
                        All Fleets ({assets.length})
                      </option>

                      {
                        assetGroups.map((group) => (
                          <option
                            key={group.name}
                            value={group.name}
                          >
                            {group.name} ({group.count})
                          </option>
                        ))
                      }

                      {
                        unassignedGroupCount > 0 && (
                          <option value="__unassigned__">
                            Unassigned ({unassignedGroupCount})
                          </option>
                        )
                      }
                    </select>

                    <div className="filter-search">
                      <input
                        value={
                          searchTerm
                        }
                        onChange={
                          (event) =>
                            setSearchTerm(
                              event.target.value
                            )
                        }
                        placeholder="Search assets"
                        aria-label="Search assets"
                      />

                      {
                        searchTerm
                          ? (
                            <button
                              className="filter-clear"
                              onClick={() =>
                                setSearchTerm('')
                              }
                              type="button"
                            >
                              ×
                            </button>
                          )
                          : (
                            <span>
                              ⌕
                            </span>
                          )
                      }
                    </div>

                    <select
                      value={
                        assetTypeFilter
                      }
                      onChange={
                        (event) =>
                          setAssetTypeFilter(
                            event.target.value
                          )
                      }
                    >
                      <option value="all">
                        All Asset Types
                      </option>

                      <option value="trailer">
                        TRL · Trailer
                      </option>

                      <option value="truck">
                        TRK · Truck
                      </option>
                    </select>

                    <select
                      value={
                        statusFilter
                      }
                      onChange={
                        (event) =>
                          setStatusFilter(
                            event.target.value as StatusFilter
                          )
                      }
                    >
                      <option value="all">
                        All Statuses
                      </option>

                      <option value="online">
                        Online
                      </option>

                      <option value="delayed">
                        Delayed
                      </option>

                      <option value="offline">
                        Offline
                      </option>
                    </select>

                    <div className="panel-divider" />

                    <h4>
                      Status Legend
                    </h4>

                    <div className="legend-row">
                      <span className="legend-left">
                        <i className="legend-dot online" />
                        Online
                      </span>

                      <strong>
                        {
                          deviceStatus ===
                            'online' &&
                          telemetry
                            ? 1
                            : 0
                        }
                      </strong>
                    </div>

                    <div className="legend-row">
                      <span className="legend-left">
                        <i className="legend-dot delayed" />
                        Delayed
                      </span>

                      <strong>
                        {
                          deviceStatus ===
                            'delayed' &&
                          telemetry
                            ? 1
                            : 0
                        }
                      </strong>
                    </div>

                    <div className="legend-row">
                      <span className="legend-left">
                        <i className="legend-dot offline" />
                        Offline
                      </span>

                      <strong>
                        {
                          deviceStatus ===
                            'offline'
                            ? 1
                            : 0
                        }
                      </strong>
                    </div>

                    <div className="panel-divider" />

                    <h4>
                      Quick Toggles
                    </h4>

                    <label className="toggle-row">
                      <span>
                        <i className="legend-dot online" />
                        Online
                      </span>

                      <input
                        type="checkbox"
                        checked={
                          showOnline
                        }
                        onChange={
                          (event) =>
                            setShowOnline(
                              event.target.checked
                            )
                        }
                      />

                      <i className="toggle" />
                    </label>

                    <label className="toggle-row">
                      <span>
                        <i className="legend-dot delayed" />
                        Delayed
                      </span>

                      <input
                        type="checkbox"
                        checked={
                          showDelayed
                        }
                        onChange={
                          (event) =>
                            setShowDelayed(
                              event.target.checked
                            )
                        }
                      />

                      <i className="toggle" />
                    </label>

                    <label className="toggle-row">
                      <span>
                        <i className="legend-dot offline" />
                        Offline
                      </span>

                      <input
                        type="checkbox"
                        checked={
                          showOffline
                        }
                        onChange={
                          (event) =>
                            setShowOffline(
                              event.target.checked
                            )
                        }
                      />

                      <i className="toggle" />
                    </label>

                    {
                      !assetVisible &&
                      telemetry && (
                        <div className="filter-empty">
                          No asset matches the current filters.
                        </div>
                      )
                    }

                  </aside>
                )
              }

              {/* ================================= */}
              {/* ASSET DETAILS */}
              {/* ================================= */}

              <aside
                className={
                  `floating-panel asset-panel ${
                    temperatureOutOfRange
                      ? 'temperature-alert'
                      : ''
                  }`
                }
              >

                {
                  telemetry &&
                  assetVisible
                    ? (
                      <>
                        <div className="asset-head">

                          <div
                            className={
                              `asset-status-icon ${movementStatus}`
                            }
                          >
                            {isSelectedTrailer ? (
                              <svg className="asset-head-trailer-icon" viewBox="0 0 24 24" aria-hidden="true">
                                <rect x="3.5" y="7" width="14" height="8" rx="1.5" />
                                <path d="M17.5 10h2l1.5 2v3h-3.5" />
                                <circle cx="7" cy="17" r="1.5" />
                                <circle cx="17" cy="17" r="1.5" />
                              </svg>
                            ) : '◈'}
                          </div>

                          <div className="asset-head-content">
                            <div className="asset-title-row">
                              <strong>
                                {
                                  selectedAssetName
                                }
                              </strong>

                              {
                                isMav2Admin &&
                                trackingSourceCode(
                                  selectedAsset
                                ) === 'MAV2' &&
                                selectedAsset?.id && (
                                  <button
                                    type="button"
                                    className={
                                      `asset-quick-refresh ${
                                        mav2QuickRefresh?.assetId ===
                                          selectedAsset.id
                                          ? 'refreshing'
                                          : ''
                                      }`
                                    }
                                    title="Request fresh temperature and GPS from this M2"
                                    aria-label={
                                      `Refresh ${
                                        selectedAssetName
                                      } now`
                                    }
                                    disabled={
                                      mav2QuickRefresh?.assetId ===
                                      selectedAsset.id
                                    }
                                    onClick={() =>
                                      void queueMav2QuickRefresh(
                                        selectedAsset.id,
                                        telemetry.deviceId
                                      )
                                    }
                                  >
                                    ↻
                                  </button>
                                )
                              }
                            </div>

                            {
                              selectedAssetName !==
                                telemetry.deviceId && (
                                <small className="asset-device-id">
                                  {
                                    telemetry.deviceId
                                  }
                                </small>
                              )
                            }

                            <div
                              className={
                                `asset-state ${deviceStatus}`
                              }
                            >
                              {statusLabel}

                              <span>•</span>

                              {
                                formatAge(
                                  telemetry.receivedAt
                                )
                              }
                            </div>


                            {!isSelectedTrailer && (
                              <div className={`movement-state ${movementStatus}`}>
                                <span className="movement-dot" />
                                {movementLabel}
                                {movementStatus === 'moving' && (
                                  <>
                                    <span>•</span>
                                    {speedMph.toFixed(1)} mph
                                  </>
                                )}
                              </div>
                            )}
                          </div>

                        </div>

                        {
                          selectedActiveDispatch && (
                            <div className="asset-dispatch-banner">
                              <div className="asset-dispatch-banner-top">
                                <span className="asset-dispatch-kicker">
                                  LOAD ASSIGNED
                                </span>

                                <span
                                  className={
                                    `dispatch-status-pill ${selectedActiveDispatch.status.toLowerCase()}`
                                  }
                                >
                                  {
                                    dispatchStatusLabel(
                                      selectedActiveDispatch.status
                                    )
                                  }
                                </span>
                              </div>

                              <div className="asset-dispatch-main">
                                <div>
                                  <strong>
                                    {
                                      selectedActiveDispatch.loadNumber
                                    }
                                  </strong>

                                  <small>
                                    {
                                      selectedActiveDispatch.pickupName
                                    }
                                    {' → '}
                                    {
                                      selectedActiveDispatch.deliveryName
                                    }
                                  </small>
                                </div>

                                <button
                                  type="button"
                                  onClick={() =>
                                    setActiveView(
                                      'operations'
                                    )
                                  }
                                >
                                  Open Dispatch
                                </button>
                              </div>
                            </div>
                          )
                        }

                        <div className="panel-divider" />

                        {isSelectedTrailer && (
                          <div className="asset-compact-overview">
                            <div className="asset-compact-metrics">
                              <div className="asset-compact-metric temperature">
                                <span className="asset-compact-metric-icon">
                                  <svg viewBox="0 0 24 24" aria-hidden="true">
                                    <path d="M9 4a3 3 0 0 1 6 0v8.2a5 5 0 1 1-6 0V4Z" />
                                    <path d="M12 8v7" />
                                  </svg>
                                </span>
                                <span className="asset-compact-metric-copy">
                                  <small>Temperature</small>
                                  <strong>{temperatureF}°F</strong>
                                </span>
                              </div>

                              <div className="asset-compact-metric battery">
                                <span className="asset-compact-metric-icon">
                                  <svg viewBox="0 0 24 24" aria-hidden="true">
                                    <rect x="3" y="7" width="16" height="10" rx="2" />
                                    <path d="M21 10v4" />
                                  </svg>
                                </span>
                                <span className="asset-compact-metric-copy">
                                  <small>Battery</small>
                                  <strong>{batteryPercent != null ? `${batteryPercent}%` : '—'}</strong>
                                </span>
                              </div>

                              <div className="asset-compact-metric power">
                                <span className="asset-compact-metric-icon">
                                  <svg viewBox="0 0 24 24" aria-hidden="true">
                                    <path d="M13 2 5 14h6l-1 8 9-13h-6V2Z" />
                                  </svg>
                                </span>
                                <span className="asset-compact-metric-copy">
                                  <small>Power Status</small>
                                  <strong>{reeferPowerLabel}</strong>
                                </span>
                              </div>

                              <div className="asset-compact-metric speed">
                                <span className="asset-compact-metric-icon">
                                  <svg viewBox="0 0 24 24" aria-hidden="true">
                                    <path d="M5 16a7 7 0 1 1 14 0" />
                                    <path d="m12 13 4-4" />
                                    <path d="M4 16h16" />
                                  </svg>
                                </span>
                                <span className="asset-compact-metric-copy">
                                  <small>Speed</small>
                                  <strong>{speedMph.toFixed(1)} mph</strong>
                                </span>
                              </div>

                              <div className={`asset-compact-metric movement ${movementStatus}`}>
                                <span className="asset-compact-metric-icon">
                                  <svg viewBox="0 0 24 24" aria-hidden="true">
                                    <path d="m21 3-7.7 18-2.1-8.2L3 10.7 21 3Z" />
                                  </svg>
                                </span>
                                <span className="asset-compact-metric-copy">
                                  <small>Movement</small>
                                  <strong>{movementLabel}</strong>
                                </span>
                              </div>
                            </div>

                            <div className="asset-compact-meta">
                              <div>
                                <span className="asset-compact-meta-icon">
                                  <svg viewBox="0 0 24 24" aria-hidden="true">
                                    <path d="M20 13 11 22l-9-9V4h9l9 9Z" />
                                    <circle cx="7.5" cy="8.5" r="1.2" />
                                  </svg>
                                </span>
                                <span>Asset Type</span>
                                <strong><span className={`asset-type-badge ${selectedAssetType.toLowerCase()}`}>{selectedAssetType}</span></strong>
                              </div>

                              <div>
                                <span className="asset-compact-meta-icon">
                                  <svg viewBox="0 0 24 24" aria-hidden="true">
                                    <path d="M6 18a9 9 0 0 1 12-12" />
                                    <path d="M9 15a5 5 0 0 1 6-6" />
                                    <path d="M12 12h.01" />
                                  </svg>
                                </span>
                                <span>Tracking Source</span>
                                <strong>{trackingSourceCode(selectedAsset) === 'DIGITAL_MATTER' ? 'Digital Matter' : 'MAV2'}</strong>
                              </div>

                              <div>
                                <span className="asset-compact-meta-icon">
                                  <svg viewBox="0 0 24 24" aria-hidden="true">
                                    <circle cx="12" cy="12" r="9" />
                                    <path d="M12 7v5l3 2" />
                                  </svg>
                                </span>
                                <span>Last Ping</span>
                                <strong>{formatDateTime(telemetry.receivedAt)}</strong>
                              </div>
                            </div>
                          </div>
                        )}

                        <dl className={`asset-details ${isSelectedTrailer ? 'asset-details-hidden-compact' : ''}`}>

                          <div>
                            <dt>
                              Asset Type
                            </dt>
                            <dd>
                              <span className={`asset-type-badge ${selectedAssetType.toLowerCase()}`}>
                                {selectedAssetType}
                              </span>
                            </dd>
                          </div>

                          <div>
                            <dt>
                              Tracking Source
                            </dt>
                            <dd>
                              {trackingSourceCode(selectedAsset) === 'PHONE'
                                ? 'Phone GPS'
                                : trackingSourceCode(selectedAsset) === 'DIGITAL_MATTER'
                                  ? 'Digital Matter'
                                  : 'MAV2'}
                            </dd>
                          </div>

                          {
                            isSelectedPhoneTracker && (
                              <>
                                <div>
                                  <dt>
                                    Tracking Session
                                  </dt>
                                  <dd>
                                    <strong>
                                      {getTrackingSessionLabel(telemetry)}
                                    </strong>
                                  </dd>
                                </div>

                                <div>
                                  <dt>
                                    Connection
                                  </dt>
                                  <dd>
                                    <span
                                      className={
                                        `inline-status ${
                                          selectedPhoneConnection === 'connected'
                                            ? 'online'
                                            : selectedPhoneConnection === 'stale'
                                              ? 'delayed'
                                              : 'offline'
                                        }`
                                      }
                                    >
                                      {getPhoneConnectionLabel(telemetry)}
                                    </span>
                                  </dd>
                                </div>

                                <div>
                                  <dt>
                                    Last Confirmed Contact
                                  </dt>
                                  <dd>
                                    {
                                      selectedPhoneLastContactAt
                                        ? `${formatDateTime(
                                            selectedPhoneLastContactAt
                                          )} · ${formatAge(
                                            selectedPhoneLastContactAt
                                          )}`
                                        : 'No confirmed contact'
                                    }
                                  </dd>
                                </div>

                                <div>
                                  <dt>
                                    Last Phone GPS
                                  </dt>
                                  <dd>
                                    {
                                      selectedPhoneLastGpsAt
                                        ? `${formatDateTime(
                                            selectedPhoneLastGpsAt
                                          )} · ${formatAge(
                                            selectedPhoneLastGpsAt
                                          )}`
                                        : 'No phone GPS received'
                                    }
                                  </dd>
                                </div>
                              </>
                            )
                          }

                          <div>
                            <dt>
                              Group / Company
                            </dt>
                            <dd>
                              <strong>
                                {selectedAssetGroupName || 'Unassigned'}
                              </strong>
                            </dd>
                          </div>

                          {
                            isSelectedTrailer && (
                              <>
                          <div
                            className={
                              temperatureOutOfRange
                                ? 'asset-temperature-row alert'
                                : 'asset-temperature-row'
                            }
                          >
                            <dt>
                              {temperatureLabel}
                            </dt>

                            <dd>
                              <strong>
                                {temperatureF}°F
                              </strong>
                              <small className="temperature-alert-note">
                                Measured {formatDateTime(telemetry?.temperatureRecordedAt)}
                              </small>

                              {
                                temperatureOutOfRange && (
                                  <small className="temperature-alert-note">
                                    ⚠ Outside {
                                      temperatureAlertSource
                                    } limits
                                  </small>
                                )
                              }
                            </dd>
                          </div>

                          <div className="asset-battery-row">
                            <dt>
                              {
                                trackingSourceCode(
                                  selectedAsset
                                ) === 'MAV2'
                                  ? 'M2 Backup Battery'
                                  : 'Battery'
                              }
                            </dt>

                            <dd>
                              <div className="battery-monitor">
                                <div className="battery-monitor-top">
                                  <strong>
                                    {
                                      batteryPercent != null
                                        ? `${batteryPercent}%`
                                        : '—'
                                    }
                                  </strong>

                                  <span
                                    className={
                                      `battery-state ${batteryLevel}`
                                    }
                                  >
                                    {batteryLabel}
                                  </span>
                                </div>

                                <div
                                  className="battery-track"
                                  aria-label={
                                    batteryPercent != null
                                      ? `Battery ${batteryPercent}%`
                                      : 'Battery unavailable'
                                  }
                                >
                                  <span
                                    className={
                                      `battery-fill ${batteryLevel}`
                                    }
                                    style={{
                                      width:
                                        batteryPercent != null
                                          ? `${batteryPercent}%`
                                          : '0%'
                                    }}
                                  />
                                </div>

                                <div className="battery-monitor-bottom">
                                  <span>
                                    {
                                      batteryVoltage != null
                                        ? `${batteryVoltage.toFixed(2)} V`
                                        : 'Voltage unavailable'
                                    }
                                  </span>

                                  <span>
                                    {trackingSourceCode(selectedAsset) === 'DIGITAL_MATTER'
                                      ? 'Digital Matter Battery'
                                      : 'Internal Li-ion'}
                                  </span>
                                </div>
                              </div>
                            </dd>
                          </div>

                          <div>
                            <dt>
                              M2 Power Source
                            </dt>

                            <dd>
                              {
                                powerSource === 'UNKNOWN'
                                  ? 'Unavailable'
                                  : powerSource === 'REEFER'
                                    ? 'EXTERNAL'
                                    : powerSource
                              }
                            </dd>
                          </div>

                          <div>
                            <dt>
                              External Power
                            </dt>

                            <dd>
                              <span
                                className={
                                  `battery-state ${
                                    telemetry?.reeferPower == null
                                      ? 'unknown'
                                      : reeferPowerConnected
                                        ? 'good'
                                        : 'medium'
                                  }`
                                }
                              >
                                {reeferPowerLabel}
                              </span>
                            </dd>
                          </div>

                          <div>
                            <dt>
                              Asset Temp Limits
                            </dt>

                            <dd>
                              {
                                selectedAsset
                                  ?.temperatureMinC != null &&
                                selectedAsset
                                  ?.temperatureMaxC != null
                                  ? `${celsiusToFahrenheit(
                                      Number(
                                        selectedAsset.temperatureMinC
                                      )
                                    ).toFixed(1)}°F – ${celsiusToFahrenheit(
                                      Number(
                                        selectedAsset.temperatureMaxC
                                      )
                                    ).toFixed(1)}°F`
                                  : 'Not configured'
                              }
                            </dd>
                          </div>

                          {
                            selectedActiveDispatch && (
                              <div
                                className={
                                  dispatchTemperatureOutOfRange
                                    ? 'dispatch-temperature-limits alert'
                                    : 'dispatch-temperature-limits'
                                }
                              >
                                <dt>
                                  Dispatch Temp Limits
                                </dt>

                                <dd>
                                  {
                                    selectedActiveDispatch
                                      .temperatureMinC != null &&
                                    selectedActiveDispatch
                                      .temperatureMaxC != null
                                      ? `${celsiusToFahrenheit(
                                          Number(
                                            selectedActiveDispatch.temperatureMinC
                                          )
                                        ).toFixed(1)}°F – ${celsiusToFahrenheit(
                                          Number(
                                            selectedActiveDispatch.temperatureMaxC
                                          )
                                        ).toFixed(1)}°F`
                                      : dispatchHasTemperatureLimits
                                        ? [
                                            selectedActiveDispatch.temperatureMinC != null
                                              ? `Min ${celsiusToFahrenheit(
                                                  Number(
                                                    selectedActiveDispatch.temperatureMinC
                                                  )
                                                ).toFixed(1)}°F`
                                              : null,
                                            selectedActiveDispatch.temperatureMaxC != null
                                              ? `Max ${celsiusToFahrenheit(
                                                  Number(
                                                    selectedActiveDispatch.temperatureMaxC
                                                  )
                                                ).toFixed(1)}°F`
                                              : null
                                          ]
                                            .filter(Boolean)
                                            .join(' · ')
                                        : 'Not configured'
                                  }

                                  {
                                    selectedActiveDispatch
                                      .temperatureSetpointC != null && (
                                      <small className="dispatch-setpoint">
                                        Set point {
                                          celsiusToFahrenheit(
                                            Number(
                                              selectedActiveDispatch.temperatureSetpointC
                                            )
                                          ).toFixed(1)
                                        }°F
                                      </small>
                                    )
                                  }
                                </dd>
                              </div>
                            )
                          }

                              </>
                            )
                          }

                          {
                            isSelectedTruck && (
                              <>
                                <div>
                                  <dt>
                                    GPS Accuracy
                                  </dt>
                                  <dd>
                                    {
                                      telemetry?.accuracyMeters != null
                                        ? `${Number(
                                            telemetry.accuracyMeters
                                          ).toFixed(1)} m`
                                        : 'Unavailable'
                                    }
                                  </dd>
                                </div>

                                <div>
                                  <dt>
                                    Heading
                                  </dt>
                                  <dd>
                                    {
                                      telemetry?.headingDegrees != null
                                        ? `${Number(
                                            telemetry.headingDegrees
                                          ).toFixed(0)}°`
                                        : 'Unavailable'
                                    }
                                  </dd>
                                </div>
                              </>
                            )
                          }

                          <div>
                            <dt>
                              Movement
                            </dt>

                            <dd>
                              <span className={`inline-movement ${movementStatus}`}>
                                {movementLabel}
                              </span>
                            </dd>
                          </div>

                          <div>
                            <dt>
                              Speed
                            </dt>

                            <dd>
                              {speedMph.toFixed(1)} mph
                            </dd>
                          </div>

                          <div>
                            <dt>
                              GPS
                            </dt>

                            <dd>
                              {
                                gpsStatusText
                              }
                            </dd>
                          </div>

                          <div>
                            <dt>
                              {
                                isSelectedPhoneTracker
                                  ? 'Last Contact'
                                  : 'Last Ping'
                              }
                            </dt>

                            <dd>
                              {
                                formatDateTime(
                                  isSelectedPhoneTracker
                                    ? selectedPhoneLastContactAt
                                    : telemetry.receivedAt
                                )
                              }
                            </dd>
                          </div>

                          <div>
                            <dt>
                              {
                                locationLabel
                              }
                            </dt>

                            <dd className="location-value">
                              {
                                hasLocation
                                  ? (
                                    <>
                                      {
                                        telemetry.latitude.toFixed(
                                          6
                                        )
                                      }
                                      ,{' '}
                                      {
                                        telemetry.longitude.toFixed(
                                          6
                                        )
                                      }
                                    </>
                                  )
                                  : 'No GPS location'
                              }
                            </dd>
                          </div>

                          <div>
                            <dt>
                              {
                                locationTimeLabel
                              }
                            </dt>

                            <dd>
                              {
                                formatDateTime(
                                  telemetry.locationReceivedAt
                                )
                              }
                            </dd>
                          </div>

                        </dl>

                        <div className="asset-action-stack">
                          <button
                            className="view-details-button"
                            onClick={() => {
                              setSpeedAlertError('')
                              setSpeedLimitMph(
                                selectedAsset?.speedLimitMph != null
                                  ? String(selectedAsset.speedLimitMph)
                                  : ''
                              )
                              setSpeedAlertsEnabled(
                                Boolean(
                                  selectedAsset?.speedAlertsEnabled
                                )
                              )
                              setSpeedAlertEmails(
                                selectedAsset?.speedAlertEmails ||
                                ''
                              )
                              setDetailsOpen(true)
                            }}
                            type="button"
                          >
                            View Details
                          </button>

                          <button
                            className="history-button"
                            onClick={
                              openTripHistory
                            }
                            type="button"
                          >
                            Trip History
                          </button>
                        </div>
                      </>
                    )
                    : (
                      <div className="empty-panel">
                        <strong>
                          {
                            telemetry
                              ? 'No matching asset'
                              : 'No telemetry yet'
                          }
                        </strong>

                        <span>
                          {
                            telemetry
                              ? 'Change the search or filters to show TRAILER-001.'
                              : 'Waiting for asset data...'
                          }
                        </span>
                      </div>
                    )
                }

              </aside>


            </>
          )
        }

        {/* ================================= */}
        {/* FLEET PAGE */}
        {/* ================================= */}

        {
          activeView === 'fleet' && (
            <section className="workspace-page fleet-page">

              <div className="page-header">
                <div>
                  <span className="page-kicker">
                    Fleet
                  </span>

                  <h1>
                    Fleet Assets
                  </h1>

                  <p>
                    Assets available to your company account.
                  </p>
                </div>

                <button
                  className="primary-action"
                  onClick={
                    openAssetOnMap
                  }
                  type="button"
                >
                  Open Live Map
                </button>
              </div>

              <div className="page-card fleet-table-card">

                <div className="table-header">
                  <span>
                    Asset
                  </span>

                  <span>
                    Status
                  </span>

                  <span>
                    Movement
                  </span>

                  <span>
                    Telemetry
                  </span>

                  <span>
                    Last Ping
                  </span>

                  <span>
                    Action
                  </span>
                </div>

                {
                  assets.length > 0
                    ? [...assets]
                        .sort((a, b) => {
                          const groupA = (a.groupName || 'Ungrouped').trim()
                          const groupB = (b.groupName || 'Ungrouped').trim()

                          if (groupA === 'Ungrouped' && groupB !== 'Ungrouped') return 1
                          if (groupB === 'Ungrouped' && groupA !== 'Ungrouped') return -1

                          const groupCompare = groupA.localeCompare(groupB)
                          if (groupCompare !== 0) return groupCompare

                          return (a.name || a.deviceId).localeCompare(
                            b.name || b.deviceId
                          )
                        })
                        .map((asset, assetIndex, sortedAssets) => {
                        const item =
                          fleetTelemetry[asset.deviceId] ??
                          (telemetry?.deviceId === asset.deviceId
                            ? telemetry
                            : null)

                        const rowAssetType =
                          assetTypeCode(asset)

                        const rowIsTruck =
                          rowAssetType === 'TRK'

                        const rowIsPhone =
                          trackingSourceCode(asset) === 'PHONE'

                        const rowStatus =
                          getDeviceStatusForTelemetry(item)

                        const rowStatusLabel =
                          getStatusLabelForAsset(
                            asset,
                            item,
                            rowStatus
                          )

                        const rowLastContactAt =
                          getLastContactAtForAsset(
                            asset,
                            item
                          )

                        const rowDispatch =
                          activeDispatches.find(
                            (dispatch) =>
                              dispatch.asset
                                ?.deviceId ===
                              asset.deviceId
                          ) || null

                        const rowMovement =
                          getMovementStatusForTelemetry(
                            item,
                            rowStatus
                          )

                        const rowMovementLabel =
                          getDetailedMovementLabel(
                            item,
                            rowStatus,
                            rowDispatch
                          )

                        const rowTemperatureF =
                          item?.temperature != null
                            ? (
                                (Number(item.temperature) * 9) / 5 +
                                32
                              ).toFixed(1)
                            : '--'

                        const rowBatteryPercentRaw =
                          item?.batteryPercent != null
                            ? Number(
                                item.batteryPercent
                              )
                            : null

                        const rowBatteryPercent =
                          rowBatteryPercentRaw != null &&
                          Number.isFinite(
                            rowBatteryPercentRaw
                          )
                            ? Math.max(
                                0,
                                Math.min(
                                  100,
                                  Math.round(
                                    rowBatteryPercentRaw
                                  )
                                )
                              )
                            : null

                        const rowBatteryLevel =
                          getBatteryLevel(
                            rowBatteryPercent
                          )

                        const rowBatteryLabel =
                          getBatteryLabel(
                            rowBatteryPercent
                          )

                        const rowGroupName =
                          (asset.groupName || 'Ungrouped').trim() || 'Ungrouped'

                        const previousGroupName =
                          assetIndex > 0
                            ? ((sortedAssets[assetIndex - 1].groupName || 'Ungrouped').trim() || 'Ungrouped')
                            : null

                        const startsNewGroup =
                          assetIndex === 0 ||
                          previousGroupName !== rowGroupName

                        const rowGroupCount =
                          startsNewGroup
                            ? sortedAssets.filter(
                                (entry) =>
                                  ((entry.groupName || 'Ungrouped').trim() || 'Ungrouped') === rowGroupName
                              ).length
                            : 0

                        return (
                          <Fragment key={asset.id}>
                            {
                              startsNewGroup && (
                                <div className="fleet-group-header">
                                  <div>
                                    <span className="fleet-group-mark">▦</span>
                                    <strong>{rowGroupName}</strong>
                                  </div>
                                  <span>
                                    {rowGroupCount} {rowGroupCount === 1 ? 'asset' : 'assets'}
                                  </span>
                                </div>
                              )
                            }

                          <div
                            className="fleet-row"
                          >
                            <div className="fleet-asset-name">
                              <span
                                className={
                                  `mini-status ${rowStatus}`
                                }
                              >
                                ◈
                              </span>

                              <TrackingSourceIcon
                                asset={asset}
                                compact
                              />

                              <div>
                                <strong>
                                  {asset.name || asset.deviceId}
                                </strong>

                                <small>
                                  {asset.deviceId}
                                  {' · '}
                                  <span className={`asset-type-inline ${rowAssetType.toLowerCase()}`}>
                                    {rowAssetType}
                                  </span>
                                  {' · '}
                                  <span className="asset-source-label">
                                    {trackingSourceCode(asset) === 'PHONE'
                                      ? 'Phone GPS'
                                      : trackingSourceCode(asset) === 'DIGITAL_MATTER'
                                        ? 'Digital Matter'
                                        : 'MAV2'}
                                  </span>
                                  {
                                    asset.groupName && (
                                      <>
                                        {' · '}
                                        <span
                                          className="asset-source-label"
                                          title={`Assigned group: ${asset.groupName}`}
                                        >
                                          Group: {asset.groupName}
                                        </span>
                                      </>
                                    )
                                  }
                                </small>
                              </div>
                            </div>

                            <span
                              className={
                                `inline-status ${rowStatus}`
                              }
                            >
                              {rowStatusLabel}
                            </span>

                            <span
                              className={
                                `inline-movement ${rowMovement}`
                              }
                            >
                              {rowMovementLabel}
                            </span>

                            <div className="fleet-telemetry-cell">
                              {
                                rowIsTruck
                                  ? (
                                    <>
                                      <span>
                                        Phone GPS
                                      </span>
                                      <small>
                                        {
                                          item?.accuracyMeters != null
                                            ? `±${Number(
                                                item.accuracyMeters
                                              ).toFixed(0)} m`
                                            : `${(
                                                Number(
                                                  item?.speedKph || 0
                                                ) * 0.621371
                                              ).toFixed(1)} mph`
                                        }
                                      </small>
                                    </>
                                  )
                                  : (
                                    <>
                                      <span>
                                        {item
                                          ? rowStatus === 'online'
                                            ? `${rowTemperatureF}°F`
                                            : `Last ${rowTemperatureF}°F`
                                          : 'No data'}
                                      </span>

                                      <small
                                        className={
                                          `battery-state ${rowBatteryLevel}`
                                        }
                                        title={
                                          rowBatteryPercent != null
                                            ? `Battery ${rowBatteryPercent}% • ${rowBatteryLabel}`
                                            : 'Battery unavailable'
                                        }
                                      >
                                        {
                                          rowBatteryPercent != null
                                            ? `🔋 ${rowBatteryPercent}%`
                                            : '🔋 —'
                                        }
                                      </small>
                                    </>
                                  )
                              }
                            </div>

                            <span
                              title={
                                rowLastContactAt
                                  ? `${formatDateTime(rowLastContactAt)} · ${formatAge(rowLastContactAt)}`
                                  : 'No telemetry'
                              }
                            >
                              {
                                rowLastContactAt
                                  ? rowIsPhone
                                    ? `Contact ${formatAge(rowLastContactAt)}`
                                    : formatDateTime(rowLastContactAt)
                                  : 'No telemetry'
                              }
                            </span>

                            <div className="row-actions">
                              <button
                                onClick={() => {
                                  setSelectedDeviceId(
                                    asset.deviceId
                                  )
                                  setMapFocusRequest(
                                    (value) => value + 1
                                  )
                                  setSearchTerm('')
                                  setStatusFilter('all')
                                  setAssetTypeFilter('all')
                                  setGroupFilter('all')
                                  setShowOnline(true)
                                  setShowDelayed(true)
                                  setShowOffline(true)
                                  setFiltersOpen(true)
                                  setActiveView('map')
                                }}
                                type="button"
                              >
                                Locate
                              </button>

                              {
                                isAdmin && (
                                  <button
                                    onClick={() => {
                                      setSelectedDeviceId(
                                        asset.deviceId
                                      )
                                      setRenameError('')
                                      setRenameValue(
                                        asset.name || asset.deviceId
                                      )
                                      setRenameOpen(true)
                                    }}
                                    type="button"
                                  >
                                    Rename
                                  </button>
                                )
                              }

                              {
                                isAdmin && (
                                  <button
                                    onClick={() => {
                                      setSelectedDeviceId(
                                        asset.deviceId
                                      )
                                      setAssetGroupError('')
                                      setAssetGroupValue(
                                        asset.groupName || ''
                                      )
                                      setAssetGroupOpen(true)
                                    }}
                                    type="button"
                                  >
                                    Group
                                  </button>
                                )
                              }

                              {
                                isAdmin && !rowIsTruck && (
                                  <button
                                    onClick={() => {
                                      setSelectedDeviceId(
                                        asset.deviceId
                                      )
                                      setTemperatureLimitsError('')
                                      setTemperatureMinF(
                                        asset.temperatureMinC != null
                                          ? celsiusToFahrenheit(
                                              Number(asset.temperatureMinC)
                                            ).toFixed(1)
                                          : ''
                                      )
                                      setTemperatureMaxF(
                                        asset.temperatureMaxC != null
                                          ? celsiusToFahrenheit(
                                              Number(asset.temperatureMaxC)
                                            ).toFixed(1)
                                          : ''
                                      )
                                      setTemperatureAlertsEnabled(
                                        Boolean(
                                          asset.temperatureAlertsEnabled
                                        )
                                      )
                                      setTemperatureLimitsOpen(true)
                                    }}
                                    type="button"
                                  >
                                    Temp Limits
                                  </button>
                                )
                              }

                              <button
                                onClick={() => {
                                  setSelectedDeviceId(
                                    asset.deviceId
                                  )
                                  setDetailsOpen(true)
                                }}
                                type="button"
                              >
                                Details
                              </button>

                              {
                                isAdmin && (
                                  <button
                                    className="asset-delete-button"
                                    disabled={
                                      assetDeletingId === asset.id ||
                                      Boolean(rowDispatch)
                                    }
                                    onClick={() =>
                                      void deleteAsset(asset)
                                    }
                                    type="button"
                                    title={
                                      rowDispatch
                                        ? `Finish or cancel load ${rowDispatch.loadNumber} before deleting this asset.`
                                        : `Delete ${asset.name || asset.deviceId}`
                                    }
                                  >
                                    {
                                      assetDeletingId === asset.id
                                        ? 'Deleting…'
                                        : 'Delete'
                                    }
                                  </button>
                                )
                              }
                            </div>
                          </div>
                          </Fragment>
                        )
                      })
                    : (
                      <div className="page-empty">
                        No assets are available for this company.
                      </div>
                    )
                }

              </div>

            </section>
          )
        }

        {/* ================================= */}
        {/* DRIVER MANAGEMENT PAGE */}
        {/* ================================= */}

        {
          activeView === 'drivers' &&
          isAdmin && (
            <section className="workspace-page">
              <div className="page-header operations-drivers-header">
                <div>
                  <div className="operations-section-tabs" role="tablist" aria-label="Operations sections">
                    <button
                      type="button"
                      onClick={() => setActiveView('operations')}
                    >
                      Loads
                    </button>
                    <button
                      type="button"
                      className="active"
                      aria-selected="true"
                    >
                      Drivers
                    </button>
                  </div>
                  <span className="page-kicker">
                    Operations
                  </span>
                  <h1>
                    Driver Management
                  </h1>
                  <p>
                    Manage MavDriver accounts, truck assignments and driver access.
                  </p>
                </div>

                <button
                  className="primary-action"
                  type="button"
                  onClick={openCreateDriver}
                >
                  + Add Driver
                </button>
              </div>

              {
                driverManagerError && (
                  <div
                    style={{
                      marginBottom: 14,
                      padding: '11px 14px',
                      borderRadius: 10,
                      border: '1px solid rgba(239,68,68,.38)',
                      background: 'rgba(127,29,29,.18)',
                      color: '#fecaca',
                      fontWeight: 700
                    }}
                  >
                    {driverManagerError}
                  </div>
                )
              }

              <div className="page-card">
                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns:
                      'minmax(180px,1.4fr) minmax(190px,1.4fr) minmax(140px,1fr) minmax(130px,1fr) 110px minmax(180px,1fr)',
                    gap: 12,
                    alignItems: 'center',
                    padding: '13px 16px',
                    borderBottom:
                      '1px solid rgba(148,163,184,.18)',
                    color: '#94a3b8',
                    fontSize: '.72rem',
                    fontWeight: 850,
                    letterSpacing: '.08em',
                    textTransform: 'uppercase'
                  }}
                >
                  <span>Driver</span>
                  <span>Email</span>
                  <span>Internal TRK</span>
                  <span>Physical Truck</span>
                  <span>Status</span>
                  <span>Actions</span>
                </div>

                {
                  driverManagerLoading
                    ? (
                      <div className="page-empty">
                        Loading driver accounts...
                      </div>
                    )
                    : managedDrivers.length > 0
                      ? managedDrivers.map(
                          (driver) => (
                            <div
                              key={driver.id}
                              style={{
                                display: 'grid',
                                gridTemplateColumns:
                                  'minmax(180px,1.4fr) minmax(190px,1.4fr) minmax(140px,1fr) minmax(130px,1fr) 110px minmax(180px,1fr)',
                                gap: 12,
                                alignItems: 'center',
                                padding: '14px 16px',
                                borderBottom:
                                  '1px solid rgba(148,163,184,.12)'
                              }}
                            >
                              <div>
                                <strong
                                  style={{
                                    display: 'block',
                                    color: '#f8fafc'
                                  }}
                                >
                                  {
                                    driver.profile?.firstName ||
                                    driver.profile?.lastName
                                      ? `${driver.profile?.firstName || ''} ${driver.profile?.lastName || ''}`.trim()
                                      : driver.name
                                  }
                                </strong>
                                <small
                                  style={{
                                    color: '#64748b'
                                  }}
                                >
                                  {driver.profile?.phone || 'No phone'}
                                </small>
                              </div>

                              <span
                                style={{
                                  color: '#cbd5e1',
                                  overflow: 'hidden',
                                  textOverflow: 'ellipsis'
                                }}
                              >
                                {driver.email}
                              </span>

                              <strong
                                style={{
                                  color: '#93c5fd'
                                }}
                              >
                                {
                                  driver.profile
                                    ?.currentTruckNumber ||
                                  '—'
                                }
                              </strong>

                              <span
                                style={{
                                  color: '#cbd5e1'
                                }}
                              >
                                {
                                  driver.profile
                                    ?.physicalTruckNumber ||
                                  '—'
                                }
                              </span>

                              <span
                                className={
                                  `inline-status ${
                                    driver.active
                                      ? 'online'
                                      : 'offline'
                                  }`
                                }
                              >
                                {
                                  driver.active
                                    ? 'Active'
                                    : 'Disabled'
                                }
                              </span>

                              <div
                                className="row-actions"
                                style={{
                                  flexWrap: 'wrap'
                                }}
                              >
                                <button
                                  type="button"
                                  onClick={() =>
                                    openEditDriver(driver)
                                  }
                                >
                                  Edit
                                </button>

                                <button
                                  type="button"
                                  onClick={() =>
                                    void setDriverActiveState(
                                      driver,
                                      !driver.active
                                    )
                                  }
                                >
                                  {
                                    driver.active
                                      ? 'Disable'
                                      : 'Reactivate'
                                  }
                                </button>
                              </div>
                            </div>
                          )
                        )
                      : (
                        <div className="page-empty">
                          No MavDriver accounts yet.
                        </div>
                      )
                }
              </div>

              {
                driverModalOpen && (
                  <div
                    style={{
                      position: 'fixed',
                      inset: 0,
                      zIndex: 5000,
                      background:
                        'rgba(2,6,23,.78)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      padding: 20
                    }}
                    onMouseDown={(event) => {
                      if (
                        event.target ===
                        event.currentTarget
                      ) {
                        setDriverModalOpen(false)
                      }
                    }}
                  >
                    <div
                      className="page-card"
                      style={{
                        width: 'min(820px,96vw)',
                        maxHeight: '90vh',
                        overflowY: 'auto',
                        padding: 20
                      }}
                    >
                      <div
                        style={{
                          display: 'flex',
                          justifyContent:
                            'space-between',
                          gap: 16,
                          alignItems: 'center',
                          marginBottom: 18
                        }}
                      >
                        <div>
                          <span className="page-kicker">
                            Driver Account
                          </span>
                          <h2
                            style={{
                              margin:
                                '4px 0 0'
                            }}
                          >
                            {
                              editingDriverId != null
                                ? 'Edit Driver'
                                : 'Create Driver'
                            }
                          </h2>
                        </div>

                        <button
                          type="button"
                          onClick={() =>
                            setDriverModalOpen(false)
                          }
                        >
                          Close
                        </button>
                      </div>

                      <div
                        style={{
                          display: 'grid',
                          gridTemplateColumns:
                            'repeat(2,minmax(0,1fr))',
                          gap: 14
                        }}
                      >
                        {
                          [
                            ['First Name', 'firstName', 'text'],
                            ['Last Name', 'lastName', 'text'],
                            ['Email', 'email', 'email'],
                            [
                              editingDriverId != null
                                ? 'New Password (optional)'
                                : 'Temporary Password',
                              'password',
                              'password'
                            ],
                            ['Phone', 'phone', 'tel'],
                            ['Internal Tracking ID (Phone GPS)', 'currentTruckNumber', 'text'],
                            ['Physical Truck # (optional)', 'physicalTruckNumber', 'text'],
                            ['License #', 'licenseNumber', 'text'],
                            ['License State', 'licenseState', 'text'],
                            ['Trailer #', 'currentTrailerNumber', 'text'],
                            ['Trailer License', 'currentTrailerLicense', 'text']
                          ].map(
                            ([label, field, type]) => (
                              <label
                                key={field}
                                style={{
                                  display: 'grid',
                                  gap: 6
                                }}
                              >
                                <span
                                  style={{
                                    color: '#94a3b8',
                                    fontSize: '.75rem',
                                    fontWeight: 800
                                  }}
                                >
                                  {label}
                                </span>
                                <input
                                  type={type}
                                  value={
                                    driverForm[
                                      field as keyof typeof driverForm
                                    ]
                                  }
                                  onChange={(event) =>
                                    setDriverForm(
                                      (current) => ({
                                        ...current,
                                        [field]:
                                          field === 'phone'
                                            ? formatDispatchPhone(
                                                event.target.value
                                              )
                                            : field === 'currentTruckNumber' ||
                                                field === 'physicalTruckNumber' ||
                                                field === 'licenseState'
                                              ? event.target.value.toUpperCase()
                                              : event.target.value
                                      })
                                    )
                                  }
                                  placeholder={
                                    field === 'currentTruckNumber'
                                      ? 'TRK 106'
                                      : field === 'physicalTruckNumber'
                                        ? 'TRK 126'
                                        : ''
                                  }
                                />
                              </label>
                            )
                          )
                        }
                      </div>

                      <div
                        style={{
                          marginTop: 16,
                          padding: '12px 14px',
                          borderRadius: 10,
                          background:
                            'rgba(37,99,235,.10)',
                          border:
                            '1px solid rgba(96,165,250,.22)',
                          color: '#bfdbfe',
                          fontSize: '.78rem',
                          lineHeight: 1.5
                        }}
                      >
                        The Internal Tracking ID is the PHONE asset used by MAVTRACK for this driver's GPS. MAVTRACK creates that TRK asset automatically if it does not exist. Physical Truck # is optional and is validated only when you enter one.
                      </div>

                      {
                        driverManagerError && (
                          <div
                            style={{
                              marginTop: 14,
                              color: '#fecaca',
                              fontWeight: 700
                            }}
                          >
                            {driverManagerError}
                          </div>
                        )
                      }

                      <div
                        style={{
                          marginTop: 18,
                          display: 'flex',
                          justifyContent: 'flex-end',
                          gap: 10
                        }}
                      >
                        <button
                          type="button"
                          disabled={driverSaving}
                          onClick={() =>
                            setDriverModalOpen(false)
                          }
                        >
                          Cancel
                        </button>

                        <button
                          className="primary-action"
                          type="button"
                          disabled={driverSaving}
                          onClick={() =>
                            void saveDriverAccount()
                          }
                        >
                          {
                            driverSaving
                              ? 'Saving...'
                              : editingDriverId != null
                                ? 'Save Driver'
                                : 'Create Driver'
                          }
                        </button>
                      </div>
                    </div>
                  </div>
                )
              }
            </section>
          )
        }

        {/* ================================= */}
        {/* OPERATIONS PAGE */}
        {/* ================================= */}

        {
          activeView ===
            'operations' && (
            <section className="workspace-page operations-page operations-master-detail">

              <div className="operations-commandbar">
                <div className="operations-nav-block">
                  <div className="operations-section-tabs" role="tablist" aria-label="Operations sections">
                    <button
                      type="button"
                      className="active"
                      aria-selected="true"
                    >
                      Loads
                    </button>
                    {isAdmin && (
                      <button
                        type="button"
                        onClick={() => setActiveView('drivers')}
                      >
                        Drivers
                      </button>
                    )}
                  </div>
                </div>

                <div className="operations-title-block">
                  <span className="page-kicker">
                    Operations
                  </span>

                  <h1>
                    Dispatch Center
                  </h1>
                </div>

                <div className="operations-command-actions">
                  <select
                    value={dispatchStatusFilter}
                    onChange={(event) =>
                      setDispatchStatusFilter(
                        event.target.value as
                          'all' | DispatchStatus
                      )
                    }
                    aria-label="Dispatch status filter"
                  >
                    <option value="all">
                      All Statuses
                    </option>

                    {
                      dispatchStatusOptions
                        .filter((status) =>
                          operationsTab === 'active'
                            ? (
                                status !== 'DELIVERED' &&
                                status !== 'CANCELLED'
                              )
                            : (
                                status === 'DELIVERED' ||
                                status === 'CANCELLED'
                              )
                        )
                        .map((status) => (
                          <option
                            key={status}
                            value={status}
                          >
                            {dispatchStatusLabel(status)}
                          </option>
                        ))
                    }
                  </select>

                  <div className="operations-date-chip">
                    <span>Today</span>
                    <strong>
                      {
                        new Date(now).toLocaleDateString([], {
                          month: 'short',
                          day: 'numeric',
                          year: 'numeric'
                        })
                      }
                    </strong>
                  </div>

                  <button
                    className="secondary-action operations-refresh-button"
                    onClick={loadDispatches}
                    type="button"
                    disabled={dispatchLoading}
                  >
                    {dispatchLoading ? 'Refreshing…' : 'Refresh'}
                  </button>

                  <button
                    className="primary-action operations-new-dispatch"
                    onClick={() => {
                      setDispatchError('')
                      resetNewDispatchForm()
                      setNewDispatchOpen(true)
                    }}
                    type="button"
                  >
                    + New Dispatch
                  </button>
                </div>
              </div>

              {
                dispatchError && (
                  <div className="operations-error operations-error-compact">
                    {dispatchError}
                  </div>
                )
              }

              <div className="operations-split-workspace">
                <section className="operations-loads-pane">
                  <div className="operations-master-toolbar">
                    <div
                      className="operations-tabs operations-tabs-compact"
                      role="tablist"
                      aria-label="Operations load views"
                    >
                      <button
                        className={
                          operationsTab === 'active'
                            ? 'operations-tab active'
                            : 'operations-tab'
                        }
                        onClick={() => {
                          setOperationsTab('active')
                          setDispatchStatusFilter('all')
                          setSelectedOperationsDispatchId(null)
                        }}
                        role="tab"
                        aria-selected={operationsTab === 'active'}
                        type="button"
                      >
                        <span>Active Loads</span>
                        <strong>{activeDispatches.length}</strong>
                      </button>

                      <button
                        className={
                          operationsTab === 'history'
                            ? 'operations-tab active'
                            : 'operations-tab'
                        }
                        onClick={() => {
                          setOperationsTab('history')
                          setDispatchStatusFilter('all')
                          setSelectedOperationsDispatchId(null)
                        }}
                        role="tab"
                        aria-selected={operationsTab === 'history'}
                        type="button"
                      >
                        <span>Load History</span>
                        <strong>{completedDispatches.length}</strong>
                      </button>
                    </div>

                    <div className="operations-compact-search">
                      <span>⌕</span>
                      <input
                        value={dispatchSearch}
                        onChange={(event) =>
                          setDispatchSearch(event.target.value)
                        }
                        placeholder="Search load, asset or location"
                        aria-label="Search dispatches"
                      />

                      {
                        dispatchSearch && (
                          <button
                            type="button"
                            aria-label="Clear dispatch search"
                            onClick={() => setDispatchSearch('')}
                          >
                            ×
                          </button>
                        )
                      }
                    </div>

                    <select
                      value={dispatchGroupFilter}
                      onChange={(event) => {
                        setDispatchGroupFilter(event.target.value)
                        setSelectedOperationsDispatchId(null)
                      }}
                      aria-label="Filter loads by asset group"
                    >
                      <option value="all">All Groups</option>
                      {assetGroups.map((group) => (
                        <option key={group.name} value={group.name}>
                          {group.name}
                        </option>
                      ))}
                      <option value="__unassigned__">Unassigned</option>
                    </select>
                  </div>

                  <div className="operations-load-table-head">
                    <span>Load / Asset</span>
                    <span>Pickup</span>
                    <span>Delivery</span>
                    <span>Status</span>
                    <span>Movement</span>
                    <span>Temp</span>
                    <span>ETA</span>
                    <span className="operations-actions-head">
                      Actions
                    </span>
                  </div>

                  <div className="operations-load-scroll">
                    {
                      filteredDispatches.length > 0
                        ? filteredDispatches.map((dispatch) => {
                            const item =
                              dispatch.asset?.deviceId
                                ? fleetTelemetry[
                                    dispatch.asset.deviceId
                                  ] ?? null
                                : null

                            const rowStatus =
                              getDeviceStatusForTelemetry(item)

                            const rowStatusLabel =
                              getStatusLabelForAsset(
                                dispatch.asset,
                                item,
                                rowStatus
                              )

                            const rowLastContactAt =
                              getLastContactAtForAsset(
                                dispatch.asset,
                                item
                              )

                            const rowTempF =
                              item?.temperature != null
                                ? celsiusToFahrenheit(
                                    Number(item.temperature)
                                  ).toFixed(1)
                                : '--'

                            const isSelected =
                              selectedOperationsDispatch?.id ===
                              dispatch.id

                            const movementText =
                              getDetailedMovementLabel(
                                item,
                                rowStatus,
                                dispatch
                              )

                            return (
                              <article
                                className={
                                  isSelected
                                    ? 'operations-load-row selected'
                                    : 'operations-load-row'
                                }
                                key={dispatch.id}
                                onClick={() =>
                                  setSelectedOperationsDispatchId(
                                    dispatch.id
                                  )
                                }
                                onKeyDown={(event) => {
                                  if (
                                    event.key === 'Enter' ||
                                    event.key === ' '
                                  ) {
                                    event.preventDefault()
                                    setSelectedOperationsDispatchId(
                                      dispatch.id
                                    )
                                  }
                                }}
                                role="button"
                                tabIndex={0}
                              >
                                <div className="operations-load-cell load-cell">
                                  <strong>{dispatch.loadNumber}</strong>
                                  <small>
                                    {
                                      dispatch.asset?.name ||
                                      'Unassigned'
                                    }
                                  </small>
                                  <small>
                                    {
                                      dispatch.asset?.deviceId ||
                                      'No asset'
                                    }
                                  </small>
                                </div>

                                <div className="operations-load-cell route-cell">
                                  <strong>{dispatch.pickupName}</strong>
                                  <small>{dispatch.pickupAddress}</small>
                                  <small>
                                    {formatOperationsDate(
                                      dispatch.pickupScheduledAt
                                    )}
                                    {' · '}
                                    {formatOperationsTime(
                                      dispatch.pickupScheduledAt
                                    )}
                                  </small>
                                </div>

                                <div className="operations-load-cell route-cell">
                                  <strong>{dispatch.deliveryName}</strong>
                                  <small>{dispatch.deliveryAddress}</small>
                                  <small>
                                    {formatOperationsDate(
                                      dispatch.deliveryScheduledAt
                                    )}
                                    {' · '}
                                    {formatOperationsTime(
                                      dispatch.deliveryScheduledAt
                                    )}
                                  </small>
                                </div>

                                <div className="operations-load-cell status-cell">
                                  <span
                                    className={
                                      `dispatch-status-pill ${dispatch.status.toLowerCase()}`
                                    }
                                  >
                                    {dispatchStatusLabel(dispatch.status)}
                                  </span>
                                  {
                                    dispatch.status !== 'DELIVERED' &&
                                    dispatch.status !== 'CANCELLED' && (
                                      <small
                                        className={
                                          `operations-device-state ${rowStatus}`
                                        }
                                      >
                                        {rowStatusLabel}
                                      </small>
                                    )
                                  }
                                </div>

                                <div className="operations-load-cell movement-cell">
                                  <strong>{movementText}</strong>
                                  <small>
                                    {
                                      rowLastContactAt
                                        ? trackingSourceCode(dispatch.asset) === 'PHONE'
                                          ? `Contact ${formatAge(rowLastContactAt)}`
                                          : formatAge(rowLastContactAt)
                                        : 'No telemetry'
                                    }
                                  </small>
                                </div>

                                <div className="operations-load-cell temp-cell">
                                  <strong>
                                    {rowTempF === '--' ? '--' : `${rowTempF}°F`}
                                  </strong>
                                  {
                                    dispatch.temperatureSetpointC != null && (
                                      <small>
                                        Set:{' '}
                                        {celsiusToFahrenheit(
                                          Number(
                                            dispatch.temperatureSetpointC
                                          )
                                        ).toFixed(0)}°F
                                      </small>
                                    )
                                  }
                                </div>

                                <div className="operations-load-cell eta-cell">
                                  <strong>
                                    {formatOperationsTime(
                                      dispatch.deliveryScheduledAt
                                    )}
                                  </strong>
                                  <small>
                                    {formatOperationsDate(
                                      dispatch.deliveryScheduledAt
                                    )}
                                  </small>
                                </div>

                                <div className="operations-load-actions">
                                  {
                                    operationsTab === 'history'
                                      ? (
                                        <button
                                          className="operations-delete-row-button"
                                          type="button"
                                          disabled={
                                            dispatchDeletingId ===
                                            dispatch.id
                                          }
                                          onClick={(event) => {
                                            event.stopPropagation()
                                            void deleteHistoricalDispatch(
                                              dispatch
                                            )
                                          }}
                                          aria-label={
                                            `Delete ${dispatch.loadNumber}`
                                          }
                                          title="Delete load from history"
                                        >
                                          {
                                            dispatchDeletingId ===
                                            dispatch.id
                                              ? 'Deleting…'
                                              : 'Delete'
                                          }
                                        </button>
                                      )
                                      : (
                                        <button
                                          className="operations-open-row-button"
                                          type="button"
                                          onClick={(event) => {
                                            event.stopPropagation()
                                            setSelectedOperationsDispatchId(
                                              dispatch.id
                                            )
                                          }}
                                          aria-label={
                                            `Open ${dispatch.loadNumber}`
                                          }
                                        >
                                          View
                                        </button>
                                      )
                                  }
                                </div>
                              </article>
                            )
                          })
                        : (
                          <div className="operations-empty-state">
                            {
                              dispatchLoading
                                ? 'Loading dispatches...'
                                : operationsTab === 'active'
                                  ? 'No active loads match the current filters.'
                                  : 'No completed or cancelled loads match the current filters.'
                            }
                          </div>
                        )
                    }
                  </div>

                  <footer className="operations-list-footer">
                    <span>
                      Showing {filteredDispatches.length} of{' '}
                      {operationsDispatches.length}{' '}
                      {operationsTab === 'active'
                        ? 'active loads'
                        : 'history loads'}
                    </span>

                    <span>
                      <i /> Auto-refresh telemetry
                    </span>
                  </footer>
                </section>

                <aside className="operations-detail-pane">
                  {
                    selectedOperationsDispatch
                      ? (() => {
                          const dispatch =
                            selectedOperationsDispatch

                          const item =
                            dispatch.asset?.deviceId
                              ? fleetTelemetry[
                                  dispatch.asset.deviceId
                                ] ?? null
                              : null

                          const detailStatus =
                            getDeviceStatusForTelemetry(item)

                          const detailStatusLabel =
                            getStatusLabelForAsset(
                              dispatch.asset,
                              item,
                              detailStatus
                            )

                          const detailLastContactAt =
                            getLastContactAtForAsset(
                              dispatch.asset,
                              item
                            )

                          const detailTempF =
                            item?.temperature != null
                              ? celsiusToFahrenheit(
                                  Number(item.temperature)
                                ).toFixed(1)
                              : '--'

                          const rowSpeedMph =
                            item?.speedKph != null &&
                            Number.isFinite(
                              Number(item.speedKph)
                            )
                              ? Math.max(
                                  0,
                                  Number(item.speedKph)
                                ) * 0.621371
                              : 0

                          const recentTimelineEvents = [
                            ...(dispatch.statusEvents || [])
                          ]
                            .sort(
                              (a, b) =>
                                new Date(a.createdAt).getTime() -
                                new Date(b.createdAt).getTime()
                            )
                            .slice(-7)

                          const latestTimelineEventId =
                            recentTimelineEvents[
                              recentTimelineEvents.length - 1
                            ]?.id

                          const timelineEvents = [
                            ...recentTimelineEvents
                          ].sort((a, b) => {
                            const getEventOrder = (
                              event: DispatchStatusEvent
                            ) => {
                              const label =
                                `${event.title || ''} ${event.eventType || ''}`
                                  .toLowerCase()

                              const stopTypeOrder =
                                label.includes('pickup')
                                  ? 1
                                  : label.includes('drop')
                                    ? 2
                                    : event.status === 'ASSIGNED'
                                      ? 0
                                      : 3

                              const stopNumberMatch =
                                label.match(
                                  /(?:pickup|drop)\s*(\d+)/
                                )

                              const stopNumber =
                                stopNumberMatch
                                  ? Number(stopNumberMatch[1])
                                  : 0

                              const eventStepOrder =
                                label.includes('en route')
                                  ? 0
                                  : label.includes('arrived')
                                    ? 1
                                    : label.includes('completed')
                                      ? 2
                                      : 3

                              return [
                                stopTypeOrder,
                                stopNumber,
                                eventStepOrder,
                                new Date(event.createdAt).getTime()
                              ]
                            }

                            const aOrder = getEventOrder(a)
                            const bOrder = getEventOrder(b)

                            for (
                              let index = 0;
                              index < aOrder.length;
                              index += 1
                            ) {
                              if (aOrder[index] !== bOrder[index]) {
                                return aOrder[index] - bOrder[index]
                              }
                            }

                            return 0
                          })

                          const progressPercent =
                            dispatch.status === 'CANCELLED'
                              ? 100
                              : Math.min(
                                  100,
                                  Math.max(
                                    8,
                                    (dispatchProgressRank(
                                      dispatch.status
                                    ) / 6) * 100
                                  )
                                )

                          return (
                            <>
                              <div className="operations-detail-header">
                                <div>
                                  <div className="operations-detail-title-row">
                                    <h2>{dispatch.loadNumber}</h2>

                                    <span
                                      className={
                                        `dispatch-status-pill ${dispatch.status.toLowerCase()}`
                                      }
                                    >
                                      {dispatchStatusLabel(dispatch.status)}
                                    </span>

                                    {
                                      dispatch.status !== 'DELIVERED' &&
                                      dispatch.status !== 'CANCELLED' && (
                                        <span
                                          className={
                                            `operations-device-state ${detailStatus}`
                                          }
                                        >
                                          {detailStatusLabel}
                                        </span>
                                      )
                                    }
                                  </div>

                                  <small>
                                    Updated{' '}
                                    {
                                      detailLastContactAt
                                        ? trackingSourceCode(dispatch.asset) === 'PHONE'
                                          ? `confirmed contact ${formatAge(detailLastContactAt)}`
                                          : formatAge(detailLastContactAt)
                                        : 'without live telemetry'
                                    }
                                  </small>
                                </div>

                                <button
                                  className="operations-detail-close"
                                  onClick={() =>
                                    setSelectedOperationsDispatchId(-1)
                                  }
                                  type="button"
                                  aria-label="Close load details"
                                >
                                  ×
                                </button>
                              </div>

                              <div className="operations-detail-scroll">
                                <section className="operations-summary-card">
                                  <div>
                                    <span>Assigned Asset</span>
                                    <strong>
                                      {
                                        dispatch.asset?.name ||
                                        'Unassigned'
                                      }
                                    </strong>
                                    <small>
                                      {
                                        dispatch.asset?.deviceId ||
                                        'No trailer assigned'
                                      }
                                    </small>
                                  </div>

                                  <div>
                                    <span>Temperature</span>
                                    <strong className="operations-temp-value">
                                      {
                                        detailTempF === '--'
                                          ? '--'
                                          : `${detailTempF}°F`
                                      }
                                    </strong>
                                    <small>
                                      {
                                        dispatch.temperatureSetpointC != null
                                          ? `Set ${celsiusToFahrenheit(
                                              Number(
                                                dispatch.temperatureSetpointC
                                              )
                                            ).toFixed(0)}°F`
                                          : 'No setpoint'
                                      }
                                    </small>
                                  </div>

                                  <div>
                                    <span>ETA</span>
                                    <strong>
                                      {formatOperationsTime(
                                        dispatch.deliveryScheduledAt
                                      )}
                                    </strong>
                                    <small>
                                      {formatOperationsDate(
                                        dispatch.deliveryScheduledAt
                                      )}
                                    </small>
                                  </div>
                                </section>

                                <section className="operations-route-card">
                                  <div className="operations-route-stop">
                                    <span>Pickup</span>
                                    <strong>{dispatch.pickupName}</strong>
                                    <small>{dispatch.pickupAddress}</small>
                                    <small>
                                      {formatDateTime(
                                        dispatch.pickupScheduledAt
                                      )}
                                    </small>
                                  </div>

                                  <div className="operations-route-line">
                                    <i />
                                    <span>→</span>
                                    <i />
                                  </div>

                                  <div className="operations-route-stop">
                                    <span>Delivery</span>
                                    <strong>{dispatch.deliveryName}</strong>
                                    <small>{dispatch.deliveryAddress}</small>
                                    <small>
                                      {formatDateTime(
                                        dispatch.deliveryScheduledAt
                                      )}
                                    </small>
                                  </div>
                                </section>

                                <section className="operations-load-data-card">
                                  <div className="operations-card-heading-row">
                                    <div>
                                      <span className="page-kicker">Load Data</span>
                                      <h3>Trip Information</h3>
                                    </div>

                                    <span className="operations-assignment-chip">
                                      {dispatch.assignmentStatus || 'UNASSIGNED'}
                                    </span>
                                  </div>

                                  <dl className="operations-load-data-grid">
                                    <div>
                                      <dt>Driver</dt>
                                      <dd>
                                        {
                                          dispatch.driver?.profile?.firstName ||
                                          dispatch.driver?.profile?.lastName
                                            ? `${dispatch.driver?.profile?.firstName || ''} ${dispatch.driver?.profile?.lastName || ''}`.trim()
                                            : dispatch.driver?.name ||
                                              dispatch.manualDriverName ||
                                              'Unassigned'
                                        }
                                      </dd>
                                    </div>
                                    <div>
                                      <dt>Dispatcher</dt>
                                      <dd>{dispatch.dispatcherName || '—'}</dd>
                                    </div>
                                    <div>
                                      <dt>PO #</dt>
                                      <dd>{dispatch.poNumber || '—'}</dd>
                                    </div>
                                    <div>
                                      <dt>B/L #</dt>
                                      <dd>{dispatch.bolNumber || '—'}</dd>
                                    </div>
                                    <div>
                                      <dt>Pickup Ref</dt>
                                      <dd>{dispatch.pickupReference || '—'}</dd>
                                    </div>
                                    <div>
                                      <dt>Delivery Ref</dt>
                                      <dd>{dispatch.deliveryReference || '—'}</dd>
                                    </div>
                                    <div>
                                      <dt>Truck</dt>
                                      <dd>{dispatch.truckNumber || '—'}</dd>
                                    </div>
                                    <div>
                                      <dt>Trailer</dt>
                                      <dd>{dispatch.trailerNumber || '—'}</dd>
                                    </div>
                                  </dl>

                                  {
                                    dispatch.driverInstructions && (
                                      <div className="operations-driver-instructions">
                                        <span>Driver Instructions</span>
                                        <p>{dispatch.driverInstructions}</p>
                                      </div>
                                    )
                                  }
                                </section>

                                {(() => {
                                  const ownerSignatureDocument =
                                    (dispatch.documents || []).find(
                                      (document) =>
                                        document.isSignature &&
                                        String(document.description || '').toLowerCase().includes('owner / authorized signer')
                                    )

                                  const driverSignatureDocument =
                                    (dispatch.documents || []).find(
                                      (document) =>
                                        document.isSignature &&
                                        String(document.description || '').toLowerCase().includes('driver acceptance signature')
                                    )

                                  const ownerSignatureStatus =
                                    dispatch.signatureRequests?.[0]?.status || 'PENDING'

                                  return (
                                <section className="operations-progress-card operations-documents-card">
                                  <div className="operations-card-heading-row">
                                    <div>
                                      <span className="page-kicker">
                                        Load Documents
                                      </span>
                                      <h3>
                                        Documents & Signatures
                                      </h3>
                                    </div>

                                    {
                                      dispatch.signatureRequests?.[0] && (
                                        <div className={`operations-signature-state ${String(dispatch.signatureRequests[0].status).toLowerCase()}`}>
                                          <span>Owner Confirmation</span>
                                          <strong>
                                            {dispatch.signatureRequests[0].status === 'SIGNED'
                                              ? 'Signed'
                                              : dispatch.signatureRequests[0].status === 'CHANGES_REQUESTED'
                                                ? 'Changes Requested'
                                                : 'Pending Signature'}
                                          </strong>
                                          <small>{dispatch.signatureRequests[0].signerEmail}</small>
                                        </div>
                                      )
                                    }

                                    {ownerSignatureStatus !== "SIGNED" && dispatch.status !== "DELIVERED" && dispatch.status !== "CANCELLED" && (
                                      <button type="button" className="secondary-action" disabled={ownerEmailBusy === dispatch.id} onClick={() => void sendOwnerEmail(dispatch.id)}>
                                        {ownerEmailBusy === dispatch.id ? "Sending..." : "Send / Resend Owner Email"}
                                      </button>
                                    )}

                                    <label className="secondary-action dispatch-document-upload">
                                      {
                                        documentUploadingId === dispatch.id
                                          ? 'Uploading…'
                                          : '+ Add Document'
                                      }
                                      <input
                                        type="file"
                                        accept="image/*,.pdf,.doc,.docx,.xls,.xlsx"
                                        disabled={
                                          documentUploadingId === dispatch.id
                                        }
                                        onChange={(event) => {
                                          const file =
                                            event.target.files?.[0]

                                          if (file) {
                                            void uploadDispatchDocument(
                                              dispatch.id,
                                              file
                                            )
                                          }

                                          event.currentTarget.value = ''
                                        }}
                                      />
                                    </label>
                                  </div>

                                  <div className="operations-signature-packet">
                                    <button
                                      type="button"
                                      className={`operations-signature-page ${ownerSignatureDocument ? 'complete' : 'pending'}`}
                                      onClick={() => openLoadDocumentPacket(dispatch.id)}
                                    >
                                      <div>
                                        <span>PAGE 1</span>
                                        <strong>Owner Authorization</strong>
                                        <small>
                                          {ownerSignatureStatus === 'SIGNED'
                                            ? `Signed${dispatch.signatureRequests?.[0]?.signerName ? ` by ${dispatch.signatureRequests[0].signerName}` : ''}`
                                            : ownerSignatureStatus === 'CHANGES_REQUESTED'
                                              ? 'Changes requested'
                                              : 'Waiting for owner signature'}
                                        </small>
                                      </div>
                                      <b>{ownerSignatureDocument ? 'SIGNED ✓' : ownerSignatureStatus === 'CHANGES_REQUESTED' ? 'CHANGES' : 'PENDING'}</b>
                                    </button>

                                    <button
                                      type="button"
                                      className={`operations-signature-page ${driverSignatureDocument ? 'complete' : ownerSignatureStatus === 'SIGNED' ? 'ready' : 'blocked'}`}
                                      onClick={() => openLoadDocumentPacket(dispatch.id)}
                                    >
                                      <div>
                                        <span>PAGE 2</span>
                                        <strong>Driver Acceptance</strong>
                                        <small>
                                          {driverSignatureDocument
                                            ? `Signed${driverSignatureDocument.signedBy ? ` by ${driverSignatureDocument.signedBy}` : ''}`
                                            : ownerSignatureStatus === 'SIGNED'
                                              ? 'Owner approved · waiting for driver acceptance'
                                              : 'Blocked until owner authorization is signed'}
                                        </small>
                                      </div>
                                      <b>{driverSignatureDocument ? 'SIGNED ✓' : ownerSignatureStatus === 'SIGNED' ? 'READY' : 'BLOCKED'}</b>
                                    </button>
                                  </div>

                                  {
                                    (dispatch.documents || []).length > 0
                                      ? (
                                        <div className="dispatch-document-list">
                                          {
                                            (dispatch.documents || []).map(
                                              (document) => (
                                                <button
                                                  type="button"
                                                  className="dispatch-document-row"
                                                  key={document.id}
                                                  onClick={() =>
                                                    document.isSignature
                                                      ? openLoadDocumentPacket(dispatch.id)
                                                      : void openDispatchDocument(
                                                          dispatch.id,
                                                          document.id,
                                                          document.originalName
                                                        )
                                                  }
                                                >
                                                  <span className="dispatch-document-kind">
                                                    {
                                                      document.isSignature
                                                        ? 'SIGN'
                                                        : document.category === 'PHOTO'
                                                          ? 'IMG'
                                                          : 'DOC'
                                                    }
                                                  </span>
                                                  <span>
                                                    <strong>
                                                      {document.originalName}
                                                    </strong>
                                                    <small>
                                                      {
                                                        document.isSignature
                                                          ? `Signed by ${document.signedBy || 'driver'}`
                                                          : `Uploaded by ${document.uploadedByName || document.uploadedByRole}`
                                                      }
                                                      {' · '}
                                                      {formatDateTime(document.createdAt)}
                                                    </small>
                                                  </span>
                                                  <b>
                                                    View
                                                  </b>
                                                </button>
                                              )
                                            )
                                          }
                                        </div>
                                      )
                                      : (
                                        <p className="dispatch-stop-empty">
                                          No documents uploaded yet.
                                        </p>
                                      )
                                  }
                                </section>
                                  )
                                })()}

                                <section className="operations-progress-card">
                                  <div className="operations-card-heading-row">
                                    <div>
                                      <span className="page-kicker">
                                        Load Timeline
                                      </span>
                                      <h3>Progress</h3>
                                    </div>

                                    <strong>
                                      {Math.round(progressPercent)}%
                                    </strong>
                                  </div>

                                  <div className="operations-progress-bar">
                                    <i
                                      style={{
                                        width: `${progressPercent}%`
                                      }}
                                    />
                                  </div>

                                  <div className="operations-timeline">
                                    {
                                      timelineEvents.length > 0
                                        ? timelineEvents.map(
                                            (event) => {
                                              const isLatest =
                                                event.id ===
                                                latestTimelineEventId

                                              return (
                                                <div
                                                  className={
                                                    isLatest
                                                      ? 'operations-timeline-item current'
                                                      : 'operations-timeline-item complete'
                                                  }
                                                  key={event.id}
                                                >
                                                  <i />
                                                  <div>
                                                    <strong>
                                                      {
                                                        event.title ||
                                                        dispatchStatusLabel(
                                                          event.status
                                                        )
                                                      }
                                                    </strong>
                                                    <span>
                                                      {formatDateTime(
                                                        event.createdAt
                                                      )}
                                                    </span>
                                                    {
                                                      event.notes && (
                                                        <small>
                                                          {event.notes}
                                                        </small>
                                                      )
                                                    }
                                                  </div>
                                                </div>
                                              )
                                            }
                                          )
                                        : (
                                          <div className="operations-timeline-item current">
                                            <i />
                                            <div>
                                              <strong>
                                                {dispatchStatusLabel(
                                                  dispatch.status
                                                )}
                                              </strong>
                                              <span>
                                                {formatDateTime(
                                                  dispatch.updatedAt
                                                )}
                                              </span>
                                            </div>
                                          </div>
                                        )
                                    }
                                  </div>
                                </section>

                                <div className="operations-detail-bottom-grid">
                                  <section className="operations-assigned-card">
                                    <div className="operations-card-heading-row">
                                      <div>
                                        <span className="page-kicker">
                                          Assigned Asset
                                        </span>
                                        <h3>
                                          {
                                            dispatch.asset?.name ||
                                            'Unassigned'
                                          }
                                        </h3>
                                      </div>

                                      <span
                                        className={
                                          `inline-status ${detailStatus}`
                                        }
                                      >
                                        {detailStatusLabel}
                                      </span>
                                    </div>

                                    <dl>
                                      <div>
                                        <dt>Device</dt>
                                        <dd>
                                          {
                                            dispatch.asset?.deviceId ||
                                            'No asset'
                                          }
                                        </dd>
                                      </div>
                                      <div>
                                        <dt>Movement</dt>
                                        <dd>
                                          {getDetailedMovementLabel(
                                            item,
                                            detailStatus,
                                            dispatch
                                          )}
                                        </dd>
                                      </div>
                                      <div>
                                        <dt>Speed</dt>
                                        <dd>
                                          {rowSpeedMph.toFixed(1)} mph
                                        </dd>
                                      </div>
                                    </dl>

                                    {
                                      dispatch.asset?.deviceId && (
                                        <button
                                          className="secondary-action operations-full-button"
                                          onClick={() => {
                                            setSelectedDeviceId(
                                              dispatch.asset.deviceId
                                            )
                                            setMapFocusRequest(
                                              (value) => value + 1
                                            )
                                            setActiveView('map')
                                          }}
                                          type="button"
                                        >
                                          View Asset on Map
                                        </button>
                                      )
                                    }
                                  </section>

                                  <section className="operations-quick-actions-card">
                                    <span className="page-kicker">
                                      Quick Actions
                                    </span>

                                    <button
                                      type="button"
                                      onClick={() =>
                                        openEditDispatch(dispatch)
                                      }
                                    >
                                      <span>✎</span>
                                      <strong>Edit Load</strong>
                                    </button>

                                    <button
                                      type="button"
                                      onClick={() =>
                                        openShareDispatch(dispatch)
                                      }
                                    >
                                      <span>↗</span>
                                      <strong>Share Load</strong>
                                    </button>

                                    {
                                      operationsTab === 'history'
                                        ? (
                                          <button
                                            className="operations-delete-detail-button"
                                            type="button"
                                            disabled={
                                              dispatchDeletingId ===
                                              dispatch.id
                                            }
                                            onClick={() =>
                                              void deleteHistoricalDispatch(
                                                dispatch
                                              )
                                            }
                                          >
                                            <span>⌫</span>
                                            <strong>
                                              {
                                                dispatchDeletingId ===
                                                dispatch.id
                                                  ? 'Deleting Load…'
                                                  : 'Delete Load'
                                              }
                                            </strong>
                                          </button>
                                        )
                                        : (
                                          (dispatch.stops || []).length > 2
                                            ? (
                                              <div className="operations-quick-route-status">
                                                <div className="operations-quick-route-summary">
                                                  <div className="operations-quick-route-summary-top">
                                                    <span>Overall Status</span>
                                                    <strong className={`dispatch-status-pill ${dispatch.status.toLowerCase()}`}>
                                                      {dispatchStatusLabel(dispatch.status)}
                                                    </strong>
                                                  </div>
                                                  <small>For multi-stop loads, update each pickup/drop below. MAVTRACK calculates the overall load status automatically.</small>
                                                </div>

                                                <div className="operations-quick-stop-list">
                                                  {[...(dispatch.stops || [])]
                                                    .sort((a, b) =>
                                                      a.type === b.type
                                                        ? (a.pairNumber || a.sequence) - (b.pairNumber || b.sequence)
                                                        : a.type === 'PICKUP'
                                                          ? -1
                                                          : 1
                                                    )
                                                    .map((stop) => (
                                                      <div
                                                        className={`operations-quick-stop-control ${String(stop.status).toLowerCase()}`}
                                                        key={`quick-${stop.id ?? `${stop.sequence}-${stop.type}`}`}
                                                      >
                                                        <div className="operations-quick-stop-copy">
                                                          <strong>
                                                            {stop.type === 'PICKUP' ? 'Pickup' : 'Drop'} {stop.pairNumber || stop.sequence}
                                                          </strong>
                                                          <span>{stop.name}</span>
                                                          <small>{stop.address}</small>
                                                        </div>

                                                        <select
                                                          value={stop.status}
                                                          disabled={!stop.id || dispatch.status === 'CANCELLED'}
                                                          onChange={(event) => {
                                                            if (stop.id) {
                                                              void updateDispatchStopStatus(
                                                                dispatch.id,
                                                                stop.id,
                                                                event.target.value as DispatchStopRecord['status']
                                                              )
                                                            }
                                                          }}
                                                          aria-label={`${stop.type === 'PICKUP' ? 'Pickup' : 'Drop'} ${stop.pairNumber || stop.sequence} status`}
                                                        >
                                                          <option value="PENDING">Pending</option>
                                                          <option value="EN_ROUTE">En route</option>
                                                          <option value="ARRIVED">Arrived</option>
                                                          <option value="COMPLETED">
                                                            {stop.type === 'PICKUP' ? 'Picked up / Completed' : 'Delivered / Completed'}
                                                          </option>
                                                        </select>
                                                      </div>
                                                    ))}
                                                </div>

                                                <div className="operations-quick-route-footer">
                                                  <small>Completed pickups/drops stay recorded individually and are shown on the customer tracking page.</small>
                                                  {dispatch.status !== 'CANCELLED' && (
                                                    <button
                                                      className="operations-cancel-load-button"
                                                      type="button"
                                                      onClick={() => {
                                                        if (window.confirm(`Cancel load ${dispatch.loadNumber}?`)) {
                                                          void updateDispatchStatus(dispatch.id, 'CANCELLED')
                                                        }
                                                      }}
                                                    >
                                                      Cancel Entire Load
                                                    </button>
                                                  )}
                                                </div>
                                              </div>
                                            )
                                            : (
                                              <label>
                                                <span>Overall Status</span>
                                                <select
                                                  value={dispatch.status}
                                                  onChange={(event) =>
                                                    updateDispatchStatus(
                                                      dispatch.id,
                                                      event.target.value as DispatchStatus
                                                    )
                                                  }
                                                  aria-label={
                                                    `Status for ${dispatch.loadNumber}`
                                                  }
                                                >
                                                  {
                                                    dispatchStatusOptions.map(
                                                      (status) => (
                                                        <option
                                                          key={status}
                                                          value={status}
                                                        >
                                                          {dispatchStatusLabel(status)}
                                                        </option>
                                                      )
                                                    )
                                                  }
                                                </select>
                                              </label>
                                            )
                                        )
                                    }
                                  </section>
                                </div>

                                {
                                  operationsTab === 'history' && (
                                    <div className="operations-history-note">
                                      Historical load details are preserved here. Live device values shown in the assigned asset card reflect the asset's current telemetry.
                                    </div>
                                  )
                                }
                              </div>
                            </>
                          )
                        })()
                      : (
                        <div className="operations-detail-empty">
                          <span className="page-kicker">Load Details</span>
                          <h2>Select a load</h2>
                          <p>
                            Choose a load from the list to view its route, timeline, trailer telemetry and actions.
                          </p>
                        </div>
                      )
                  }
                </aside>
              </div>

              {
                newDispatchOpen && (
                  <div
                    className="modal-backdrop"
                    onMouseDown={() => {
                      if (!newDispatchSaving) {
                        setNewDispatchOpen(false)
                      }
                    }}
                  >
                    <section
                      className="details-modal dispatch-modal"
                      onMouseDown={(event) =>
                        event.stopPropagation()
                      }
                    >
                      <div className="modal-header">
                        <div>
                          <span className="page-kicker">
                            Operations
                          </span>

                          <h2>
                            New Dispatch
                          </h2>
                        </div>

                        <button
                          className="modal-close"
                          onClick={() =>
                            setNewDispatchOpen(false)
                          }
                          type="button"
                          disabled={newDispatchSaving}
                        >
                          ×
                        </button>
                      </div>

                      <div className="dispatch-form-grid dispatch-form-grid-real">
                        <section className="dispatch-form-group">
                          <div className="dispatch-form-section-title">
                            LOAD / TRIP
                          </div>
                          <div className="dispatch-form-group-grid">
                            <label>
                              <span>Trip / Load Number *</span>
                              <input
                                value={newDispatchForm.loadNumber}
                                readOnly
                                inputMode="numeric"
                                aria-label="Automatically generated 8 digit trip load number"
                                title="MAVTRACK generates this 8-digit reference automatically."
                              />
                            </label>
                            <label>
                              <span>Dispatcher</span>
                              <input
                                value={newDispatchForm.dispatcherName}
                                readOnly
                                title="Automatically set from the signed-in user"
                              />
                            </label>
                            <label>
                              <span>Dispatcher Phone</span>
                              <input
                                value={newDispatchForm.dispatcherPhone}
                                readOnly
                                placeholder="(831) 000-0000"
                                title="Automatically set from the signed-in user"
                              />
                            </label>
                            <label>
                              <span>Reference #</span>
                              <input
                                value={newDispatchForm.referenceNumber}
                                onChange={(event) =>
                                  setNewDispatchForm((current) => ({
                                    ...current,
                                    referenceNumber: event.target.value
                                  }))
                                }
                                placeholder="Reference"
                              />
                            </label>
                            <label>
                              <span>P.O. #</span>
                              <input
                                value={newDispatchForm.poNumber}
                                onChange={(event) =>
                                  setNewDispatchForm((current) => ({
                                    ...current,
                                    poNumber: event.target.value
                                  }))
                                }
                                placeholder="126543"
                              />
                            </label>
                            <label>
                              <span>B/L #</span>
                              <input
                                value={newDispatchForm.bolNumber}
                                onChange={(event) =>
                                  setNewDispatchForm((current) => ({
                                    ...current,
                                    bolNumber: event.target.value
                                  }))
                                }
                                placeholder="126543"
                              />
                            </label>
                          </div>
                        </section>
                        <section className="dispatch-form-group">
                          <div className="dispatch-form-section-title">
                            EQUIPMENT / CARRIER
                          </div>
                          <div className="dispatch-form-group-grid">
                            <label>
                              <span>Asset Group</span>
                              <select
                                value={newDispatchAssetGroup}
                                onChange={(event) => {
                                  setNewDispatchAssetGroup(event.target.value)
                                  setNewDispatchForm((current) => ({
                                    ...current,
                                    assetId: '',
                                    driverId: '',
                                    truckNumber: '',
                                    trailerNumber: '',
                                    trailerLicense: ''
                                  }))
                                }}
                              >
                                <option value="all">All Groups</option>
                                {assetGroups.map((group) => (
                                  <option key={group.name} value={group.name}>
                                    {group.name} ({group.count})
                                  </option>
                                ))}
                                <option value="__unassigned__">Unassigned</option>
                              </select>
                            </label>
                            <label>
                              <span>Tracked Asset</span>
                              <select
                                value={newDispatchForm.assetId}
                                onChange={(event) =>
                                  applyTrackedAssetSelection(
                                    event.target.value,
                                    'new'
                                  )
                                }
                              >
                                <option value="">Unassigned asset</option>
                                {availableAssets.map((asset) => (
                                  <option
                                    key={asset.id}
                                    value={asset.id}
                                  >
                                    {asset.name?.trim() || asset.deviceId}
                                  </option>
                                ))}
                              </select>

                              {
                                selectedNewTruckDriver
                                  ? (
                                    <div className="dispatch-driver-compact">
                                      <strong className="dispatch-driver-compact-name">
                                        {
                                          selectedNewTruckDriver.profile?.firstName ||
                                          selectedNewTruckDriver.profile?.lastName
                                            ? `${selectedNewTruckDriver.profile?.firstName || ''} ${selectedNewTruckDriver.profile?.lastName || ''}`.trim()
                                            : selectedNewTruckDriver.name || selectedNewTruckDriver.email
                                        }
                                      </strong>
                                      <span>
                                        Phone: {selectedNewTruckDriver.profile?.phone || '—'}
                                      </span>
                                      <span>
                                        License: {
                                          selectedNewTruckDriver.profile?.licenseNumber || '—'
                                        }{
                                          selectedNewTruckDriver.profile?.licenseState
                                            ? ` · ${selectedNewTruckDriver.profile.licenseState}`
                                            : ''
                                        }
                                      </span>
                                      <span>
                                        Truck: {selectedNewTruckDriver.profile?.physicalTruckNumber || '—'}
                                      </span>
                                      <span>
                                        Trailer: {selectedNewTruckDriver.profile?.currentTrailerNumber || '—'}
                                        {selectedNewTruckDriver.profile?.currentTrailerLicense
                                          ? ` · ${selectedNewTruckDriver.profile.currentTrailerLicense}`
                                          : ''}
                                      </span>
                                    </div>
                                  )
                                  : newDispatchForm.assetId &&
                                    assetTypeCode(
                                      assets.find(
                                        (asset) =>
                                          String(asset.id) ===
                                          newDispatchForm.assetId
                                      )
                                    ) === 'TRK'
                                    ? (
                                      <small
                                        style={{
                                          display: 'block',
                                          marginTop: 7,
                                          color: '#f59e0b'
                                        }}
                                      >
                                        No driver has this TRK selected in MavApp profile.
                                      </small>
                                    )
                                    : null
                              }
                            </label>
                            {selectedNewDispatchAsset && !selectedNewIsPhone && (
                              <label className="dispatch-manual-driver-field">
                                <span>Driver Name *</span>
                                <input
                                  value={newDispatchForm.manualDriverName}
                                  onChange={(event) =>
                                    setNewDispatchForm((current) => ({
                                      ...current,
                                      manualDriverName: event.target.value
                                    }))
                                  }
                                  placeholder="Driver name"
                                  autoComplete="off"
                                />
                              </label>
                            )}
                            <label>
                              <span>Truck #</span>
                              <input
                                value={newDispatchForm.truckNumber}
                                onChange={(event) =>
                                  setNewDispatchForm((current) => ({
                                    ...current,
                                    truckNumber: event.target.value
                                  }))
                                }
                                placeholder="TRK-014"
                              />
                            </label>
                            <label>
                              <span>Trailer #</span>
                              <input
                                value={newDispatchForm.trailerNumber}
                                onChange={(event) =>
                                  setNewDispatchForm((current) => ({
                                    ...current,
                                    trailerNumber: event.target.value
                                  }))
                                }
                                placeholder="TRL-205"
                              />
                            </label>
                            <label>
                              <span>Trailer License</span>
                              <input
                                value={newDispatchForm.trailerLicense}
                                onChange={(event) =>
                                  setNewDispatchForm((current) => ({
                                    ...current,
                                    trailerLicense: event.target.value
                                  }))
                                }
                                placeholder="Trailer plate"
                              />
                            </label>
                            <label>
                              <span>Carrier</span>
                              <input
                                value={newDispatchForm.carrierName}
                                onChange={(event) =>
                                  setNewDispatchForm((current) => ({
                                    ...current,
                                    carrierName: event.target.value
                                  }))
                                }
                                placeholder="Darlin's Trucking LLC"
                              />
                            </label>
                            <label>
                              <span>Lessor</span>
                              <input
                                value={newDispatchForm.lessorName}
                                onChange={(event) =>
                                  setNewDispatchForm((current) => ({
                                    ...current,
                                    lessorName: event.target.value
                                  }))
                                }
                                placeholder="Carrier / lessor"
                              />
                            </label>
                            <label className="wide">
                              <span>Owner / Authorized Signer Email *</span>
                              <input
                                type="email"
                                value={newDispatchForm.authorizedSignerEmail}
                                onChange={(event) =>
                                  setNewDispatchForm((current) => ({
                                    ...current,
                                    authorizedSignerEmail:
                                      event.target.value
                                  }))
                                }
                                placeholder="owner@company.com"
                                autoCapitalize="none"
                                autoComplete="email"
                              />
                            </label>
                          </div>
                        </section>
                        <section className="dispatch-form-group dispatch-pair-primary pickup">
                          <div className="dispatch-form-section-title">
                            PICKUP 1
                          </div>
                          <div className="dispatch-form-group-grid">
                            <label>
                              <span>Customer / Location Code</span>
                              <CustomerLocationInput
                                code={newDispatchForm.pickupCustomerCode}
                                onCodeChange={(value) =>
                                  setNewDispatchForm((current) => ({ ...current, pickupCustomerCode: value }))
                                }
                                onSelect={(location) =>
                                  setNewDispatchForm((current) => ({
                                    ...current,
                                    pickupCustomerCode: location.code,
                                    pickupName: location.customerName,
                                    pickupAddress: location.address,
                                    pickupPhone: formatDispatchPhone(location.phone || ''),
                                    pickupLatitude: location.latitude ?? null,
                                    pickupLongitude: location.longitude ?? null
                                  }))
                                }
                              />
                            </label>
                            <label>
                              <span>Pickup Facility *</span>
                              <input
                                value={newDispatchForm.pickupName}
                                onChange={(event) =>
                                  setNewDispatchForm((current) => ({
                                    ...current,
                                    pickupName: event.target.value
                                  }))
                                }
                                placeholder="Facility name"
                              />
                            </label>
                            <label>
                              <span>Appointment</span>
                              <input type="datetime-local"
                                value={newDispatchForm.pickupScheduledAt}
                                onChange={(event) =>
                                  setNewDispatchForm((current) => ({
                                    ...current,
                                    pickupScheduledAt: event.target.value
                                  }))
                                }
                                placeholder=""
                              />
                            </label>
                            <label>
                              <span>Phone</span>
                              <input
                                value={newDispatchForm.pickupPhone}
                                onChange={(event) =>
                                  setNewDispatchForm((current) => ({
                                    ...current,
                                    pickupPhone: formatDispatchPhone(event.target.value)
                                  }))
                                }
                                placeholder="000 000 0000"
                              />
                            </label>
                            <label className="wide">
                              <span>Pickup Address *</span>
                              <AddressAutocompleteInput
                                value={newDispatchForm.pickupAddress}
                                onChange={(value) =>
                                  setNewDispatchForm((current) => ({
                                    ...current,
                                    pickupAddress: value
                                  }))
                                }
                                onSelect={(item) =>
                                  setNewDispatchForm((current) => ({
                                    ...current,
                                    pickupAddress: item.formatted,
                                    pickupLatitude: item.latitude ?? null,
                                    pickupLongitude: item.longitude ?? null
                                  }))
                                }
                              />
                            </label>
                            <label>
                              <span>Pickup Ref #</span>
                              <input
                                value={newDispatchForm.pickupReference}
                                onChange={(event) =>
                                  setNewDispatchForm((current) => ({
                                    ...current,
                                    pickupReference: event.target.value
                                  }))
                                }
                                placeholder="126543"
                              />
                            </label>
                          </div>
                        </section>

                        <section className="dispatch-form-group dispatch-pair-primary drop">
                          <div className="dispatch-form-section-title">
                            DROP 1
                          </div>
                          <div className="dispatch-form-group-grid">
                            <label>
                              <span>Customer / Location Code</span>
                              <CustomerLocationInput
                                code={newDispatchForm.deliveryCustomerCode}
                                onCodeChange={(value) =>
                                  setNewDispatchForm((current) => ({ ...current, deliveryCustomerCode: value }))
                                }
                                onSelect={(location) =>
                                  setNewDispatchForm((current) => ({
                                    ...current,
                                    deliveryCustomerCode: location.code,
                                    deliveryName: location.customerName,
                                    deliveryAddress: location.address,
                                    deliveryPhone: formatDispatchPhone(location.phone || ''),
                                    deliveryLatitude: location.latitude ?? null,
                                    deliveryLongitude: location.longitude ?? null
                                  }))
                                }
                              />
                            </label>
                            <label>
                              <span>Delivery Facility *</span>
                              <input
                                value={newDispatchForm.deliveryName}
                                onChange={(event) =>
                                  setNewDispatchForm((current) => ({
                                    ...current,
                                    deliveryName: event.target.value
                                  }))
                                }
                                placeholder="Facility name"
                              />
                            </label>
                            <label>
                              <span>Appointment</span>
                              <input type="datetime-local"
                                value={newDispatchForm.deliveryScheduledAt}
                                onChange={(event) =>
                                  setNewDispatchForm((current) => ({
                                    ...current,
                                    deliveryScheduledAt: event.target.value
                                  }))
                                }
                                placeholder=""
                              />
                            </label>
                            <label>
                              <span>Phone</span>
                              <input
                                value={newDispatchForm.deliveryPhone}
                                onChange={(event) =>
                                  setNewDispatchForm((current) => ({
                                    ...current,
                                    deliveryPhone: formatDispatchPhone(event.target.value)
                                  }))
                                }
                                placeholder="000 000 0000"
                              />
                            </label>
                            <label className="wide">
                              <span>Delivery Address *</span>
                              <AddressAutocompleteInput
                                value={newDispatchForm.deliveryAddress}
                                onChange={(value) =>
                                  setNewDispatchForm((current) => ({
                                    ...current,
                                    deliveryAddress: value
                                  }))
                                }
                                onSelect={(item) =>
                                  setNewDispatchForm((current) => ({
                                    ...current,
                                    deliveryAddress: item.formatted,
                                    deliveryLatitude: item.latitude ?? null,
                                    deliveryLongitude: item.longitude ?? null
                                  }))
                                }
                              />
                            </label>
                            <label>
                              <span>Delivery Ref #</span>
                              <input
                                value={newDispatchForm.deliveryReference}
                                onChange={(event) =>
                                  setNewDispatchForm((current) => ({
                                    ...current,
                                    deliveryReference: event.target.value
                                  }))
                                }
                                placeholder="Reference"
                              />
                            </label>
                          </div>
                        </section>
                        <section className="dispatch-form-group dispatch-form-group-wide dispatch-linked-pairs-group">
                          <div className="dispatch-form-section-title dispatch-form-section-title-actions">
                            <span>ADDITIONAL ROUTE STOPS</span>
                            <div className="row-actions">
                              <button
                                type="button"
                                className="secondary-action"
                                onClick={() =>
                                  setNewStopPairs((current) =>
                                    addDispatchStop(current, 'PICKUP')
                                  )
                                }
                              >
                                + Add Pickup
                              </button>
                              <button
                                type="button"
                                className="secondary-action"
                                onClick={() =>
                                  setNewStopPairs((current) =>
                                    addDispatchStop(current, 'DROP')
                                  )
                                }
                              >
                                + Add Drop
                              </button>
                            </div>
                          </div>

                          <DispatchStopPairsEditor
                            stops={newStopPairs}
                            setStops={setNewStopPairs}
                          />
                        </section>
                        {!selectedNewIsPhone && (
<section className="dispatch-form-group dispatch-form-group-wide dispatch-temperature-group">
                          <div className="dispatch-form-section-title">
                            TEMPERATURE
                          </div>
                          <div className="dispatch-form-group-grid">
                            <label>
                              <span>Set Point °F</span>
                              <input inputMode="decimal"
                                value={newDispatchForm.temperatureSetpointF}
                                onChange={(event) =>
                                  setNewDispatchForm((current) => ({
                                    ...current,
                                    temperatureSetpointF: event.target.value
                                  }))
                                }
                                placeholder="34"
                              />
                            </label>
                            <label>
                              <span>Minimum °F</span>
                              <input inputMode="decimal"
                                value={newDispatchForm.temperatureMinF}
                                onChange={(event) =>
                                  setNewDispatchForm((current) => ({
                                    ...current,
                                    temperatureMinF: event.target.value
                                  }))
                                }
                                placeholder="32"
                              />
                            </label>
                            <label>
                              <span>Maximum °F</span>
                              <input inputMode="decimal"
                                value={newDispatchForm.temperatureMaxF}
                                onChange={(event) =>
                                  setNewDispatchForm((current) => ({
                                    ...current,
                                    temperatureMaxF: event.target.value
                                  }))
                                }
                                placeholder="38"
                              />
                            </label>
                          </div>
                        </section>
)}
                        <section className="dispatch-form-group dispatch-form-group-wide dispatch-notes-group">
                          <div className="dispatch-form-section-title">
                            INTERNAL NOTES
                          </div>
                          <div className="dispatch-form-group-grid dispatch-notes-only">
                            <label>
                              <span>Internal Notes</span>
                              <textarea
                                value={newDispatchForm.notes}
                                onChange={(event) =>
                                  setNewDispatchForm((current) => ({
                                    ...current,
                                    notes: event.target.value
                                  }))
                                }
                                placeholder="Dispatcher-only notes and internal load details..."
                              />
                            </label>
                          </div>
                        </section>
                                            </div>

                      {
                        dispatchError && (
                          <div className="operations-error">
                            {dispatchError}
                          </div>
                        )
                      }

                      <div className="modal-actions">
                        <button
                          className="secondary-action"
                          onClick={() =>
                            setNewDispatchOpen(false)
                          }
                          type="button"
                          disabled={newDispatchSaving}
                        >
                          Cancel
                        </button>

                        <button
                          className="primary-action"
                          onClick={createDispatch}
                          type="button"
                          disabled={newDispatchSaving}
                        >
                          {
                            newDispatchSaving
                              ? 'Creating...'
                              : 'Create Dispatch'
                          }
                        </button>
                      </div>
                    </section>
                  </div>
                )
              }

              {
                editDispatchOpen && (
                  <div
                    className="modal-backdrop"
                    onMouseDown={() => {
                      if (!editDispatchSaving) {
                        setEditDispatchOpen(false)
                      }
                    }}
                  >
                    <section
                      className="details-modal dispatch-modal dispatch-edit-modal"
                      onMouseDown={(event) =>
                        event.stopPropagation()
                      }
                    >
                      <div className="modal-header">
                        <div>
                          <span className="page-kicker">
                            Operations
                          </span>

                          <h2>
                            Edit Dispatch
                          </h2>
                        </div>

                        <button
                          className="modal-close"
                          onClick={() =>
                            setEditDispatchOpen(false)
                          }
                          type="button"
                          disabled={editDispatchSaving}
                        >
                          ×
                        </button>
                      </div>

                      <div className="dispatch-form-grid dispatch-form-grid-real">
                        <section className="dispatch-form-group">
                          <div className="dispatch-form-section-title">
                            LOAD / TRIP
                          </div>
                          <div className="dispatch-form-group-grid">
                            <label>
                              <span>Trip / Load Number *</span>
                              <input
                                value={editDispatchForm.loadNumber}
                                readOnly
                                inputMode="numeric"
                                aria-label="Trip load number"
                                title="Trip / Load Number is generated automatically when the load is created."
                              />
                            </label>
                            <label>
                              <span>Dispatcher</span>
                              <input
                                value={editDispatchForm.dispatcherName}
                                onChange={(event) =>
                                  setEditDispatchForm((current) => ({
                                    ...current,
                                    dispatcherName: event.target.value
                                  }))
                                }
                                placeholder="CRI"
                              />
                            </label>
                            <label>
                              <span>Dispatcher Phone</span>
                              <input
                                value={editDispatchForm.dispatcherPhone}
                                onChange={(event) =>
                                  setEditDispatchForm((current) => ({
                                    ...current,
                                    dispatcherPhone: formatDispatchPhone(event.target.value)
                                  }))
                                }
                                placeholder="(831) 000-0000"
                              />
                            </label>
                            <label>
                              <span>Reference #</span>
                              <input
                                value={editDispatchForm.referenceNumber}
                                onChange={(event) =>
                                  setEditDispatchForm((current) => ({
                                    ...current,
                                    referenceNumber: event.target.value
                                  }))
                                }
                                placeholder="Reference"
                              />
                            </label>
                            <label>
                              <span>P.O. #</span>
                              <input
                                value={editDispatchForm.poNumber}
                                onChange={(event) =>
                                  setEditDispatchForm((current) => ({
                                    ...current,
                                    poNumber: event.target.value
                                  }))
                                }
                                placeholder="126543"
                              />
                            </label>
                            <label>
                              <span>B/L #</span>
                              <input
                                value={editDispatchForm.bolNumber}
                                onChange={(event) =>
                                  setEditDispatchForm((current) => ({
                                    ...current,
                                    bolNumber: event.target.value
                                  }))
                                }
                                placeholder="126543"
                              />
                            </label>
                          </div>
                        </section>
                        <section className="dispatch-form-group">
                          <div className="dispatch-form-section-title">
                            EQUIPMENT / CARRIER
                          </div>
                          <div className="dispatch-form-group-grid">
                            <label>
                              <span>Tracked Asset</span>
                              <select
                                value={editDispatchForm.assetId}
                                onChange={(event) =>
                                  applyTrackedAssetSelection(
                                    event.target.value,
                                    'edit'
                                  )
                                }
                              >
                                <option value="">Unassigned asset</option>
                                {editableAssets.map((asset) => (
                                  <option
                                    key={asset.id}
                                    value={asset.id}
                                  >
                                    {asset.name?.trim() || asset.deviceId}
                                  </option>
                                ))}
                              </select>

                              {
                                selectedEditTruckDriver
                                  ? (
                                    <div className="dispatch-driver-compact">
                                      <strong className="dispatch-driver-compact-name">
                                        {
                                          selectedEditTruckDriver.profile?.firstName ||
                                          selectedEditTruckDriver.profile?.lastName
                                            ? `${selectedEditTruckDriver.profile?.firstName || ''} ${selectedEditTruckDriver.profile?.lastName || ''}`.trim()
                                            : selectedEditTruckDriver.name || selectedEditTruckDriver.email
                                        }
                                      </strong>
                                      <span>
                                        Phone: {selectedEditTruckDriver.profile?.phone || '—'}
                                      </span>
                                      <span>
                                        License: {
                                          selectedEditTruckDriver.profile?.licenseNumber || '—'
                                        }{
                                          selectedEditTruckDriver.profile?.licenseState
                                            ? ` · ${selectedEditTruckDriver.profile.licenseState}`
                                            : ''
                                        }
                                      </span>
                                      <span>
                                        Truck: {selectedEditTruckDriver.profile?.physicalTruckNumber || '—'}
                                      </span>
                                      <span>
                                        Trailer: {selectedEditTruckDriver.profile?.currentTrailerNumber || '—'}
                                        {selectedEditTruckDriver.profile?.currentTrailerLicense
                                          ? ` · ${selectedEditTruckDriver.profile.currentTrailerLicense}`
                                          : ''}
                                      </span>
                                    </div>
                                  )
                                  : editDispatchForm.assetId &&
                                    assetTypeCode(
                                      assets.find(
                                        (asset) =>
                                          String(asset.id) ===
                                          editDispatchForm.assetId
                                      )
                                    ) === 'TRK'
                                    ? (
                                      <small
                                        style={{
                                          display: 'block',
                                          marginTop: 7,
                                          color: '#f59e0b'
                                        }}
                                      >
                                        No driver has this TRK selected in MavApp profile.
                                      </small>
                                    )
                                    : null
                              }
                            </label>
                            {selectedEditDispatchAsset && !selectedEditIsPhone && (
                              <label className="dispatch-manual-driver-field">
                                <span>Driver Name *</span>
                                <input
                                  value={editDispatchForm.manualDriverName}
                                  onChange={(event) =>
                                    setEditDispatchForm((current) => ({
                                      ...current,
                                      manualDriverName: event.target.value
                                    }))
                                  }
                                  placeholder="Driver name"
                                  autoComplete="off"
                                />
                              </label>
                            )}
                            <label>
                              <span>Truck #</span>
                              <input
                                value={editDispatchForm.truckNumber}
                                onChange={(event) =>
                                  setEditDispatchForm((current) => ({
                                    ...current,
                                    truckNumber: event.target.value
                                  }))
                                }
                                placeholder="TRK-014"
                              />
                            </label>
                            <label>
                              <span>Trailer #</span>
                              <input
                                value={editDispatchForm.trailerNumber}
                                onChange={(event) =>
                                  setEditDispatchForm((current) => ({
                                    ...current,
                                    trailerNumber: event.target.value
                                  }))
                                }
                                placeholder="TRL-205"
                              />
                            </label>
                            <label>
                              <span>Trailer License</span>
                              <input
                                value={editDispatchForm.trailerLicense}
                                onChange={(event) =>
                                  setEditDispatchForm((current) => ({
                                    ...current,
                                    trailerLicense: event.target.value
                                  }))
                                }
                                placeholder="Trailer plate"
                              />
                            </label>
                            <label>
                              <span>Carrier</span>
                              <input
                                value={editDispatchForm.carrierName}
                                onChange={(event) =>
                                  setEditDispatchForm((current) => ({
                                    ...current,
                                    carrierName: event.target.value
                                  }))
                                }
                                placeholder="Darlin's Trucking LLC"
                              />
                            </label>
                            <label>
                              <span>Lessor</span>
                              <input
                                value={editDispatchForm.lessorName}
                                onChange={(event) =>
                                  setEditDispatchForm((current) => ({
                                    ...current,
                                    lessorName: event.target.value
                                  }))
                                }
                                placeholder="Carrier / lessor"
                              />
                            </label>
                            <label className="wide">
                              <span>Owner / Authorized Signer Email *</span>
                              <input
                                type="email"
                                value={editDispatchForm.authorizedSignerEmail}
                                onChange={(event) =>
                                  setEditDispatchForm((current) => ({
                                    ...current,
                                    authorizedSignerEmail:
                                      event.target.value
                                  }))
                                }
                                placeholder="owner@company.com"
                                autoCapitalize="none"
                                autoComplete="email"
                              />
                            </label>
                          </div>
                        </section>
                        <section className="dispatch-form-group dispatch-pair-primary pickup">
                          <div className="dispatch-form-section-title">
                            PICKUP 1
                          </div>
                          <div className="dispatch-form-group-grid">
                            <label>
                              <span>Customer / Location Code</span>
                              <CustomerLocationInput
                                code={editDispatchForm.pickupCustomerCode}
                                onCodeChange={(value) =>
                                  setEditDispatchForm((current) => ({ ...current, pickupCustomerCode: value }))
                                }
                                onSelect={(location) =>
                                  setEditDispatchForm((current) => ({
                                    ...current,
                                    pickupCustomerCode: location.code,
                                    pickupName: location.customerName,
                                    pickupAddress: location.address,
                                    pickupPhone: formatDispatchPhone(location.phone || ''),
                                    pickupLatitude: location.latitude ?? null,
                                    pickupLongitude: location.longitude ?? null
                                  }))
                                }
                              />
                            </label>
                            <label>
                              <span>Pickup Facility *</span>
                              <input
                                value={editDispatchForm.pickupName}
                                onChange={(event) =>
                                  setEditDispatchForm((current) => ({
                                    ...current,
                                    pickupName: event.target.value
                                  }))
                                }
                                placeholder="Facility name"
                              />
                            </label>
                            <label>
                              <span>Appointment</span>
                              <input type="datetime-local"
                                value={editDispatchForm.pickupScheduledAt}
                                onChange={(event) =>
                                  setEditDispatchForm((current) => ({
                                    ...current,
                                    pickupScheduledAt: event.target.value
                                  }))
                                }
                                placeholder=""
                              />
                            </label>
                            <label>
                              <span>Phone</span>
                              <input
                                value={editDispatchForm.pickupPhone}
                                onChange={(event) =>
                                  setEditDispatchForm((current) => ({
                                    ...current,
                                    pickupPhone: formatDispatchPhone(event.target.value)
                                  }))
                                }
                                placeholder="000 000 0000"
                              />
                            </label>
                            <label className="wide">
                              <span>Pickup Address *</span>
                              <AddressAutocompleteInput
                                value={editDispatchForm.pickupAddress}
                                onChange={(value) =>
                                  setEditDispatchForm((current) => ({
                                    ...current,
                                    pickupAddress: value
                                  }))
                                }
                                onSelect={(item) =>
                                  setEditDispatchForm((current) => ({
                                    ...current,
                                    pickupAddress: item.formatted,
                                    pickupLatitude: item.latitude ?? null,
                                    pickupLongitude: item.longitude ?? null
                                  }))
                                }
                              />
                            </label>
                            <label>
                              <span>Pickup Ref #</span>
                              <input
                                value={editDispatchForm.pickupReference}
                                onChange={(event) =>
                                  setEditDispatchForm((current) => ({
                                    ...current,
                                    pickupReference: event.target.value
                                  }))
                                }
                                placeholder="126543"
                              />
                            </label>
                          </div>
                        </section>

                        <section className="dispatch-form-group dispatch-pair-primary drop">
                          <div className="dispatch-form-section-title">
                            DROP 1
                          </div>
                          <div className="dispatch-form-group-grid">
                            <label>
                              <span>Customer / Location Code</span>
                              <CustomerLocationInput
                                code={editDispatchForm.deliveryCustomerCode}
                                onCodeChange={(value) =>
                                  setEditDispatchForm((current) => ({ ...current, deliveryCustomerCode: value }))
                                }
                                onSelect={(location) =>
                                  setEditDispatchForm((current) => ({
                                    ...current,
                                    deliveryCustomerCode: location.code,
                                    deliveryName: location.customerName,
                                    deliveryAddress: location.address,
                                    deliveryPhone: formatDispatchPhone(location.phone || ''),
                                    deliveryLatitude: location.latitude ?? null,
                                    deliveryLongitude: location.longitude ?? null
                                  }))
                                }
                              />
                            </label>
                            <label>
                              <span>Delivery Facility *</span>
                              <input
                                value={editDispatchForm.deliveryName}
                                onChange={(event) =>
                                  setEditDispatchForm((current) => ({
                                    ...current,
                                    deliveryName: event.target.value
                                  }))
                                }
                                placeholder="Facility name"
                              />
                            </label>
                            <label>
                              <span>Appointment</span>
                              <input type="datetime-local"
                                value={editDispatchForm.deliveryScheduledAt}
                                onChange={(event) =>
                                  setEditDispatchForm((current) => ({
                                    ...current,
                                    deliveryScheduledAt: event.target.value
                                  }))
                                }
                                placeholder=""
                              />
                            </label>
                            <label>
                              <span>Phone</span>
                              <input
                                value={editDispatchForm.deliveryPhone}
                                onChange={(event) =>
                                  setEditDispatchForm((current) => ({
                                    ...current,
                                    deliveryPhone: formatDispatchPhone(event.target.value)
                                  }))
                                }
                                placeholder="000 000 0000"
                              />
                            </label>
                            <label className="wide">
                              <span>Delivery Address *</span>
                              <AddressAutocompleteInput
                                value={editDispatchForm.deliveryAddress}
                                onChange={(value) =>
                                  setEditDispatchForm((current) => ({
                                    ...current,
                                    deliveryAddress: value
                                  }))
                                }
                                onSelect={(item) =>
                                  setEditDispatchForm((current) => ({
                                    ...current,
                                    deliveryAddress: item.formatted,
                                    deliveryLatitude: item.latitude ?? null,
                                    deliveryLongitude: item.longitude ?? null
                                  }))
                                }
                              />
                            </label>
                            <label>
                              <span>Delivery Ref #</span>
                              <input
                                value={editDispatchForm.deliveryReference}
                                onChange={(event) =>
                                  setEditDispatchForm((current) => ({
                                    ...current,
                                    deliveryReference: event.target.value
                                  }))
                                }
                                placeholder="Reference"
                              />
                            </label>
                          </div>
                        </section>
                        <section className="dispatch-form-group dispatch-form-group-wide dispatch-linked-pairs-group">
                          <div className="dispatch-form-section-title dispatch-form-section-title-actions">
                            <span>ADDITIONAL ROUTE STOPS</span>
                            <div className="row-actions">
                              <button
                                type="button"
                                className="secondary-action"
                                onClick={() =>
                                  setEditStopPairs((current) =>
                                    addDispatchStop(current, 'PICKUP')
                                  )
                                }
                              >
                                + Add Pickup
                              </button>
                              <button
                                type="button"
                                className="secondary-action"
                                onClick={() =>
                                  setEditStopPairs((current) =>
                                    addDispatchStop(current, 'DROP')
                                  )
                                }
                              >
                                + Add Drop
                              </button>
                            </div>
                          </div>

                          <DispatchStopPairsEditor
                            stops={editStopPairs}
                            setStops={setEditStopPairs}
                          />
                        </section>
                        {!selectedEditIsPhone && (
<section className="dispatch-form-group dispatch-form-group-wide dispatch-temperature-group">
                          <div className="dispatch-form-section-title">
                            TEMPERATURE
                          </div>
                          <div className="dispatch-form-group-grid">
                            <label>
                              <span>Set Point °F</span>
                              <input inputMode="decimal"
                                value={editDispatchForm.temperatureSetpointF}
                                onChange={(event) =>
                                  setEditDispatchForm((current) => ({
                                    ...current,
                                    temperatureSetpointF: event.target.value
                                  }))
                                }
                                placeholder="34"
                              />
                            </label>
                            <label>
                              <span>Minimum °F</span>
                              <input inputMode="decimal"
                                value={editDispatchForm.temperatureMinF}
                                onChange={(event) =>
                                  setEditDispatchForm((current) => ({
                                    ...current,
                                    temperatureMinF: event.target.value
                                  }))
                                }
                                placeholder="32"
                              />
                            </label>
                            <label>
                              <span>Maximum °F</span>
                              <input inputMode="decimal"
                                value={editDispatchForm.temperatureMaxF}
                                onChange={(event) =>
                                  setEditDispatchForm((current) => ({
                                    ...current,
                                    temperatureMaxF: event.target.value
                                  }))
                                }
                                placeholder="38"
                              />
                            </label>
                          </div>
                        </section>
)}
                        <section className="dispatch-form-group dispatch-form-group-wide dispatch-notes-group">
                          <div className="dispatch-form-section-title">
                            INTERNAL NOTES
                          </div>
                          <div className="dispatch-form-group-grid dispatch-notes-only">
                            <label>
                              <span>Internal Notes</span>
                              <textarea
                                value={editDispatchForm.notes}
                                onChange={(event) =>
                                  setEditDispatchForm((current) => ({
                                    ...current,
                                    notes: event.target.value
                                  }))
                                }
                                placeholder="Dispatcher-only notes and internal load details..."
                              />
                            </label>
                          </div>
                        </section>
                                            </div>

                      {
                        dispatchError && (
                          <div className="operations-error">
                            {dispatchError}
                          </div>
                        )
                      }

                      <div className="modal-actions">
                        <button
                          className="secondary-action"
                          onClick={() =>
                            setEditDispatchOpen(false)
                          }
                          type="button"
                          disabled={editDispatchSaving}
                        >
                          Cancel
                        </button>

                        <button
                          className="primary-action"
                          onClick={saveEditedDispatch}
                          type="button"
                          disabled={editDispatchSaving}
                        >
                          {
                            editDispatchSaving
                              ? 'Saving...'
                              : 'Save Changes'
                          }
                        </button>
                      </div>
                    </section>
                  </div>
                )
              }

            </section>
          )
        }

        {/* ================================= */}
        {/* MONITORS PAGE */}
        {/* ================================= */}

        {
          activeView ===
            'monitors' && (
            <section className="workspace-page">

              <div className="page-header">
                <div>
                  <span className="page-kicker">
                    Monitors
                  </span>

                  <h1>
                    Device Health
                  </h1>

                  <p>
                    Current health snapshot for the connected trailer.
                  </p>
                </div>
              </div>

              <div className="dashboard-grid monitor-grid">

                <article className="page-card monitor-card">
                  <span>
                    API
                  </span>

                  <strong>
                    {apiStatus}
                  </strong>
                </article>

                <article className="page-card monitor-card">
                  <span>
                    Device
                  </span>

                  <strong>
                    {statusLabel}
                  </strong>
                </article>

                {
                  isSelectedPhoneTracker && (
                    <>
                      <article className="page-card monitor-card">
                        <span>
                          Tracking Session
                        </span>
                        <strong>
                          {getTrackingSessionLabel(telemetry)}
                        </strong>
                      </article>

                      <article className="page-card monitor-card">
                        <span>
                          Last Confirmed Contact
                        </span>
                        <strong>
                          {
                            selectedPhoneLastContactAt
                              ? formatAge(selectedPhoneLastContactAt)
                              : 'No contact'
                          }
                        </strong>
                      </article>
                    </>
                  )
                }

                <article className="page-card monitor-card">
                  <span>
                    Movement
                  </span>

                  <strong className={`monitor-movement ${movementStatus}`}>
                    {movementLabel}
                  </strong>
                </article>

                <article className="page-card monitor-card">
                  <span>
                    Speed
                  </span>

                  <strong>
                    {speedMph.toFixed(1)} mph
                  </strong>
                </article>

                <article className="page-card monitor-card">
                  <span>
                    {temperatureLabel}
                  </span>

                  <strong>
                    {temperatureF}°F
                  </strong>
                  <small>Measured {formatDateTime(telemetry?.temperatureRecordedAt)}</small>
                </article>

                <article className="page-card monitor-card">
                  <span>
                    GPS
                  </span>

                  <strong>
                    {
                      gpsStatusText
                    }
                  </strong>
                </article>

                <article className="page-card monitor-card">
                  <span>
                    Battery
                  </span>

                  <strong>
                    {
                      batteryPercent != null
                        ? `${batteryPercent}%`
                        : '—'
                    }
                  </strong>

                  <span
                    className={
                      `battery-state ${batteryLevel}`
                    }
                  >
                    {batteryLabel}
                  </span>
                </article>

                <article className="page-card monitor-card">
                  <span>
                    Battery Voltage
                  </span>

                  <strong>
                    {
                      batteryVoltage != null
                        ? `${batteryVoltage.toFixed(2)} V`
                        : '—'
                    }
                  </strong>
                </article>

                <article className="page-card monitor-card">
                  <span>
                    M2 Power Source
                  </span>

                  <strong>
                    {
                      powerSource === 'UNKNOWN'
                        ? 'Unavailable'
                        : powerSource === 'REEFER'
                          ? 'EXTERNAL'
                          : powerSource
                    }
                  </strong>
                </article>

                <article className="page-card monitor-card">
                  <span>
                    External Power
                  </span>

                  <strong>
                    {reeferPowerLabel}
                  </strong>
                </article>

              </div>

              <div className="page-card monitor-detail">
                <h2>
                  Latest Telemetry
                </h2>

                <dl className="report-list">
                  <div>
                    <dt>
                      Device ID
                    </dt>

                    <dd>
                      {
                        telemetry?.deviceId ||
                        'Unknown'
                      }
                    </dd>
                  </div>

                  <div>
                    <dt>
                      {
                        isSelectedPhoneTracker
                          ? 'Last confirmed contact'
                          : 'Last telemetry'
                      }
                    </dt>

                    <dd>
                      {
                        formatDateTime(
                          isSelectedPhoneTracker
                            ? selectedPhoneLastContactAt
                            : telemetry?.receivedAt
                        )
                      }
                    </dd>
                  </div>

                  {
                    isSelectedPhoneTracker && (
                      <>
                        <div>
                          <dt>
                            Tracking session
                          </dt>
                          <dd>
                            {getTrackingSessionLabel(telemetry)}
                          </dd>
                        </div>

                        <div>
                          <dt>
                            Connection
                          </dt>
                          <dd>
                            {getPhoneConnectionLabel(telemetry)}
                          </dd>
                        </div>

                        <div>
                          <dt>
                            Last phone GPS
                          </dt>
                          <dd>
                            {formatDateTime(selectedPhoneLastGpsAt)}
                          </dd>
                        </div>
                      </>
                    )
                  }

                  <div>
                    <dt>
                      Last location
                    </dt>

                    <dd>
                      {
                        formatDateTime(
                          telemetry?.locationReceivedAt
                        )
                      }
                    </dd>
                  </div>

                  <div>
                    <dt>
                      Battery
                    </dt>

                    <dd>
                      {
                        batteryPercent != null
                          ? `${batteryPercent}% • ${batteryLabel}`
                          : 'Unavailable'
                      }
                    </dd>
                  </div>

                  <div>
                    <dt>
                      Battery voltage
                    </dt>

                    <dd>
                      {
                        batteryVoltage != null
                          ? `${batteryVoltage.toFixed(2)} V`
                          : 'Unavailable'
                      }
                    </dd>
                  </div>

                  <div>
                    <dt>
                      M2 power source
                    </dt>

                    <dd>
                      {
                        powerSource === 'UNKNOWN'
                          ? 'Unavailable'
                          : powerSource === 'REEFER'
                            ? 'EXTERNAL'
                            : powerSource
                      }
                    </dd>
                  </div>

                  <div>
                    <dt>
                      External power
                    </dt>

                    <dd>
                      {reeferPowerLabel}
                    </dd>
                  </div>
                </dl>
              </div>

            </section>
          )
        }

        {/* ================================= */}
        {/* REPORTS PAGE */}
        {/* ================================= */}

        {
          activeView ===
            'reports' && (
            <section className="workspace-page reports-page">

              <div className="page-header reports-page-header">
                <div>
                  <span className="page-kicker">
                    Reports
                  </span>

                  <h1>
                    Fleet Telemetry Reports
                  </h1>

                  <p>
                    Generate structured location and temperature reports from stored MAVTRACK telemetry.
                  </p>
                </div>

                <div className="report-export-actions">
                  <button
                    className="secondary-action"
                    onClick={exportReportCsv}
                    type="button"
                    disabled={
                      reportPoints.length === 0
                    }
                  >
                    Export CSV
                  </button>

                  <button
                    className="primary-action"
                    onClick={exportReportPdf}
                    type="button"
                    disabled={
                      reportPoints.length === 0
                    }
                  >
                    Export PDF
                  </button>
                </div>
              </div>

              <div className="report-builder page-card">

                <div className="report-builder-controls">
                  <label>
                    <span>
                      Asset
                    </span>

                    <div className="report-selected-asset">
                      <strong>
                        {
                          selectedAsset
                            ? (
                              selectedAsset.name ||
                              selectedAsset.deviceId
                            )
                            : 'No asset selected'
                        }
                      </strong>

                      <small>
                        {
                          selectedDeviceId ||
                          'Use Search Trailer ID above'
                        }
                      </small>
                    </div>
                  </label>

                  <label>
                    <span>
                      Date range
                    </span>

                    <select
                      value={
                        reportRange
                      }
                      onChange={(event) => {
                        const nextRange =
                          event.target.value as HistoryRange

                        setReportRange(nextRange)
                        setReportError('')
                        setReportPoints([])

                        if (
                          nextRange === 'custom' &&
                          !reportCustomDate
                        ) {
                          const now = new Date()
                          setReportCustomDate(
                            [
                              now.getFullYear(),
                              String(
                                now.getMonth() + 1
                              ).padStart(2, '0'),
                              String(
                                now.getDate()
                              ).padStart(2, '0')
                            ].join('-')
                          )
                        }
                      }}
                    >
                      <option value="today">
                        Today
                      </option>
                      <option value="yesterday">
                        Yesterday
                      </option>
                      <option value="7days">
                        Last 7 days
                      </option>
                      <option value="30days">
                        Last 30 days
                      </option>
                      <option value="custom">
                        Custom date
                      </option>
                    </select>
                  </label>

                  {
                    reportRange ===
                      'custom' && (
                      <label>
                        <span>
                          Date
                        </span>

                        <input
                          type="date"
                          value={
                            reportCustomDate
                          }
                          onChange={
                            (event) =>
                              setReportCustomDate(
                                event.target.value
                              )
                          }
                        />
                      </label>
                    )
                  }

                  <button
                    className="primary-action"
                    onClick={() =>
                      void generateReport()
                    }
                    type="button"
                    disabled={
                      reportLoading ||
                      !selectedDeviceId
                    }
                  >
                    {
                      reportLoading
                        ? 'Generating...'
                        : 'Generate Report'
                    }
                  </button>
                </div>

                {
                  reportError && (
                    <div className="report-error">
                      {reportError}
                    </div>
                  )
                }

              </div>

              {
                reportPoints.length > 0 && (
                  <section className="report-export-sheet">

                    <div className="report-document-header">
                      <div>
                        <span>
                          MAVTRACK
                        </span>

                        <h2>
                          Location & Temperature Report
                        </h2>
                      </div>

                      <div className="report-document-meta">
                        <strong>
                          {
                            selectedAsset
                              ? (
                                selectedAsset.name ||
                                selectedAsset.deviceId
                              )
                              : selectedDeviceId
                          }
                        </strong>

                        <small>
                          Device ID: {
                            selectedDeviceId
                          }
                        </small>

                        <small>
                          Generated: {
                            formatDateTime(
                              reportGeneratedAt
                            )
                          }
                        </small>
                      </div>
                    </div>

                    <div className="report-period">
                      <div>
                        <span>
                          Report Period
                        </span>

                        <strong>
                          {
                            formatDateTime(
                              reportPeriod.from
                            )
                          }
                          {' → '}
                          {
                            formatDateTime(
                              reportPeriod.to
                            )
                          }
                        </strong>
                      </div>

                      <div>
                        <span>
                          Current Status
                        </span>

                        <strong>
                          {statusLabel}
                        </strong>
                      </div>

                      <div>
                        <span>
                          Dispatch
                        </span>

                        <strong>
                          {
                            selectedActiveDispatch
                              ? `${selectedActiveDispatch.loadNumber} · ${dispatchStatusLabel(
                                  selectedActiveDispatch.status
                                )}`
                              : 'No active dispatch'
                          }
                        </strong>
                      </div>
                    </div>

                    <div className="report-summary-grid">
                      <div>
                        <span>
                          Telemetry Readings
                        </span>
                        <strong>
                          {
                            reportPoints.length
                          }
                        </strong>
                      </div>

                      <div>
                        <span>
                          GPS Locations
                        </span>
                        <strong>
                          {
                            reportGpsPoints.length
                          }
                        </strong>
                      </div>

                      <div>
                        <span>
                          Distance
                        </span>
                        <strong>
                          {
                            `${reportDistanceMiles.toFixed(1)} mi`
                          }
                        </strong>
                      </div>

                      <div>
                        <span>
                          Average Temp
                        </span>
                        <strong>
                          {
                            reportAverageTempF != null
                              ? `${reportAverageTempF.toFixed(1)}°F`
                              : '--'
                          }
                        </strong>
                      </div>

                      <div>
                        <span>
                          Minimum Temp
                        </span>
                        <strong>
                          {
                            reportMinTempF != null
                              ? `${reportMinTempF.toFixed(1)}°F`
                              : '--'
                          }
                        </strong>
                      </div>

                      <div>
                        <span>
                          Maximum Temp
                        </span>
                        <strong>
                          {
                            reportMaxTempF != null
                              ? `${reportMaxTempF.toFixed(1)}°F`
                              : '--'
                          }
                        </strong>
                      </div>

                      <div
                        className={
                          reportOutOfRangeCount > 0
                            ? 'report-summary-alert'
                            : ''
                        }
                      >
                        <span>
                          Temp Exceptions
                        </span>
                        <strong>
                          {
                            reportOutOfRangeCount
                          }
                        </strong>
                      </div>

                      <div>
                        <span>
                          Temp Limits
                        </span>
                        <strong>
                          {
                            reportEffectiveMinC != null ||
                            reportEffectiveMaxC != null
                              ? `${
                                  reportEffectiveMinC != null
                                    ? `${celsiusToFahrenheit(
                                        Number(
                                          reportEffectiveMinC
                                        )
                                      ).toFixed(1)}°F`
                                    : '--'
                                } – ${
                                  reportEffectiveMaxC != null
                                    ? `${celsiusToFahrenheit(
                                        Number(
                                          reportEffectiveMaxC
                                        )
                                      ).toFixed(1)}°F`
                                    : '--'
                                }`
                              : 'Not configured'
                          }
                        </strong>
                      </div>
                    </div>

                    <div className="report-section-title">
                      <div>
                        <span className="page-kicker">
                          Detail
                        </span>
                        <h3>
                          Telemetry Timeline
                        </h3>
                      </div>

                      <small>
                        Temperature, location, movement and speed
                      </small>
                    </div>

                    <div className="report-table-wrap">
                      <table className="report-data-table">
                        <thead>
                          <tr>
                            <th>
                              Date / Time
                            </th>
                            <th>
                              Temp
                            </th>
                            <th>
                              Location
                            </th>
                            <th>
                              Movement
                            </th>
                            <th>
                              Speed
                            </th>
                            <th>
                              Altitude
                            </th>
                          </tr>
                        </thead>

                        <tbody>
                          {
                            reportPoints.map(
                              (
                                point,
                                index
                              ) => {
                                const pointTempF =
                                  celsiusToFahrenheit(
                                    Number(
                                      point.temperature
                                    )
                                  )

                                const pointOutOfRange =
                                  (
                                    reportEffectiveMinC != null &&
                                    Number(
                                      point.temperature
                                    ) <
                                      Number(
                                        reportEffectiveMinC
                                      )
                                  ) ||
                                  (
                                    reportEffectiveMaxC != null &&
                                    Number(
                                      point.temperature
                                    ) >
                                      Number(
                                        reportEffectiveMaxC
                                      )
                                  )

                                const pointSpeedMph =
                                  point.speedKph != null
                                    ? Math.max(
                                        0,
                                        Number(
                                          point.speedKph
                                        )
                                      ) *
                                      0.621371
                                    : 0

                                const pointMovement =
                                  String(
                                    point.movementStatus ||
                                    ''
                                  ).toUpperCase()

                                return (
                                  <tr
                                    key={
                                      `${point.id}-${index}`
                                    }
                                  >
                                    <td>
                                      {
                                        formatDateTime(
                                          point.timestamp
                                        )
                                      }
                                    </td>

                                    <td
                                      className={
                                        pointOutOfRange
                                          ? 'report-temp-alert'
                                          : ''
                                      }
                                    >
                                      {
                                        Number.isFinite(pointTempF) ? `${pointTempF.toFixed(1)}°F` : 'Unavailable'
                                      }
                                    </td>

                                    <td>
                                      {
                                        point.latitude != null &&
                                        point.longitude != null
                                          ? `${Number(
                                              point.latitude
                                            ).toFixed(5)}, ${Number(
                                              point.longitude
                                            ).toFixed(5)}`
                                          : 'No GPS'
                                      }
                                    </td>

                                    <td>
                                      {
                                        pointMovement ===
                                          'MOVING'
                                          ? 'Moving'
                                          : pointMovement ===
                                              'PARKED'
                                            ? 'Parked'
                                            : pointMovement ||
                                              'Unknown'
                                      }
                                    </td>

                                    <td>
                                      {
                                        `${pointSpeedMph.toFixed(
                                          1
                                        )} mph`
                                      }
                                    </td>

                                    <td>
                                      {
                                        point.altitude != null
                                          ? `${Number(
                                              point.altitude
                                            ).toFixed(1)} m`
                                          : '--'
                                      }
                                    </td>
                                  </tr>
                                )
                              }
                            )
                          }
                        </tbody>
                      </table>
                    </div>

                    <div className="report-footer-note">
                      <span>
                        MAVTRACK Fleet Telemetry
                      </span>

                      <span>
                        Location points are based on current or recorded GNSS telemetry received by MAVTRACK.
                      </span>
                    </div>

                  </section>
                )
              }

            </section>
          )
        }

        {
          activeView === 'admin' &&
          isMav2Admin && (
            <section className="workspace-page mav2-admin-page mav2-admin-dark">
              <div className="mav2-admin-shell">
                <aside className="mav2-admin-subnav">
                  <div className="mav2-admin-subnav-title">
                    <span className="mav2-admin-subnav-icon">⚙</span>
                    <strong>Admin</strong>
                  </div>

                  <button
                    type="button"
                    className={
                      mav2AdminSection === 'overview'
                        ? 'active'
                        : ''
                    }
                    onClick={() =>
                      setMav2AdminSection('overview')
                    }
                  >
                    <span>⌁</span>
                    Fleet Control
                  </button>

                  <button
                    type="button"
                    className={
                      mav2AdminSection === 'reporting'
                        ? 'active'
                        : ''
                    }
                    onClick={() =>
                      setMav2AdminSection('reporting')
                    }
                  >
                    <span>▤</span>
                    Reporting
                  </button>

                  <button
                    type="button"
                    className={
                      mav2AdminSection === 'firmware'
                        ? 'active'
                        : ''
                    }
                    onClick={() =>
                      setMav2AdminSection('firmware')
                    }
                  >
                    <span>⇧</span>
                    Firmware / OTA
                  </button>

                  <button
                    type="button"
                    className={
                      mav2AdminSection === 'commands'
                        ? 'active'
                        : ''
                    }
                    onClick={() =>
                      setMav2AdminSection('commands')
                    }
                  >
                    <span>›_</span>
                    Device Commands
                  </button>

                </aside>

                <div className="mav2-admin-main">
                  <div className="mav2-admin-hero">
                    <div className="mav2-admin-hero-title">
                      <div className="mav2-admin-device-icon">
                        M2
                      </div>

                      <div>
                        <h1>
                          MAV2 Fleet Control
                        </h1>
                        <p>
                          Manage, configure, and operate your MAVTRACK M2 device fleet.
                        </p>
                      </div>
                    </div>

                    <div className="mav2-admin-hero-actions">
                      <button
                        className="mav2-dark-button secondary mav2-refresh-stable"
                        type="button"
                        onClick={() =>
                          void loadMav2AdminControl()
                        }
                        disabled={mav2AdminLoading}
                        aria-busy={mav2AdminLoading}
                      >
                        <span className={mav2AdminLoading ? 'mav2-refresh-icon spinning' : 'mav2-refresh-icon'}>
                          ↻
                        </span>
                        <span>Refresh</span>
                      </button>
                    </div>
                  </div>

                  {
                    mav2AdminError && (
                      <div className="mav2-admin-error">
                        {mav2AdminError}
                      </div>
                    )
                  }

                  {
                    mav2AdminSection === 'overview' && (
                      <div className="mav2-control-layout">
                        <section className="mav2-dark-panel mav2-device-panel">
                          <div className="mav2-dark-panel-head">
                            <div>
                              <h2>M2 Devices</h2>
                              <p>
                                Monitor status, firmware, battery, temperature, and take device actions.
                              </p>
                            </div>

                            <span className="mav2-device-count">
                              {mav2AdminAssets.length} Devices
                            </span>
                          </div>

                          <div className="mav2-device-toolbar">
                            <label className="mav2-admin-search">
                              <span>⌕</span>
                              <input
                                type="search"
                                placeholder="Search by Device ID, Asset, Group, or Firmware..."
                                value={mav2AdminSearch}
                                onChange={(event) =>
                                  setMav2AdminSearch(
                                    event.target.value
                                  )
                                }
                              />
                            </label>

                            <select
                              value={mav2AdminStatusFilter}
                              onChange={(event) =>
                                setMav2AdminStatusFilter(
                                  event.target.value as
                                    'ALL' |
                                    'ONLINE' |
                                    'OFFLINE'
                                )
                              }
                            >
                              <option value="ALL">
                                Status: All
                              </option>
                              <option value="ONLINE">
                                Status: Online
                              </option>
                              <option value="OFFLINE">
                                Status: Offline
                              </option>
                            </select>

                            <select
                              value={mav2AdminFirmwareFilter}
                              onChange={(event) =>
                                setMav2AdminFirmwareFilter(
                                  event.target.value as
                                    'ALL' |
                                    'OTA' |
                                    'BOOTSTRAP'
                                )
                              }
                            >
                              <option value="ALL">
                                Firmware: All
                              </option>
                              <option value="OTA">
                                OTA Ready
                              </option>
                              <option value="BOOTSTRAP">
                                Bootstrap Required
                              </option>
                            </select>
                          </div>

                          <div className="mav2-fleet-table">
                            <div className="mav2-fleet-table-head">
                              <span>
                                <input
                                  type="checkbox"
                                  aria-label="Select all OTA-ready M2 devices"
                                  checked={
                                    mav2AdminFilteredAssets.length > 0 &&
                                    mav2AdminFilteredAssets
                                      .filter(
                                        (asset: any) =>
                                          Boolean(
                                            asset.mav2FirmwareVersion
                                          )
                                      )
                                      .every(
                                        (asset: any) =>
                                          mav2SelectedAssetIds.includes(
                                            asset.id
                                          )
                                      )
                                  }
                                  onChange={(event) => {
                                    const visibleReady =
                                      mav2AdminFilteredAssets
                                        .filter(
                                          (asset: any) =>
                                            Boolean(
                                              asset.mav2FirmwareVersion
                                            )
                                        )
                                        .map(
                                          (asset: any) =>
                                            asset.id
                                        )

                                    if (
                                      event.target.checked
                                    ) {
                                      setMav2SelectedAssetIds(
                                        Array.from(
                                          new Set([
                                            ...mav2SelectedAssetIds,
                                            ...visibleReady
                                          ])
                                        )
                                      )
                                    } else {
                                      setMav2SelectedAssetIds(
                                        mav2SelectedAssetIds.filter(
                                          (id) =>
                                            !visibleReady.includes(id)
                                        )
                                      )
                                    }
                                  }}
                                />
                              </span>
                              <span>Device ID</span>
                              <span>Status</span>
                              <span>Selected Asset</span>
                              <span>Firmware</span>
                              <span>Battery</span>
                              <span>Temp</span>
                              <span>Last Check-in</span>
                            </div>

                            <div className="mav2-fleet-table-body">
                              {
                                mav2AdminFilteredAssets.length > 0
                                  ? mav2AdminFilteredAssets.map(
                                      (asset: any) => {
                                        const online =
                                          mav2AdminIsOnline(
                                            asset
                                          )

                                        const telemetry =
                                          asset.latestTelemetry

                                        const tempF =
                                          telemetry?.temperature != null
                                            ? (
                                                Number(
                                                  telemetry.temperature
                                                ) *
                                                  9 /
                                                  5 +
                                                32
                                              )
                                            : null

                                        return (
                                          <div
                                            className={
                                              `mav2-fleet-row ${
                                                mav2SelectedAssetIds.includes(
                                                  asset.id
                                                )
                                                  ? 'selected'
                                                  : ''
                                              }`
                                            }
                                            key={asset.id}
                                          >
                                            <span>
                                              <input
                                                type="checkbox"
                                                checked={
                                                  mav2SelectedAssetIds.includes(
                                                    asset.id
                                                  )
                                                }
                                                onChange={() =>
                                                  toggleMav2AdminAsset(
                                                    asset.id
                                                  )
                                                }
                                                disabled={
                                                  !asset.mav2FirmwareVersion
                                                }
                                              />
                                            </span>

                                            <span className="device-id">
                                              <strong>
                                                {asset.deviceId}
                                              </strong>
                                              <small>
                                                {
                                                  asset.groupName ||
                                                  'MAV2'
                                                }
                                              </small>
                                            </span>

                                            <span>
                                              <em
                                                className={
                                                  `mav2-online-pill ${
                                                    online
                                                      ? 'online'
                                                      : 'offline'
                                                  }`
                                                }
                                              >
                                                <i />
                                                {
                                                  online
                                                    ? 'Online'
                                                    : 'Offline'
                                                }
                                              </em>
                                            </span>

                                            <span className="asset-name">
                                              {
                                                asset.name ||
                                                'Unassigned'
                                              }
                                            </span>

                                            <span>
                                              {
                                                asset.mav2FirmwareVersion
                                                  ? `v${asset.mav2FirmwareVersion}`
                                                  : 'Bootstrap'
                                              }
                                            </span>

                                            <span className="mav2-table-metric">
                                              {
                                                telemetry?.batteryPercent != null
                                                  ? `${telemetry.batteryPercent}%`
                                                  : '—'
                                              }
                                              {
                                                telemetry?.batteryVoltage != null && (
                                                  <small>
                                                    {Number(
                                                      telemetry.batteryVoltage
                                                    ).toFixed(2)} V
                                                  </small>
                                                )
                                              }
                                            </span>

                                            <span className="mav2-table-metric temp">
                                              {
                                                tempF != null &&
                                                Number.isFinite(tempF)
                                                  ? `${tempF.toFixed(1)}°F`
                                                  : '—'
                                              }
                                            </span>

                                            <span className="mav2-table-metric">
                                              {
                                                asset.mav2LastCheckInAt
                                                  ? formatAge(
                                                      asset.mav2LastCheckInAt
                                                    )
                                                  : 'Never'
                                              }
                                              <small>
                                                {
                                                  asset.latestTelemetry?.movementStatus ||
                                                  ''
                                                }
                                              </small>
                                            </span>
                                          </div>
                                        )
                                      }
                                    )
                                  : (
                                    <div className="mav2-admin-empty dark">
                                      No M2 devices match the current filters.
                                    </div>
                                  )
                              }
                            </div>
                          </div>

                          <div className="mav2-table-footer">
                            <span>
                              Showing {mav2AdminFilteredAssets.length} of {mav2AdminAssets.length} devices
                            </span>

                            <span>
                              {mav2AdminOnlineCount} online · {mav2AdminOtaCount} OTA ready
                            </span>
                          </div>
                        </section>

                        <aside className="mav2-dark-panel mav2-control-panel">
                          <div className="mav2-control-title">
                            <span className="mav2-control-radio">
                              ◉
                            </span>
                            <div>
                              <h2>
                                Device Control Center
                              </h2>
                              <p>
                                Perform fleet actions for the selected device(s).
                              </p>
                            </div>
                          </div>

                          <div className="mav2-selected-summary">
                            <strong>
                              {mav2AdminSelectedAssets.length}
                            </strong>
                            <div>
                              <span>
                                {
                                  mav2AdminSelectedAssets.length === 1
                                    ? mav2AdminPrimaryAsset?.name ||
                                      mav2AdminPrimaryAsset?.deviceId
                                    : 'M2 devices selected'
                                }
                              </span>
                              <small>
                                {
                                  mav2AdminSelectedAssets.length === 0
                                    ? 'Select an OTA-ready device from the table.'
                                    : mav2AdminSelectedAssets.length === 1
                                      ? mav2AdminPrimaryAsset?.deviceId
                                      : 'Actions apply to the selected fleet.'
                                }
                              </small>
                            </div>
                          </div>

                          <div className="mav2-control-actions">
                            <button
                              type="button"
                              className="mav2-control-action refresh"
                              disabled={
                                mav2SelectedAssetIds.length === 0 ||
                                mav2AdminAction === 'refresh'
                              }
                              onClick={() =>
                                void queueMav2Refresh(
                                  mav2SelectedAssetIds
                                )
                              }
                            >
                              <span className="icon">↻</span>
                              <span>
                                <strong>
                                  Refresh Temp + GPS
                                </strong>
                                <small>
                                  Request fresh temperature and GPS telemetry.
                                </small>
                              </span>
                              <b>›</b>
                            </button>

                            <button
                              type="button"
                              className="mav2-control-action restart"
                              disabled={
                                mav2SelectedAssetIds.length === 0 ||
                                mav2AdminAction === 'restart' ||
                                mav2AdminSelectedAssets.some(
                                  (asset: any) =>
                                    !asset.mav2SupportsRestart
                                )
                              }
                              onClick={() =>
                                void queueMav2Restart(
                                  mav2SelectedAssetIds
                                )
                              }
                            >
                              <span className="icon">⟳</span>
                              <span>
                                <strong>
                                  Restart M2
                                </strong>
                                <small>
                                  {
                                    mav2AdminSelectedAssets.some(
                                      (asset: any) =>
                                        !asset.mav2SupportsRestart
                                    )
                                      ? 'Requires firmware 5.0.4 or newer.'
                                      : 'Reboot the selected M2 and reconnect automatically.'
                                  }
                                </small>
                              </span>
                              <b>›</b>
                            </button>

                          </div>

                        </aside>
                      </div>
                    )
                  }

                  {
                    mav2AdminSection === 'reporting' && (
                      <section className="mav2-dark-panel mav2-section-panel">
                        <div className="mav2-dark-panel-head">
                          <div>
                            <h2>
                              Reporting Profiles
                            </h2>
                            <p>
                              Configure the real Moving and Parked reporting intervals used by each M2.
                            </p>
                          </div>

                          <div className="mav2-section-chip">
                            Ping 60s
                          </div>
                        </div>

                        <div className="mav2-reporting-guide">
                          <div>
                            <strong>Moving</strong>
                            <span>
                              GPS and temperature intervals while the trailer is moving.
                            </span>
                          </div>

                          <div>
                            <strong>Parked</strong>
                            <span>
                              GPS and temperature intervals whenever the trailer is parked.
                            </span>
                          </div>

                          <div>
                            <strong>Device control</strong>
                            <span>
                              Movement check controls how often a parked M2 checks GNSS locally.
                            </span>
                          </div>
                        </div>

                        <div className="mav2-reporting-table">
                          <div className="mav2-reporting-head">
                            <span>M2</span>
                            <span>Moving</span>
                            <span>Parked</span>
                            <span>Movement</span>
                            <span>Config</span>
                            <span />
                          </div>

                          {
                            mav2AdminAssets.map(
                              (asset: any) => (
                                <div
                                  className="mav2-reporting-row"
                                  key={asset.id}
                                >
                                  <div>
                                    <strong>
                                      {
                                        asset.name ||
                                        asset.deviceId
                                      }
                                    </strong>
                                    <small>
                                      {asset.deviceId}
                                    </small>
                                  </div>

                                  <div>
                                    <strong>
                                      GPS {
                                        Math.round(
                                          Number(
                                            asset.mav2LocationMovingSec ??
                                            60
                                          ) / 60
                                        )
                                      }m
                                    </strong>
                                    <small>
                                      Temp {
                                        Math.round(
                                          Number(
                                            asset.mav2TemperatureMovingSec ??
                                            60
                                          ) / 60
                                        )
                                      }m
                                    </small>
                                  </div>

                                  <div>
                                    <strong>
                                      GPS {
                                        Math.round(
                                          Number(
                                            asset.mav2LocationParkedSec ??
                                            asset.mav2LocationParkedOnSec ??
                                            1800
                                          ) / 60
                                        )
                                      }m
                                    </strong>
                                    <small>
                                      Temp {
                                        Math.round(
                                          Number(
                                            asset.mav2TemperatureParkedSec ??
                                            asset.mav2TemperatureParkedOnSec ??
                                            300
                                          ) / 60
                                        )
                                      }m
                                    </small>
                                  </div>

                                  <div>
                                    <strong>
                                      {
                                        Number(
                                          asset.mav2MovementCheckSec ??
                                          15
                                        )
                                      }s
                                    </strong>
                                    <small>
                                      Local GNSS check
                                    </small>
                                  </div>

                                  <div>
                                    <strong>
                                      v{
                                        Number(
                                          asset.mav2ConfigVersion ??
                                          1
                                        )
                                      }
                                    </strong>
                                    <small>
                                      Device config
                                    </small>
                                  </div>

                                  <button
                                    className="mav2-dark-button primary"
                                    type="button"
                                    onClick={() =>
                                      openMav2Reporting(
                                        asset
                                      )
                                    }
                                  >
                                    Edit
                                  </button>
                                </div>
                              )
                            )
                          }
                        </div>
                      </section>
                    )
                  }

                  {
                    mav2AdminSection === 'firmware' && (
                      <div className="mav2-firmware-workspace">
                        <section className="mav2-dark-panel mav2-section-panel">
                          <div className="mav2-dark-panel-head">
                            <div>
                              <h2>
                                Upload Firmware
                              </h2>
                              <p>
                                Upload an OTA-compatible Arduino sketch and compile it for the MAV2 ESP32-S3.
                              </p>
                            </div>

                            <span className="mav2-section-chip">
                              {mav2SelectedAssetIds.length} selected
                            </span>
                          </div>

                          <div className="mav2-firmware-upload">
                            <label>
                              Version
                              <input
                                type="text"
                                placeholder="Example: 5.0.4"
                                value={mav2FirmwareVersion}
                                onChange={(event) =>
                                  setMav2FirmwareVersion(
                                    event.target.value
                                  )
                                }
                              />
                            </label>

                            <label>
                              Arduino sketch (.ino)
                              <input
                                id="mav2-firmware-file"
                                type="file"
                                accept=".ino,text/plain"
                                onChange={(event) =>
                                  setMav2FirmwareFile(
                                    event.target.files?.[0] ||
                                    null
                                  )
                                }
                              />
                            </label>

                            <button
                              className="mav2-dark-button primary"
                              type="button"
                              onClick={() =>
                                void uploadMav2Firmware()
                              }
                              disabled={
                                mav2AdminAction === 'upload' ||
                                !mav2FirmwareFile ||
                                !mav2FirmwareVersion.trim()
                              }
                            >
                              {
                                mav2AdminAction === 'upload'
                                  ? 'Uploading...'
                                  : 'Upload & Compile'
                              }
                            </button>
                          </div>

                          <div className="mav2-admin-help dark">
                            MAVTRACK compiles the sketch for the ESP32-S3 before it can be deployed. Only OTA-enabled M2 devices can receive remote firmware.
                          </div>
                        </section>

                        <section className="mav2-dark-panel mav2-section-panel">
                          <div className="mav2-dark-panel-head">
                            <div>
                              <h2>
                                OTA Firmware Library
                              </h2>
                              <p>
                                Ready builds can be deployed to the M2 devices selected in Fleet Control.
                              </p>
                            </div>
                          </div>

                          <div className="mav2-firmware-table">
                            {
                              (
                                mav2AdminData.firmwares ||
                                []
                              ).length > 0
                                ? (
                                    mav2AdminData.firmwares ||
                                    []
                                  ).map(
                                    (firmware: any) => (
                                      <div
                                        className="mav2-firmware-row"
                                        key={firmware.id}
                                      >
                                        <div>
                                          <strong>
                                            v{firmware.version}
                                          </strong>
                                          <small>
                                            {firmware.fileName}
                                          </small>
                                        </div>

                                        <span
                                          className={
                                            `mav2-build-status ${String(
                                              firmware.compileStatus ||
                                              ''
                                            ).toLowerCase()}`
                                          }
                                        >
                                          {
                                            firmware.compileStatus
                                          }
                                        </span>

                                        <div className="mav2-firmware-size">
                                          {
                                            firmware.binarySize
                                              ? `${Math.round(
                                                  firmware.binarySize /
                                                  1024
                                                )} KB`
                                              : '--'
                                          }
                                        </div>

                                        <div className="mav2-firmware-hash">
                                          {
                                            firmware.binarySha256
                                              ? firmware.binarySha256
                                                  .slice(0, 12)
                                              : 'No binary'
                                          }
                                        </div>

                                        <div className="mav2-admin-inline-actions">
                                          {
                                            firmware.compileStatus ===
                                              'FAILED' && (
                                              <button
                                                className="mav2-dark-button secondary"
                                                type="button"
                                                onClick={() =>
                                                  void retryMav2Firmware(
                                                    firmware.id
                                                  )
                                                }
                                              >
                                                Retry
                                              </button>
                                            )
                                          }

                                          <button
                                            className="mav2-dark-button primary"
                                            type="button"
                                            disabled={
                                              firmware.compileStatus !==
                                                'READY' ||
                                              mav2SelectedAssetIds.length ===
                                                0 ||
                                              mav2AdminAction ===
                                                `deploy-${firmware.id}`
                                            }
                                            onClick={() =>
                                              void deployMav2Firmware(
                                                firmware
                                              )
                                            }
                                          >
                                            {
                                              mav2AdminAction ===
                                              `deploy-${firmware.id}`
                                                ? 'Queuing...'
                                                : 'Deploy to Selected'
                                            }
                                          </button>
                                        </div>

                                        {
                                          firmware.compileStatus ===
                                            'FAILED' &&
                                          firmware.compileLog && (
                                            <pre className="mav2-compile-log">
                                              {
                                                firmware.compileLog
                                              }
                                            </pre>
                                          )
                                        }
                                      </div>
                                    )
                                  )
                                : (
                                  <div className="mav2-admin-empty dark">
                                    No firmware builds uploaded yet.
                                  </div>
                                )
                            }
                          </div>
                        </section>
                      </div>
                    )
                  }

                  {
                    mav2AdminSection === 'commands' && (
                      <section className="mav2-dark-panel mav2-section-panel">
                        <div className="mav2-dark-panel-head">
                          <div>
                            <h2>
                              Device Commands
                            </h2>
                            <p>
                              Queue telemetry refreshes and monitor command delivery and OTA status.
                            </p>
                          </div>

                          <div className="mav2-admin-inline-actions">
                            <button
                              className="mav2-dark-button secondary"
                              type="button"
                              onClick={() =>
                                void queueMav2Refresh(
                                  mav2SelectedAssetIds
                                )
                              }
                              disabled={
                                mav2SelectedAssetIds.length === 0 ||
                                mav2AdminAction === 'refresh'
                              }
                            >
                              Refresh Selected
                            </button>

                            <button
                              className="mav2-dark-button secondary"
                              type="button"
                              onClick={() =>
                                void queueMav2Restart(
                                  mav2SelectedAssetIds
                                )
                              }
                              disabled={
                                mav2SelectedAssetIds.length === 0 ||
                                mav2AdminAction === 'restart' ||
                                mav2AdminSelectedAssets.some(
                                  (asset: any) =>
                                    !asset.mav2SupportsRestart
                                )
                              }
                            >
                              Restart Selected
                            </button>

                            <button
                              className="mav2-dark-button primary"
                              type="button"
                              onClick={() =>
                                void queueMav2Refresh(
                                  [],
                                  true
                                )
                              }
                              disabled={
                                mav2AdminAction === 'refresh'
                              }
                            >
                              Refresh All M2
                            </button>
                          </div>
                        </div>

                        <div className="mav2-command-summary">
                          <strong>
                            {mav2AdminPendingCount}
                          </strong>
                          <span>
                            pending or installing commands
                          </span>
                          <small>
                            Remote command polling interval: 60 seconds.
                          </small>
                        </div>

                        <div className="mav2-command-list">
                          {
                            (
                              mav2AdminData.commands ||
                              []
                            )
                              .slice(0, 50)
                              .map(
                                (command: any) => (
                                  <div
                                    className="mav2-command-row"
                                    key={command.id}
                                  >
                                    <div>
                                      <strong>
                                        {
                                          command.type ===
                                            'REFRESH_NOW'
                                            ? 'Refresh Temp + GPS'
                                            : command.type ===
                                                'RESTART_M2'
                                              ? 'Restart M2'
                                              : `Firmware ${
                                                  command.firmware?.version ||
                                                  ''
                                                }`
                                        }
                                      </strong>
                                      <small>
                                        {
                                          command.asset?.name ||
                                          command.asset?.deviceId
                                        }
                                        {' · '}
                                        {
                                          formatDateTime(
                                            command.createdAt
                                          )
                                        }
                                      </small>
                                    </div>

                                    <span
                                      className={
                                        `mav2-command-status ${String(
                                          command.status ||
                                          ''
                                        ).toLowerCase()}`
                                      }
                                    >
                                      {command.status}
                                    </span>

                                    <small>
                                      {
                                        command.resultMessage ||
                                        (
                                          command.deliveredAt
                                            ? 'Delivered to device'
                                            : 'Waiting for device check-in'
                                        )
                                      }
                                    </small>
                                  </div>
                                )
                              )
                          }
                        </div>
                      </section>
                    )
                  }
                </div>
              </div>
            </section>
          )
        }

      </main>

      {/* ================================= */}
      {/* NOTIFICATIONS */}
      {/* ================================= */}

      {
        notificationsOpen && (
          <aside className="header-popover notifications-popover">

            <div className="popover-header">
              <strong>
                Notifications
              </strong>

              <button
                onClick={() =>
                  setNotificationsOpen(
                    false
                  )
                }
                type="button"
              >
                ×
              </button>
            </div>

            {
              backendNotifications.length > 0 && (
                <div className="backend-notification-list">
                  {
                    backendNotifications
                      .map(
                        (notification) => (
                          <button
                            key={notification.id}
                            className={
                              `backend-notification-item ${notification.severity}`
                            }
                            onClick={() => {
                              setNotificationsOpen(
                                false
                              )

                              if (
                                notification.dispatchId
                              ) {
                                setActiveView(
                                  'operations'
                                )
                              }
                            }}
                            type="button"
                          >
                            <span className="backend-notification-icon">
                              {
                                notification.type ===
                                  'TEMPERATURE_ALERT'
                                  ? '!'
                                  : notification.type ===
                                      'TEMPERATURE_RESTORED'
                                    ? '✓'
                                    : notification.type ===
                                        'DISPATCH_STATUS'
                                      ? '↻'
                                      : '↗'
                              }
                            </span>

                            <div>
                              <strong>
                                {
                                  notification.title
                                }
                              </strong>
                              <small>
                                {
                                  notification.message
                                }
                              </small>
                              <em>
                                {
                                  new Date(
                                    notification.createdAt
                                  ).toLocaleString()
                                }
                                {
                                  notification.emailSent
                                    ? ' · Email sent'
                                    : ''
                                }
                              </em>
                            </div>
                          </button>
                        )
                      )
                  }
                </div>
              )
            }

            {
              activeAlertCount === 0 &&
              backendNotifications.length === 0
                ? (
                  <p>
                    No active alerts.
                  </p>
                )
                : (
                  <>
                    {
                      temperatureOutOfRange && (
                        <button
                          className="popover-alert"
                          onClick={() => {
                            setNotificationsOpen(
                              false
                            )
                            setDetailsOpen(true)
                          }}
                          type="button"
                        >
                          <span className="mini-status offline">
                            !
                          </span>

                          <div>
                            <strong>
                              {
                                temperatureAboveLimit
                                  ? 'High Temperature Alert'
                                  : 'Low Temperature Alert'
                              }
                            </strong>

                            <small>
                              {selectedAssetName}
                              {' · '}
                              Current {temperatureF}°F
                              {' · '}
                              {
                                temperatureAlertLimitText ||
                                'Configured temperature limits'
                              }
                              {
                                temperatureAlertSource
                                  ? ` · ${temperatureAlertSource}`
                                  : ''
                              }
                            </small>
                          </div>
                        </button>
                      )
                    }

                    {
                      deviceStatus !== 'online' && (
                        <button
                          className="popover-alert"
                          onClick={() => {
                            setNotificationsOpen(
                              false
                            )
                            openAssetOnMap()
                          }}
                          type="button"
                        >
                          <span
                            className={
                              `mini-status ${deviceStatus}`
                            }
                          >
                            !
                          </span>

                          <div>
                            <strong>
                              {
                                deviceStatus ===
                                  'offline'
                                  ? 'Trailer Offline'
                                  : 'Telemetry Delayed'
                              }
                            </strong>

                            <small>
                              {
                                telemetry?.deviceId ||
                                selectedDeviceId
                              }
                              {' · '}
                              {
                                formatAge(
                                  telemetry?.receivedAt
                                )
                              }
                            </small>
                          </div>
                        </button>
                      )
                    }
                  </>
                )
            }

          </aside>
        )
      }

      {/* ================================= */}
      {/* HELP */}
      {/* ================================= */}

      {
        helpOpen && (
          <aside className="header-popover help-popover">

            <div className="popover-header">
              <strong>
                MAVTRACK Help
              </strong>

              <button
                onClick={() =>
                  setHelpOpen(
                    false
                  )
                }
                type="button"
              >
                ×
              </button>
            </div>

            <p>
              Use Map to locate assets, Fleet to view your assigned trailers, Monitors for live device health, and Reports for the current fleet snapshot.
            </p>

            <p>
              Filters and status toggles on the map now control which asset markers are visible.
            </p>

          </aside>
        )
      }

      {/* ================================= */}
      {/* DETAILS MODAL */}
      {/* ================================= */}

      {
        detailsOpen && (
          <div
            className="modal-backdrop"
            onMouseDown={() =>
              setDetailsOpen(
                false
              )
            }
          >
            <section
              className="details-modal"
              onMouseDown={
                (event) =>
                  event.stopPropagation()
              }
            >

              <div className="modal-header">
                <div>
                  <span className="page-kicker">
                    Asset Details
                  </span>

                  <h2>
                    {
                      selectedAssetName
                    }
                  </h2>

                  {
                    telemetry?.deviceId &&
                    selectedAssetName !==
                      telemetry.deviceId && (
                      <small className="modal-device-id">
                        Device ID:{' '}
                        {
                          telemetry.deviceId
                        }
                      </small>
                    )
                  }
                </div>

                <button
                  className="modal-close"
                  onClick={() =>
                    setDetailsOpen(
                      false
                    )
                  }
                  type="button"
                >
                  ×
                </button>
              </div>

              <dl className="report-list">
                <div>
                  <dt>
                    Status
                  </dt>

                  <dd>
                    {statusLabel}
                  </dd>
                </div>

                <div>
                  <dt>
                    Temperature
                  </dt>

                  <dd>
                    {temperatureF}°F
                  </dd>
                </div>

                <div>
                  <dt>
                    Asset Temperature Limits
                  </dt>

                  <dd>
                    {
                      selectedAsset
                        ?.temperatureMinC != null &&
                      selectedAsset
                        ?.temperatureMaxC != null
                        ? `${celsiusToFahrenheit(
                            Number(
                              selectedAsset.temperatureMinC
                            )
                          ).toFixed(1)}°F – ${celsiusToFahrenheit(
                            Number(
                              selectedAsset.temperatureMaxC
                            )
                          ).toFixed(1)}°F`
                        : 'Not configured'
                    }
                  </dd>
                </div>

                <div>
                  <dt>
                    Dispatch Temperature Limits
                  </dt>

                  <dd>
                    {
                      selectedActiveDispatch
                        ? (
                          selectedActiveDispatch
                            .temperatureMinC != null &&
                          selectedActiveDispatch
                            .temperatureMaxC != null
                            ? `${celsiusToFahrenheit(
                                Number(
                                  selectedActiveDispatch.temperatureMinC
                                )
                              ).toFixed(1)}°F – ${celsiusToFahrenheit(
                                Number(
                                  selectedActiveDispatch.temperatureMaxC
                                )
                              ).toFixed(1)}°F`
                            : 'Not configured'
                        )
                        : 'No active dispatch'
                    }
                  </dd>
                </div>

                <div>
                  <dt>
                    Temperature Monitoring
                  </dt>

                  <dd
                    className={
                      temperatureOutOfRange
                        ? 'temperature-status-active'
                        : ''
                    }
                  >
                    {
                      temperatureOutOfRange
                        ? `ACTIVE ALERT · ${temperatureAlertSource}`
                        : (
                            Boolean(
                              selectedAsset
                                ?.temperatureAlertsEnabled
                            ) ||
                            dispatchHasTemperatureLimits
                          )
                          ? 'Monitoring'
                          : 'Disabled'
                    }
                  </dd>
                </div>

                <div>
                  <dt>
                    Movement
                  </dt>

                  <dd>
                    {movementLabel}
                  </dd>
                </div>

                <div>
                  <dt>
                    Speed
                  </dt>

                  <dd>
                    {speedMph.toFixed(1)} mph
                  </dd>
                </div>

                <div>
                  <dt>
                    GPS
                  </dt>

                  <dd>
                    {
                      gpsDetailText
                    }
                  </dd>
                </div>

                <div>
                  <dt>
                    Last telemetry
                  </dt>

                  <dd>
                    {
                      formatDateTime(
                        telemetry?.receivedAt
                      )
                    }
                  </dd>
                </div>

                <div>
                  <dt>
                    {
                      telemetry?.hasCurrentGps
                        ? 'Location updated'
                        : 'Last valid location'
                    }
                  </dt>

                  <dd>
                    {
                      formatDateTime(
                        telemetry?.locationReceivedAt
                      )
                    }
                  </dd>
                </div>

                <div>
                  <dt>
                    {
                      telemetry?.hasCurrentGps
                        ? 'Coordinates'
                        : hasLocation
                          ? 'Last known coordinates'
                          : 'Coordinates'
                    }
                  </dt>

                  <dd>
                    {
                      hasLocation
                        ? `${telemetry.latitude.toFixed(
                            6
                          )}, ${telemetry.longitude.toFixed(
                            6
                          )}`
                        : 'No GPS location'
                    }
                  </dd>
                </div>
              </dl>

              <div className="modal-actions">
                <button
                  className="secondary-action"
                  onClick={() =>
                    setDetailsOpen(
                      false
                    )
                  }
                  type="button"
                >
                  Close
                </button>

                <button
                  className="secondary-action"
                  onClick={() => {
                    setDetailsOpen(false)
                    openTemperatureLimits()
                  }}
                  type="button"
                  disabled={
                    !selectedAsset
                  }
                >
                  Temp Limits
                </button>

                <button
                  className="secondary-action"
                  onClick={() => {
                    setDetailsOpen(false)
                    openSpeedLimit()
                  }}
                  type="button"
                  disabled={
                    !selectedAsset
                  }
                >
                  Speed Limit
                </button>

                <button
                  className="primary-action"
                  onClick={() => {
                    setDetailsOpen(
                      false
                    )
                    openAssetOnMap()
                  }}
                  type="button"
                >
                  Locate on Map
                </button>
              </div>

            </section>
          </div>
        )
      }

      {/* ================================= */}
      {/* MAV2 REPORTING SETTINGS MODAL */}
      {/* ================================= */}

      {
        mav2ReportingOpen && (
          <div
            className="modal-backdrop"
            onMouseDown={() => {
              if (!mav2ReportingSaving) {
                setMav2ReportingOpen(false)
                setMav2ReportingError('')
              }
            }}
          >
            <section
              className="details-modal"
              onMouseDown={
                (event) =>
                  event.stopPropagation()
              }
            >
              <div className="modal-header">
                <div>
                  <span className="page-kicker">
                    MAV2 Reporting Settings
                  </span>

                  <h2>
                    {
                      mav2ReportingTarget?.name ||
                      mav2ReportingTarget?.deviceId ||
                      selectedAssetName
                    }
                  </h2>

                  <small className="modal-device-id">
                    Changes are delivered to the M2 on its next successful telemetry response.
                  </small>
                </div>

                <button
                  className="modal-close"
                  onClick={() => {
                    setMav2ReportingOpen(false)
                    setMav2ReportingError('')
                  }}
                  type="button"
                  disabled={
                    mav2ReportingSaving
                  }
                >
                  ×
                </button>
              </div>

              <div className="rename-form">
                <div className="rename-help">
                  <strong>Moving</strong>
                  <span>
                    Trailer is moving. Location and temperature can report independently.
                  </span>
                </div>

                <div className="share-load-grid">
                  <label>
                    Location (minutes)
                    <input
                      type="number"
                      min="1"
                      max="1440"
                      step="1"
                      value={
                        mav2ReportingForm.locationMovingMin
                      }
                      onChange={(event) =>
                        setMav2ReportingForm(
                          (current) => ({
                            ...current,
                            locationMovingMin:
                              event.target.value
                          })
                        )
                      }
                    />
                  </label>

                  <label>
                    Temperature (minutes)
                    <input
                      type="number"
                      min="1"
                      max="1440"
                      step="1"
                      value={
                        mav2ReportingForm.temperatureMovingMin
                      }
                      onChange={(event) =>
                        setMav2ReportingForm(
                          (current) => ({
                            ...current,
                            temperatureMovingMin:
                              event.target.value
                          })
                        )
                      }
                    />
                  </label>
                </div>

                <div className="rename-help">
                  <strong>Parked</strong>
                  <span>
                    Used whenever the trailer is not moving. External power does not change this profile.
                  </span>
                </div>

                <div className="share-load-grid">
                  <label>
                    Location (minutes)
                    <input
                      type="number"
                      min="1"
                      max="1440"
                      step="1"
                      value={
                        mav2ReportingForm.locationParkedMin
                      }
                      onChange={(event) =>
                        setMav2ReportingForm(
                          (current) => ({
                            ...current,
                            locationParkedMin:
                              event.target.value
                          })
                        )
                      }
                    />
                  </label>

                  <label>
                    Temperature (minutes)
                    <input
                      type="number"
                      min="1"
                      max="1440"
                      step="1"
                      value={
                        mav2ReportingForm.temperatureParkedMin
                      }
                      onChange={(event) =>
                        setMav2ReportingForm(
                          (current) => ({
                            ...current,
                            temperatureParkedMin:
                              event.target.value
                          })
                        )
                      }
                    />
                  </label>
                </div>

                <div className="rename-help">
                  <strong>Device control</strong>
                  <span>
                    Movement is checked locally on the M2. A PARKED → MOVING transition can trigger an immediate report.
                  </span>
                </div>

                <div className="share-load-grid">
                  <label>
                    Movement check (seconds)
                    <input
                      type="number"
                      min="5"
                      max="300"
                      step="1"
                      value={
                        mav2ReportingForm.movementCheckSec
                      }
                      onChange={(event) =>
                        setMav2ReportingForm(
                          (current) => ({
                            ...current,
                            movementCheckSec:
                              event.target.value
                          })
                        )
                      }
                    />
                  </label>

                  <label>
                    Remote command ping
                    <input
                      type="text"
                      value="60 seconds"
                      readOnly
                    />
                  </label>
                </div>

                <div className="rename-help">
                  <span>
                    Remote command ping is fixed at 60 seconds in the current MAV2 firmware.
                  </span>
                  <span>
                    Current config version: {
                      Number(
                        mav2ReportingTarget?.mav2ConfigVersion ??
                        1
                      )
                    }
                  </span>
                </div>

                {
                  mav2ReportingError && (
                    <div className="rename-error">
                      {mav2ReportingError}
                    </div>
                  )
                }
              </div>

              <div className="modal-actions">
                <button
                  className="secondary-action"
                  onClick={() => {
                    setMav2ReportingOpen(false)
                    setMav2ReportingError('')
                  }}
                  type="button"
                  disabled={
                    mav2ReportingSaving
                  }
                >
                  Cancel
                </button>

                <button
                  className="primary-action"
                  onClick={() =>
                    void handleSaveMav2Reporting()
                  }
                  type="button"
                  disabled={
                    mav2ReportingSaving
                  }
                >
                  {
                    mav2ReportingSaving
                      ? 'Saving...'
                      : 'Save Reporting'
                  }
                </button>
              </div>
            </section>
          </div>
        )
      }

      {/* ================================= */}
      {/* ASSET GROUP / COMPANY MODAL */}
      {/* ================================= */}

      {
        assetGroupOpen && (
          <div
            className="modal-backdrop"
            onMouseDown={() => {
              if (!assetGroupSaving) {
                setAssetGroupOpen(false)
                setAssetGroupError('')
              }
            }}
          >
            <section
              className="details-modal rename-modal"
              onMouseDown={(event) =>
                event.stopPropagation()
              }
            >
              <div className="modal-header">
                <div>
                  <span className="page-kicker">
                    Asset Group / Company
                  </span>
                  <h2>
                    {selectedAsset?.name || selectedDeviceId}
                  </h2>
                </div>
                <button
                  className="modal-close"
                  onClick={() => {
                    setAssetGroupOpen(false)
                    setAssetGroupError('')
                  }}
                  type="button"
                  disabled={assetGroupSaving}
                >
                  ×
                </button>
              </div>

              <div className="rename-form">
                <label htmlFor="asset-group-name">
                  Group / company name
                </label>
                <input
                  id="asset-group-name"
                  type="text"
                  value={assetGroupValue}
                  onChange={(event) =>
                    setAssetGroupValue(event.target.value)
                  }
                  onKeyDown={(event) => {
                    if (
                      event.key === 'Enter' &&
                      !assetGroupSaving
                    ) {
                      void handleAssetGroup()
                    }
                  }}
                  maxLength={80}
                  autoFocus
                  placeholder="Example: GA LOG"
                  list="asset-group-suggestions"
                />
                <datalist id="asset-group-suggestions">
                  {
                    Array.from(
                      new Set(
                        assets
                          .map((asset) =>
                            String(asset.groupName || '').trim()
                          )
                          .filter(Boolean)
                      )
                    )
                      .sort()
                      .map((groupName) => (
                        <option
                          key={groupName}
                          value={groupName}
                        />
                      ))
                  }
                </datalist>
                <div className="rename-help">
                  <span>
                    Assets with the same group name are identified together in Fleet, Dispatch and the map.
                  </span>
                  <span>
                    Leave blank to remove the group.
                  </span>
                </div>
                {
                  assetGroupError && (
                    <div className="rename-error">
                      {assetGroupError}
                    </div>
                  )
                }
              </div>

              <div className="modal-actions">
                <button
                  className="secondary-action"
                  onClick={() => {
                    setAssetGroupOpen(false)
                    setAssetGroupError('')
                  }}
                  type="button"
                  disabled={assetGroupSaving}
                >
                  Cancel
                </button>
                <button
                  className="primary-action"
                  onClick={() =>
                    void handleAssetGroup()
                  }
                  type="button"
                  disabled={assetGroupSaving}
                >
                  {assetGroupSaving ? 'Saving...' : 'Save Group'}
                </button>
              </div>
            </section>
          </div>
        )
      }

      {/* ================================= */}
      {/* RENAME ASSET MODAL */}
      {/* ================================= */}

      {
        renameOpen && (
          <div
            className="modal-backdrop"
            onMouseDown={() => {
              if (!renameSaving) {
                setRenameOpen(false)
                setRenameError('')
              }
            }}
          >
            <section
              className="details-modal rename-modal"
              onMouseDown={
                (event) =>
                  event.stopPropagation()
              }
            >
              <div className="modal-header">
                <div>
                  <span className="page-kicker">
                    Rename Asset
                  </span>

                  <h2>
                    {
                      telemetry?.deviceId ||
                      selectedDeviceId
                    }
                  </h2>
                </div>

                <button
                  className="modal-close"
                  onClick={() => {
                    setRenameOpen(false)
                    setRenameError('')
                  }}
                  type="button"
                  disabled={
                    renameSaving
                  }
                >
                  ×
                </button>
              </div>

              <div className="rename-form">
                <label
                  htmlFor="asset-name"
                >
                  Display name
                </label>

                <input
                  id="asset-name"
                  type="text"
                  value={
                    renameValue
                  }
                  onChange={
                    (event) =>
                      setRenameValue(
                        event.target.value
                      )
                  }
                  onKeyDown={
                    (event) => {
                      if (
                        event.key ===
                          'Enter' &&
                        !renameSaving
                      ) {
                        handleRenameAsset()
                      }
                    }
                  }
                  maxLength={80}
                  autoFocus
                  placeholder="Example: Reefer Salinas 12"
                />

                <div className="rename-help">
                  <span>
                    The hardware ID remains{' '}
                    <strong>
                      {
                        telemetry?.deviceId ||
                        selectedDeviceId
                      }
                    </strong>.
                  </span>

                  <span>
                    {
                      renameValue.trim().length
                    }/80
                  </span>
                </div>

                {
                  renameError && (
                    <div className="rename-error">
                      {
                        renameError
                      }
                    </div>
                  )
                }
              </div>

              <div className="modal-actions">
                <button
                  className="secondary-action"
                  onClick={() => {
                    setRenameOpen(false)
                    setRenameError('')
                  }}
                  type="button"
                  disabled={renameSaving}
                >
                  Cancel
                </button>

                <button
                  className="primary-action"
                  onClick={handleRenameAsset}
                  type="button"
                  disabled={
                    renameSaving ||
                    renameValue.trim().length < 2
                  }
                >
                  {
                    renameSaving
                      ? 'Saving...'
                      : 'Save Name'
                  }
                </button>
              </div>
            </section>
          </div>
        )
      }

      {/* ================================= */}
      {/* TRIP + TEMPERATURE HISTORY MODAL */}
      {/* ================================= */}

      {
        historyOpen && (
          <div
            className="modal-backdrop"
            onMouseDown={() =>
              setHistoryOpen(false)
            }
          >
            <section
              className="details-modal history-modal"
              onMouseDown={
                (event) =>
                  event.stopPropagation()
              }
            >
              <div className="modal-header history-hero-header">
                <div className="history-asset-summary">
                  <div className="history-asset-icon" aria-hidden="true">▰</div>
                  <div>
                    <span className="page-kicker">Trip & Temperature History</span>
                    <div className="history-asset-title-row">
                      <h2>{selectedAssetName}</h2>
                      <span className={`history-status-pill ${deviceStatus}`}>
                        {statusLabel}
                      </span>
                    </div>
                    <small className="modal-device-id">
                      {telemetry?.deviceId || selectedDeviceId}
                    </small>
                  </div>
                </div>

                <button
                  className="modal-close"
                  onClick={() => setHistoryOpen(false)}
                  type="button"
                  aria-label="Close history"
                >
                  ×
                </button>
              </div>
              {
                historyError && (
                  <div className="rename-error">
                    {historyError}
                  </div>
                )
              }

              {
                !historyLoading &&
                !historyError &&
                historyPoints.length ===
                  0 && (
                  <div className="history-empty">
                    No telemetry history is available for this range yet.
                  </div>
                )
              }

              {
                !historyLoading &&
                !historyError && (
                  <>
                    <div className="history-controls-panel">
                      <div className="history-control-group history-trip-group">
                        <span className="history-control-label">Trip</span>
                        <div className="history-trip-strip">
                          <button
                            className={selectedHistoryTripId === 'all' ? 'active' : ''}
                            onClick={() => {
                              setSelectedHistoryTripId('all')
                              setSelectedHistoryLegId('all')
                            }}
                            type="button"
                          >
                            <strong>All activity</strong>
                          </button>
                          {historyTrips.map((trip) => (
                            <button
                              key={trip.id}
                              className={selectedHistoryTripId === trip.id ? 'active' : ''}
                              onClick={() => {
                                setSelectedHistoryTripId(trip.id)
                                setSelectedHistoryLegId('all')
                              }}
                              type="button"
                            >
                              <strong>Trip {trip.id}</strong>
                              <small>{trip.distanceMiles.toFixed(1)} mi</small>
                            </button>
                          ))}
                        </div>
                      </div>

                      <div className="history-control-group history-direction-group">
                        <span className="history-control-label">Direction</span>
                        <div className="history-leg-strip">
                          <button
                            type="button"
                            className={selectedHistoryLegId === 'all' ? 'active' : ''}
                            onClick={() => setSelectedHistoryLegId('all')}
                            disabled={!selectedHistoryTrip || selectedTripLegs.length !== 2}
                          >
                            <strong>Entire trip</strong>
                          </button>
                          {selectedHistoryTrip && selectedTripLegs.length === 2 && selectedTripLegs.map((leg) => (
                            <button
                              key={leg.id}
                              type="button"
                              className={selectedHistoryLegId === leg.id ? `active ${leg.id}` : leg.id}
                              onClick={() => setSelectedHistoryLegId(leg.id)}
                            >
                              <strong>{leg.label}</strong>
                              <small>
                                {leg.distanceMiles.toFixed(1)} mi · {new Date(leg.start).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}–{new Date(leg.end).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}
                              </small>
                            </button>
                          ))}
                        </div>
                      </div>

                      <div className="history-control-group history-range-group">
                        <span className="history-control-label">Date range</span>
                        <div className="history-range-controls">
                          <select
                            aria-label="History range"
                            value={historyRange}
                            onChange={(event) => handleHistoryRangeChange(event.target.value as HistoryRange)}
                          >
                            <option value="today">Today</option>
                            <option value="yesterday">Yesterday</option>
                            <option value="7days">Last 7 days</option>
                            <option value="30days">Last 30 days</option>
                            <option value="custom">Custom date</option>
                          </select>

                          <button
                            className="secondary-action history-refresh-button"
                            onClick={() => loadHistory(historyRange, historyCustomDate)}
                            type="button"
                            disabled={historyLoading}
                          >
                            {historyLoading ? 'Loading...' : 'Refresh'}
                          </button>

                          <button
                            className="secondary-action history-report-button"
                            onClick={openTemperatureReportFromHistory}
                            type="button"
                            disabled={historyLoading}
                          >
                            Temperature Report
                          </button>
                        </div>

                        {historyRange === 'custom' && (
                          <div className="history-activity-calendar">
                            <div className="history-calendar-header">
                              <button
                                type="button"
                                onClick={() => stepHistoryCalendarMonth(-1)}
                                aria-label="Previous month"
                              >
                                ‹
                              </button>
                              <strong>{historyCalendarMonthLabel}</strong>
                              <button
                                type="button"
                                onClick={() => stepHistoryCalendarMonth(1)}
                                aria-label="Next month"
                              >
                                ›
                              </button>
                            </div>

                            <div className="history-calendar-weekdays">
                              {['Sun','Mon','Tue','Wed','Thu','Fri','Sat'].map((day) => (
                                <span key={day}>{day}</span>
                              ))}
                            </div>

                            <div className="history-calendar-grid">
                              {historyCalendarCells.map((cell, index) =>
                                cell ? (
                                  <button
                                    key={cell.key}
                                    type="button"
                                    className={[
                                      'history-calendar-day',
                                      cell.count > 0 ? 'has-activity' : '',
                                      cell.key === historyCustomDate ? 'selected' : ''
                                    ].filter(Boolean).join(' ')}
                                    disabled={cell.count === 0 || historyCalendarLoading}
                                    title={
                                      cell.count > 0
                                        ? `${cell.count} telemetry records`
                                        : 'No activity'
                                    }
                                    onClick={() => {
                                      setHistoryCustomDate(cell.key)
                                      void loadHistory('custom', cell.key)
                                    }}
                                  >
                                    <span>{cell.day}</span>
                                    {cell.count > 0 && <i aria-hidden="true" />}
                                  </button>
                                ) : (
                                  <span
                                    key={`empty-${index}`}
                                    className="history-calendar-empty"
                                  />
                                )
                              )}
                            </div>

                            <small className="history-calendar-hint">
                              Blue dots indicate days with recorded activity. Days without activity are disabled.
                            </small>
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="history-stats">
                      <div>
                        <span>
                          GPS Points
                        </span>
                        <strong>
                          {historyGpsPoints.length}
                        </strong>
                      </div>

                      <div>
                        <span>
                          Distance
                        </span>
                        <strong>
                          {
                            historyDistanceMiles
                              .toFixed(1)
                          } mi
                        </strong>
                      </div>

                      <div>
                        <span>
                          Avg Speed
                        </span>
                        <strong>
                          {
                            historyAverageSpeedMph
                              .toFixed(1)
                          } mph
                        </strong>
                      </div>
                    </div>

                    <div className="history-content-grid">
                      <div className="history-route-column">
                        <div className="history-road-status">
                          {
                            roadMatchLoading
                              ? 'Aligning route to roads…'
                              : historyRoadTracks.length > 0
                                ? 'Road-matched route · arrows show travel direction'
                                : 'Road matching unavailable · showing raw GPS path'
                          }
                        </div>
                    {
                      historyLatLngs.length > 0 ? (
                        <div className="history-map">
                          <MapContainer
                            key={
                              `${historyRange}-${historyCustomDate}-${selectedHistoryTripId}-${selectedHistoryLegId}`
                            }
                            center={
                              historyLatLngs[
                                historyLatLngs.length - 1
                              ]
                            }
                            zoom={13}
                            scrollWheelZoom
                            className="history-leaflet-map"
                          >
                            <ResponsiveMapSize />
                            <HistoryRouteController
                              points={
                                historyDisplayedMapPoints
                              }
                            />

                            <TileLayer
                              attribution='&copy; OpenStreetMap contributors'
                              url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                            />

                            {
                              historyDisplaySegments.map(
                                (segment, index) => (
                                  <Polyline
                                    key={`history-road-${index}`}
                                    positions={segment}
                                    pathOptions={{
                                      color:
                                        historyRoadTracks.length > 0
                                          ? '#3b82f6'
                                          : '#64748b',
                                      weight:
                                        historyRoadTracks.length > 0
                                          ? 6
                                          : 4,
                                      opacity:
                                        historyRoadTracks.length > 0
                                          ? 0.96
                                          : 0.72,
                                      lineCap: 'round',
                                      lineJoin: 'round'
                                    }}
                                  />
                                )
                              )
                            }

                            {
                              !roadMatchLoading &&
                              historyDirectionArrows.map(
                                (arrow) => (
                                  <Marker
                                    key={arrow.id}
                                    position={arrow.position}
                                    icon={
                                      createHistoryDirectionIcon(
                                        arrow.bearing
                                      )
                                    }
                                    interactive={false}
                                    keyboard={false}
                                  />
                                )
                              )
                            }

                            <Marker
                              position={historyLatLngs[0]}
                            >
                              <Popup>
                                Start
                                <br />
                                {
                                  formatDateTime(
                                    displayedHistoryPoints[0]
                                      .timestamp
                                  )
                                }
                              </Popup>
                            </Marker>

                            <Marker
                              position={
                                historyLatLngs[
                                  historyLatLngs.length - 1
                                ]
                              }
                            >
                              <Popup>
                                Last point
                                <br />
                                {
                                  formatDateTime(
                                    displayedHistoryPoints[
                                      displayedHistoryPoints.length - 1
                                    ].timestamp
                                  )
                                }
                              </Popup>
                            </Marker>
                          </MapContainer>
                        </div>
                      ) : (
                        <div className="history-empty compact">
                          Temperature readings exist, but there are no GPS points for this selection.
                        </div>
                      )
                    }

                    {
                      displayedHistoryPoints.length > 0 && (
                        <div className="history-time-row">
                          <span>
                            Start:{' '}
                            <strong>
                              {
                                formatDateTime(
                                  displayedHistoryPoints[0]
                                    .timestamp
                                )
                              }
                            </strong>
                          </span>

                          <span>
                            Last point:{' '}
                            <strong>
                              {
                                formatDateTime(
                                  displayedHistoryPoints[
                                    displayedHistoryPoints.length - 1
                                  ].timestamp
                                )
                              }
                            </strong>
                          </span>
                        </div>
                      )
                    }

                      </div>

                    <div className="temperature-history-section history-temperature-column">
                      <div className="temperature-history-header">
                        <div>
                          <span className="page-kicker">
                            Temperature History
                          </span>
                          <h3>
                            Reefer temperature over time
                          </h3>
                        </div>

                        <span className="temperature-reading-count">
                          {displayedTemperaturePoints.length} readings
                        </span>
                      </div>

                      <div className="temperature-chart-note">
                        Time is shown along the bottom. Changes of ±1.5°F or more are highlighted.
                      </div>

                      <div className="temperature-history-stats">
                        <div>
                          <span>Minimum</span>
                          <strong>
                            {
                              historyMinTemperatureF == null
                                ? '--'
                                : historyMinTemperatureF.toFixed(1)
                            }°F
                          </strong>
                        </div>
                        <div>
                          <span>Average</span>
                          <strong>
                            {
                              historyAverageTemperatureF == null
                                ? '--'
                                : historyAverageTemperatureF.toFixed(1)
                            }°F
                          </strong>
                        </div>
                        <div>
                          <span>Maximum</span>
                          <strong>
                            {
                              historyMaxTemperatureF == null
                                ? '--'
                                : historyMaxTemperatureF.toFixed(1)
                            }°F
                          </strong>
                        </div>
                        <div className="latest">
                          <span>Latest</span>
                          <strong>
                            {
                              historyLatestTemperatureF == null
                                ? '--'
                                : historyLatestTemperatureF.toFixed(1)
                            }°F
                          </strong>
                        </div>
                      </div>

                      {
                        temperatureChartPoints.length > 0 && (
                          <div className="temperature-chart-wrap">
                            <svg
                              className="temperature-chart"
                              viewBox={`0 0 ${temperatureChartWidth} ${temperatureChartHeight}`}
                              role="img"
                              aria-label="Temperature history chart"
                            >
                              <line
                                className="temperature-chart-grid"
                                x1={temperatureChartPadding}
                                x2={temperatureChartWidth - temperatureChartPadding}
                                y1={temperatureChartPadding}
                                y2={temperatureChartPadding}
                              />
                              <line
                                className="temperature-chart-grid"
                                x1={temperatureChartPadding}
                                x2={temperatureChartWidth - temperatureChartPadding}
                                y1={temperatureChartHeight - temperatureChartPadding}
                                y2={temperatureChartHeight - temperatureChartPadding}
                              />

                              {
                                temperatureTimeTicks.map((tick) => (
                                  <g key={tick.label + tick.x}>
                                    <line
                                      className="temperature-time-grid"
                                      x1={tick.x}
                                      x2={tick.x}
                                      y1={temperatureChartPadding}
                                      y2={temperatureChartHeight - temperatureChartPadding}
                                    />
                                    <text
                                      className="temperature-time-label"
                                      x={tick.x}
                                      y={temperatureChartHeight - 8}
                                      textAnchor="middle"
                                    >
                                      {tick.label}
                                    </text>
                                  </g>
                                ))
                              }

                              {
                                temperatureMinLimitF != null && (
                                  <line
                                    className="temperature-limit-line minimum"
                                    x1={temperatureChartPadding}
                                    x2={temperatureChartWidth - temperatureChartPadding}
                                    y1={getLimitY(temperatureMinLimitF)}
                                    y2={getLimitY(temperatureMinLimitF)}
                                  />
                                )
                              }

                              {
                                temperatureMaxLimitF != null && (
                                  <line
                                    className="temperature-limit-line maximum"
                                    x1={temperatureChartPadding}
                                    x2={temperatureChartWidth - temperatureChartPadding}
                                    y1={getLimitY(temperatureMaxLimitF)}
                                    y2={getLimitY(temperatureMaxLimitF)}
                                  />
                                )
                              }

                              <polyline
                                className="temperature-history-line"
                                points={temperaturePolyline}
                              />

                              {
                                temperatureChartPoints.map(
                                  (point, index) => {
                                    const outOfRange =
                                      (temperatureMinLimitF != null &&
                                        point.temperatureF < temperatureMinLimitF) ||
                                      (temperatureMaxLimitF != null &&
                                        point.temperatureF > temperatureMaxLimitF)

                                    const showPoint =
                                      outOfRange ||
                                      significantTemperatureChangeIds.has(point.id) ||
                                      index === 0 ||
                                      index === temperatureChartPoints.length - 1 ||
                                      index % Math.max(
                                        1,
                                        Math.ceil(
                                          temperatureChartPoints.length / 45
                                        )
                                      ) === 0

                                    return showPoint ? (
                                      <g key={point.id}>
                                        <circle
                                          className={
                                            outOfRange
                                              ? 'temperature-chart-point alert'
                                              : significantTemperatureChangeIds.has(point.id)
                                                ? 'temperature-chart-point change'
                                                : 'temperature-chart-point'
                                          }
                                          cx={point.x}
                                          cy={point.y}
                                          r={
                                            outOfRange || significantTemperatureChangeIds.has(point.id)
                                              ? 8.5
                                              : 5.5
                                          }
                                        >
                                          <title>
                                            {`${formatDateTime(point.timestamp)} • ${point.temperatureF.toFixed(1)}°F${point.deltaF != null ? ` • Change ${point.deltaF >= 0 ? '+' : ''}${point.deltaF.toFixed(1)}°F` : ''}${point.speedKph != null ? ` • ${(point.speedKph * 0.621371).toFixed(1)} mph` : ''}${point.movementStatus ? ` • ${String(point.movementStatus)}` : ''}${point.latitude != null && point.longitude != null ? ` • ${Number(point.latitude).toFixed(5)}, ${Number(point.longitude).toFixed(5)}` : ''}`}
                                          </title>
                                        </circle>
                                        {
                                          significantTemperatureChangeIds.has(point.id) &&
                                          point.deltaF != null && (
                                            <text
                                              className={
                                                point.deltaF >= 0
                                                  ? 'temperature-change-label rise'
                                                  : 'temperature-change-label drop'
                                              }
                                              x={point.x}
                                              y={
                                                point.deltaF >= 0
                                                  ? Math.max(14, point.y - 10)
                                                  : Math.min(temperatureChartHeight - 28, point.y + 16)
                                              }
                                              textAnchor="middle"
                                            >
                                              {point.deltaF >= 0 ? '+' : ''}{point.deltaF.toFixed(1)}°
                                            </text>
                                          )
                                        }
                                      </g>
                                    ) : null
                                  }
                                )
                              }

                              <text
                                className="temperature-axis-label"
                                x="4"
                                y={temperatureChartPadding + 4}
                              >
                                {chartMax}°F
                              </text>
                              <text
                                className="temperature-axis-label"
                                x="4"
                                y={temperatureChartHeight - temperatureChartPadding + 4}
                              >
                                {chartMin}°F
                              </text>
                            </svg>
                          </div>
                        )
                      }

                      {
                        (temperatureMinLimitF != null ||
                          temperatureMaxLimitF != null) && (
                          <div className="temperature-limit-legend">
                            {
                              temperatureMinLimitF != null && (
                                <span>
                                  Min limit {temperatureMinLimitF.toFixed(1)}°F
                                </span>
                              )
                            }
                            {
                              temperatureMaxLimitF != null && (
                                <span>
                                  Max limit {temperatureMaxLimitF.toFixed(1)}°F
                                </span>
                              )
                            }
                          </div>
                        )
                      }
                    </div>
                    </div>
                  </>
                )
              }
            </section>
          </div>
        )
      }

      {/* ================================= */}
      {/* TEMPERATURE LIMITS MODAL */}
      {/* ================================= */}

      {
        shareDispatchOpen && (
          <div className="modal-backdrop">
            <section className="modal-card share-load-modal">
              <div className="modal-header">
                <div>
                  <span className="page-kicker">
                    Customer Tracking
                  </span>
                  <h2>
                    Share {
                      shareDispatchLoadNumber
                    }
                  </h2>
                </div>

                <button
                  className="modal-close"
                  onClick={() =>
                    setShareDispatchOpen(
                      false
                    )
                  }
                  type="button"
                  disabled={
                    shareDispatchSaving
                  }
                >
                  ×
                </button>
              </div>

              <div className="share-load-form">
                <div className="share-load-grid">
                  <label>
                    Customer name
                    <input
                      value={
                        shareDispatchForm
                          .customerName
                      }
                      onChange={
                        (event) =>
                          setShareDispatchForm(
                            (current) => ({
                              ...current,
                              customerName:
                                event.target.value
                            })
                          )
                      }
                      placeholder="Customer / receiver"
                    />
                  </label>

                  <label>
                    Customer email
                    <input
                      type="email"
                      value={
                        shareDispatchForm
                          .customerEmail
                      }
                      onChange={
                        (event) =>
                          setShareDispatchForm(
                            (current) => ({
                              ...current,
                              customerEmail:
                                event.target.value
                            })
                          )
                      }
                      placeholder="customer@example.com"
                    />
                  </label>

                  <label>
                    Link expires
                    <select
                      value={
                        shareDispatchForm
                          .expirationDays
                      }
                      onChange={
                        (event) =>
                          setShareDispatchForm(
                            (current) => ({
                              ...current,
                              expirationDays:
                                event.target.value
                            })
                          )
                      }
                    >
                      <option value="1">
                        1 day
                      </option>
                      <option value="3">
                        3 days
                      </option>
                      <option value="7">
                        7 days
                      </option>
                      <option value="14">
                        14 days
                      </option>
                      <option value="30">
                        30 days
                      </option>
                    </select>
                  </label>
                </div>

                <div className="share-permissions">
                  <label className="toggle-row">
                    <span>
                      <strong>Live location</strong>
                      <small>Current map position</small>
                    </span>
                    <input
                      type="checkbox"
                      checked={
                        shareDispatchForm
                          .allowLocation
                      }
                      onChange={
                        (event) =>
                          setShareDispatchForm(
                            (current) => ({
                              ...current,
                              allowLocation:
                                event.target.checked
                            })
                          )
                      }
                    />
                    <i className="toggle" />
                  </label>

                  <label className="toggle-row">
                    <span>
                      <strong>Temperature</strong>
                      <small>Current and load temperature data</small>
                    </span>
                    <input
                      type="checkbox"
                      checked={
                        shareDispatchForm
                          .allowTemperature
                      }
                      onChange={
                        (event) =>
                          setShareDispatchForm(
                            (current) => ({
                              ...current,
                              allowTemperature:
                                event.target.checked
                            })
                          )
                      }
                    />
                    <i className="toggle" />
                  </label>

                  <label className="toggle-row">
                    <span>
                      <strong>Driver information</strong>
                      <small>Name, phone and license</small>
                    </span>
                    <input
                      type="checkbox"
                      checked={
                        shareDispatchForm
                          .allowDriverInfo
                      }
                      onChange={
                        (event) =>
                          setShareDispatchForm(
                            (current) => ({
                              ...current,
                              allowDriverInfo:
                                event.target.checked
                            })
                          )
                      }
                    />
                    <i className="toggle" />
                  </label>

                  <label className="toggle-row">
                    <span>
                      <strong>ETA / schedule</strong>
                      <small>Pickup and delivery schedule</small>
                    </span>
                    <input
                      type="checkbox"
                      checked={
                        shareDispatchForm
                          .allowEta
                      }
                      onChange={
                        (event) =>
                          setShareDispatchForm(
                            (current) => ({
                              ...current,
                              allowEta:
                                event.target.checked
                            })
                          )
                      }
                    />
                    <i className="toggle" />
                  </label>
                </div>

                {
                  shareDispatchError && (
                    <div className="rename-error">
                      {
                        shareDispatchError
                      }
                    </div>
                  )
                }

                {
                  shareExisting.length > 0 && (
                    <div className="share-existing">
                      <strong>
                        Shared links
                      </strong>

                      {
                        shareExisting.map(
                          (share) => (
                            <div
                              key={share.id}
                              className={
                                share.revokedAt
                                  ? 'share-existing-row revoked'
                                  : 'share-existing-row'
                              }
                            >
                              <div>
                                <strong>
                                  {
                                    share.customerName ||
                                    share.customerEmail
                                  }
                                </strong>
                                <small>
                                  {
                                    share.customerEmail
                                  }
                                  {' · '}
                                  {
                                    share.revokedAt
                                      ? 'Revoked'
                                      : share.expiresAt
                                        ? `Expires ${new Date(
                                            share.expiresAt
                                          ).toLocaleDateString()}`
                                        : 'No expiration'
                                  }
                                </small>
                                <small>
                                  Shared: {
                                    [
                                      share.allowLocation ? 'Location' : null,
                                      share.allowTemperature ? 'Temperature' : null,
                                      share.allowDriverInfo !== false ? 'Driver info' : null,
                                      share.allowEta ? 'ETA' : null
                                    ]
                                      .filter(Boolean)
                                      .join(' · ') || 'Basic load status only'
                                  }
                                </small>

                                {
                                  share.trackingUrl && (
                                    <small
                                      style={{
                                        display: 'block',
                                        maxWidth: 620,
                                        overflow: 'hidden',
                                        textOverflow: 'ellipsis',
                                        whiteSpace: 'nowrap',
                                        color: '#7dd3fc'
                                      }}
                                      title={share.trackingUrl}
                                    >
                                      {share.trackingUrl}
                                    </small>
                                  )
                                }
                              </div>

                              {
                                !share.revokedAt && (
                                  <div
                                    style={{
                                      display: 'flex',
                                      gap: 8,
                                      alignItems: 'center',
                                      flexWrap: 'wrap',
                                      justifyContent: 'flex-end'
                                    }}
                                  >
                                    {
                                      share.trackingUrl && (
                                        <>
                                          <button
                                            className="secondary-action"
                                            onClick={() => {
                                              navigator.clipboard
                                                ?.writeText(
                                                  share.trackingUrl || ''
                                                )
                                            }}
                                            type="button"
                                          >
                                            Copy Link
                                          </button>

                                          <button
                                            className="secondary-action"
                                            onClick={() => {
                                              if (share.trackingUrl) {
                                                window.open(
                                                  share.trackingUrl,
                                                  '_blank',
                                                  'noopener,noreferrer'
                                                )
                                              }
                                            }}
                                            type="button"
                                          >
                                            Open
                                          </button>
                                        </>
                                      )
                                    }

                                    <button
                                      className="secondary-action"
                                      onClick={() =>
                                        revokeDispatchShare(
                                          share.id
                                        )
                                      }
                                      type="button"
                                      disabled={
                                        shareDispatchSaving
                                      }
                                    >
                                      Revoke
                                    </button>
                                  </div>
                                )
                              }
                            </div>
                          )
                        )
                      }
                    </div>
                  )
                }
              </div>

              <div className="modal-actions">
                <button
                  className="secondary-action"
                  onClick={() =>
                    setShareDispatchOpen(
                      false
                    )
                  }
                  type="button"
                  disabled={
                    shareDispatchSaving
                  }
                >
                  Close
                </button>

                <button
                  className="primary-action"
                  onClick={
                    createDispatchShare
                  }
                  type="button"
                  disabled={
                    shareDispatchSaving
                  }
                >
                  {
                    shareDispatchSaving
                      ? 'Sharing...'
                      : 'Create & Email Link'
                  }
                </button>
              </div>
            </section>
          </div>
        )
      }

      {
        speedLimitOpen && (
          <div
            className="modal-backdrop"
            onMouseDown={() => {
              if (!speedAlertSaving) {
                setSpeedLimitOpen(false)
                setSpeedAlertError('')
                setSpeedAlertEmailDraft('')
              }
            }}
          >
            <section
              className="details-modal rename-modal speed-limit-modal"
              onMouseDown={(event) =>
                event.stopPropagation()
              }
            >
              <div className="modal-header">
                <div>
                  <span className="page-kicker">
                    Speed Monitoring
                  </span>

                  <h2>
                    {selectedAssetName}
                  </h2>

                  <small className="modal-device-id">
                    Device ID:{' '}
                    {
                      telemetry?.deviceId ||
                      selectedDeviceId
                    }
                  </small>
                </div>

                <button
                  className="modal-close"
                  onClick={() => {
                    setSpeedLimitOpen(false)
                    setSpeedAlertError('')
                    setSpeedAlertEmailDraft('')
                  }}
                  type="button"
                  disabled={speedAlertSaving}
                >
                  ×
                </button>
              </div>

              <div className="rename-form speed-limit-form">
                <label htmlFor="speed-limit-mph">
                  Speed limit (mph)
                </label>

                <input
                  id="speed-limit-mph"
                  type="number"
                  min="1"
                  max="150"
                  step="1"
                  value={speedLimitMph}
                  onChange={(event) =>
                    setSpeedLimitMph(
                      event.target.value
                    )
                  }
                  placeholder="Example: 65"
                  disabled={speedAlertSaving}
                />

                <label className="toggle-row">
                  <span>
                    Enable speed alerts
                  </span>

                  <input
                    type="checkbox"
                    checked={speedAlertsEnabled}
                    onChange={(event) =>
                      setSpeedAlertsEnabled(
                        event.target.checked
                      )
                    }
                    disabled={speedAlertSaving}
                  />

                  <i className="toggle" />
                </label>

                <div className="speed-recipient-section">
                  <label htmlFor="speed-alert-email">
                    Alert recipients
                  </label>

                  <div className="speed-recipient-add-row">
                    <input
                      id="speed-alert-email"
                      type="email"
                      value={speedAlertEmailDraft}
                      onChange={(event) =>
                        setSpeedAlertEmailDraft(
                          event.target.value
                        )
                      }
                      onKeyDown={(event) => {
                        if (
                          event.key === 'Enter' &&
                          !speedAlertSaving
                        ) {
                          event.preventDefault()
                          addSpeedAlertEmail()
                        }
                      }}
                      placeholder="dispatcher@company.com"
                      disabled={speedAlertSaving}
                    />

                    <button
                      className="secondary-action"
                      type="button"
                      onClick={addSpeedAlertEmail}
                      disabled={
                        speedAlertSaving ||
                        !speedAlertEmailDraft.trim()
                      }
                    >
                      Add email
                    </button>
                  </div>

                  {
                    speedAlertRecipientList.length > 0
                      ? (
                        <div className="speed-recipient-list">
                          {
                            speedAlertRecipientList.map(
                              (email) => (
                                <span
                                  className="speed-recipient-chip"
                                  key={email}
                                >
                                  <span>{email}</span>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      removeSpeedAlertEmail(
                                        email
                                      )
                                    }
                                    disabled={speedAlertSaving}
                                    aria-label={`Remove ${email}`}
                                  >
                                    ×
                                  </button>
                                </span>
                              )
                            )
                          }
                        </div>
                      )
                      : (
                        <div className="speed-recipient-empty">
                          No alert recipients added yet.
                        </div>
                      )
                  }
                </div>

                <small className="speed-limit-help">
                  Add as many recipient emails as needed. MAVTRACK sends an alert when the asset crosses above the configured speed limit. It will not send a new email on every GPS ping while the asset remains above that limit.
                </small>

                <div className="speed-limit-summary">
                  <div>
                    <span>Current speed</span>
                    <strong>
                      {speedMph.toFixed(1)} mph
                    </strong>
                  </div>

                  <div>
                    <span>Saved limit</span>
                    <strong>
                      {
                        selectedAsset?.speedLimitMph != null
                          ? `${Number(
                              selectedAsset.speedLimitMph
                            ).toFixed(0)} mph`
                          : 'Not configured'
                      }
                    </strong>
                  </div>

                  <div>
                    <span>Recipients</span>
                    <strong>
                      {speedAlertRecipientList.length}
                    </strong>
                  </div>
                </div>

                {
                  speedAlertError && (
                    <div className="rename-error">
                      {speedAlertError}
                    </div>
                  )
                }
              </div>

              <div className="modal-actions temperature-modal-actions">
                <button
                  className="danger-action"
                  onClick={() =>
                    void handleClearSpeedLimit()
                  }
                  type="button"
                  disabled={speedAlertSaving}
                >
                  {
                    speedAlertSaving
                      ? 'Removing...'
                      : 'Remove Limit'
                  }
                </button>

                <span className="modal-action-spacer" />

                <button
                  className="secondary-action"
                  onClick={() => {
                    setSpeedLimitOpen(false)
                    setSpeedAlertError('')
                    setSpeedAlertEmailDraft('')
                  }}
                  type="button"
                  disabled={speedAlertSaving}
                >
                  Cancel
                </button>

                <button
                  className="primary-action"
                  onClick={() =>
                    void handleSaveSpeedAlert()
                  }
                  type="button"
                  disabled={speedAlertSaving}
                >
                  {
                    speedAlertSaving
                      ? 'Saving...'
                      : 'Save Limit'
                  }
                </button>
              </div>
            </section>
          </div>
        )
      }

      {
        temperatureLimitsOpen && (
          <div
            className="modal-backdrop"
            onMouseDown={() => {
              if (
                !temperatureLimitsSaving
              ) {
                setTemperatureLimitsOpen(
                  false
                )
                setTemperatureLimitsError(
                  ''
                )
              }
            }}
          >
            <section
              className="details-modal rename-modal"
              onMouseDown={
                (event) =>
                  event.stopPropagation()
              }
            >
              <div className="modal-header">
                <div>
                  <span className="page-kicker">
                    {
                      selectedActiveDispatch &&
                      dispatchHasTemperatureLimits
                        ? 'Temperature Monitor · Dispatch Synced'
                        : 'Temperature Monitor'
                    }
                  </span>

                  <h2>
                    {
                      selectedAssetName
                    }
                  </h2>

                  <small className="modal-device-id">
                    Device ID:{' '}
                    {
                      telemetry?.deviceId ||
                      selectedDeviceId
                    }
                  </small>
                </div>

                <button
                  className="modal-close"
                  onClick={() => {
                    setTemperatureLimitsOpen(
                      false
                    )
                    setTemperatureLimitsError(
                      ''
                    )
                  }}
                  type="button"
                  disabled={
                    temperatureLimitsSaving
                  }
                >
                  ×
                </button>
              </div>

              <div className="rename-form">
                <label
                  htmlFor="temperature-min-f"
                >
                  Minimum temperature (°F)
                </label>

                <input
                  id="temperature-min-f"
                  type="number"
                  step="0.1"
                  value={
                    temperatureMinF
                  }
                  onChange={
                    (event) =>
                      setTemperatureMinF(
                        event.target.value
                      )
                  }
                  placeholder="Example: 34"
                  disabled={
                    temperatureLimitsSaving
                  }
                />

                <label
                  htmlFor="temperature-max-f"
                >
                  Maximum temperature (°F)
                </label>

                <input
                  id="temperature-max-f"
                  type="number"
                  step="0.1"
                  value={
                    temperatureMaxF
                  }
                  onChange={
                    (event) =>
                      setTemperatureMaxF(
                        event.target.value
                      )
                  }
                  placeholder="Example: 40"
                  disabled={
                    temperatureLimitsSaving
                  }
                />

                <label className="toggle-row">
                  <span>
                    Enable temperature alerts
                  </span>

                  <input
                    type="checkbox"
                    checked={
                      temperatureAlertsEnabled
                    }
                    onChange={
                      (event) =>
                        setTemperatureAlertsEnabled(
                          event.target.checked
                        )
                    }
                    disabled={
                      temperatureLimitsSaving
                    }
                  />

                  <i className="toggle" />
                </label>

                <label
                  htmlFor="temperature-alert-email"
                >
                  Notification email
                </label>

                <input
                  id="temperature-alert-email"
                  type="email"
                  value={
                    temperatureAlertEmail
                  }
                  onChange={
                    (event) =>
                      setTemperatureAlertEmail(
                        event.target.value
                      )
                  }
                  placeholder="dispatcher@company.com"
                  disabled={
                    temperatureLimitsSaving
                  }
                />

                <small className="temperature-email-help">
                  MAVTRACK sends an email when temperature leaves the configured range and another when it returns to normal. Active shared-load customers can also receive load temperature alerts.
                </small>

                {
                  selectedActiveDispatch &&
                  dispatchHasTemperatureLimits && (
                    <div className="temperature-limit-source">
                      <strong>
                        Active Dispatch Limits
                      </strong>

                      <span>
                        {
                          selectedActiveDispatch
                            .loadNumber
                        }
                        {' · '}
                        {
                          selectedActiveDispatch
                            .temperatureMinC != null
                            ? `${celsiusToFahrenheit(
                                Number(
                                  selectedActiveDispatch.temperatureMinC
                                )
                              ).toFixed(1)}°F min`
                            : 'No minimum'
                        }
                        {' · '}
                        {
                          selectedActiveDispatch
                            .temperatureMaxC != null
                            ? `${celsiusToFahrenheit(
                                Number(
                                  selectedActiveDispatch.temperatureMaxC
                                )
                              ).toFixed(1)}°F max`
                            : 'No maximum'
                        }
                      </span>

                      <small>
                        These dispatch limits are currently applied to this asset. Saving here copies the displayed values into the asset limits; removing asset limits does not remove the active dispatch limits.
                      </small>
                    </div>
                  )
                }

                <div className="rename-help">
                  <span>
                    MAVTRACK stores limits internally in Celsius and displays them here in Fahrenheit.
                  </span>
                </div>

                {
                  temperatureLimitsError && (
                    <div className="rename-error">
                      {
                        temperatureLimitsError
                      }
                    </div>
                  )
                }
              </div>

              <div className="modal-actions temperature-modal-actions">
                <button
                  className="danger-action"
                  onClick={handleClearTemperatureLimits}
                  type="button"
                  disabled={temperatureLimitsSaving}
                >
                  {
                    temperatureLimitsSaving
                      ? 'Removing...'
                      : 'Remove Limits'
                  }
                </button>

                <span className="modal-action-spacer" />

                <button
                  className="secondary-action"
                  onClick={() => {
                    setTemperatureLimitsOpen(
                      false
                    )
                    setTemperatureLimitsError(
                      ''
                    )
                  }}
                  type="button"
                  disabled={
                    temperatureLimitsSaving
                  }
                >
                  Cancel
                </button>

                <button
                  className="primary-action"
                  onClick={
                    handleSaveTemperatureLimits
                  }
                  type="button"
                  disabled={
                    temperatureLimitsSaving
                  }
                >
                  {
                    temperatureLimitsSaving
                      ? 'Saving...'
                      : 'Save Limits'
                  }
                </button>
              </div>
            </section>
          </div>
        )
      }

    </div>
  )
}

export default App
