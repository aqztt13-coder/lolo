import { useState } from 'react';
import {
  APIProvider,
  AdvancedMarker,
  InfoWindow,
  Map as GoogleMap,
  Pin,
} from '@vis.gl/react-google-maps';
import { ExternalLink, MapPin, Navigation, Phone } from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';

interface ClinicLocationMapProps {
  clinicName: string;
  address: string;
  phone: string;
  lat: number;
  lng: number;
  heightClass?: string;
}

export function ClinicLocationMap({
  clinicName,
  address,
  phone,
  lat,
  lng,
  heightClass = 'h-60',
}: ClinicLocationMapProps) {
  const [infoOpen, setInfoOpen] = useState(true);
  const { t, language } = useI18n();
  const apiKey = import.meta.env.VITE_GOOGLE_MAPS_API_KEY || '';

  const position = { lat, lng };
  const directionsUrl = `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(
    `${lat},${lng}`
  )}&travelmode=driving`;

  return (
    <div className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden">
      <div className="px-4 py-3.5 border-b border-slate-100 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <div className="w-8 h-8 rounded-xl bg-teal-50 text-[#25A4C0] flex items-center justify-center shrink-0">
            <MapPin className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <h3 className="text-sm font-extrabold text-slate-800 truncate">
              {t.clinicLocationTitle}
            </h3>
            <p className="text-[11px] text-slate-500 truncate">{address}</p>
          </div>
        </div>
      </div>

      <div className={`relative w-full ${heightClass} bg-slate-100`}>
        {apiKey ? (
          <APIProvider
            apiKey={apiKey}
            libraries={['marker']}
            language={language}
            region="IQ"
          >
            <GoogleMap
              defaultCenter={position}
              defaultZoom={15}
              mapId="DEMO_MAP_ID"
              gestureHandling="greedy"
              disableDefaultUI={false}
              streetViewControl={false}
              mapTypeControl={false}
              fullscreenControl={false}
              internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
              className="w-full h-full"
            >
              <AdvancedMarker
                position={position}
                title={clinicName}
                onClick={() => setInfoOpen((prev) => !prev)}
              >
                <Pin
                  background="#25A4C0"
                  glyphColor="#FFFFFF"
                  borderColor="#1A7F96"
                />
              </AdvancedMarker>

              {infoOpen && (
                <InfoWindow
                  position={position}
                  onCloseClick={() => setInfoOpen(false)}
                >
                  <div className="p-1 text-right max-w-[210px]" dir="rtl">
                    <p className="text-xs font-extrabold text-slate-900 mb-0.5">
                      {clinicName}
                    </p>
                    <p className="text-[11px] text-slate-600 leading-snug mb-1.5">
                      {address}
                    </p>
                    <p className="text-[11px] font-bold text-[#1A7F96]" dir="ltr">
                      {phone}
                    </p>
                  </div>
                </InfoWindow>
              )}
            </GoogleMap>
          </APIProvider>
        ) : (
          <div className="w-full h-full flex flex-col items-center justify-center p-5 text-center bg-gradient-to-br from-teal-50 to-slate-100">
            <MapPin className="w-8 h-8 text-[#25A4C0] mb-2" />
            <p className="text-xs font-bold text-slate-700">{clinicName}</p>
            <p className="text-[11px] text-slate-500 mt-1">{address}</p>
          </div>
        )}
      </div>

      <div className="p-3.5 bg-slate-50/70 flex flex-wrap items-center justify-between gap-2.5">
        <a
          href={`tel:${phone.replace(/\s+/g, '')}`}
          className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-700 hover:text-[#1A7F96] transition-colors"
        >
          <Phone className="w-3.5 h-3.5 text-[#25A4C0]" />
          <span dir="ltr">{phone}</span>
        </a>

        <a
          href={directionsUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-gradient-to-l from-[#1A7F96] to-[#25A4C0] text-white text-xs font-bold shadow-xs hover:opacity-95 transition-opacity"
        >
          <Navigation className="w-3.5 h-3.5" />
          <span>{t.directionsCta}</span>
          <ExternalLink className="w-3 h-3 opacity-80" />
        </a>
      </div>
    </div>
  );
}
