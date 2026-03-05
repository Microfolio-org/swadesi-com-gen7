import { useState } from 'react';
import useSWR from 'swr';
import { mandiApi } from '../lib/api';
import { Card } from '../components/ui/Card';
import { LoadingSkeleton } from '../components/ui/LoadingSkeleton';
import { EmptyState } from '../components/ui/EmptyState';

interface MandiPrice {
  id: string;
  mandiName: string;
  district: string;
  state: string;
  commodity: string;
  variety: string;
  modalPrice: number;
  minPrice: number;
  maxPrice: number;
  priceDate: string;
  fetchedAt: string;
}

export function MandiPage() {
  const [location, setLocation] = useState<{ lat: number; lng: number } | null>(null);
  const [geoEnabled, setGeoEnabled] = useState(false);
  const [selectedCommodity, setSelectedCommodity] = useState<string>('');
  const [sortBy, setSortBy] = useState<'distance' | 'price_high' | 'price_low'>('price_high');

  const requestLocation = () => {
    navigator.geolocation?.getCurrentPosition(
      (pos) => {
        setLocation({ lat: pos.coords.latitude, lng: pos.coords.longitude });
        setGeoEnabled(true);
      },
      () => setGeoEnabled(false),
    );
  };

  const { data: commoditiesData } = useSWR('commodities', () => mandiApi.getCommodities());
  const commodities = commoditiesData?.data ?? [];

  const { data, error, isLoading } = useSWR(
    ['mandi-full', location?.lat, location?.lng, selectedCommodity],
    () => mandiApi.getPrices({
      ...(geoEnabled && location ? { lat: location.lat, lng: location.lng, radius_km: 150 } : {}),
      commodity: selectedCommodity || undefined,
    }),
    { revalidateOnFocus: false },
  );

  const prices = (data?.data ?? []) as MandiPrice[];

  const sorted = [...prices].sort((a, b) => {
    if (sortBy === 'price_high') return b.modalPrice - a.modalPrice;
    if (sortBy === 'price_low') return a.modalPrice - b.modalPrice;
    return 0; // distance sort handled server-side
  });

  return (
    <div className="w-full">
      <h1 className="text-xl font-bold text-gray-900 mb-4">Mandi Prices</h1>

      {/* Filters */}
      <div className="flex gap-2 mb-4 overflow-x-auto pb-1">
        <select
          value={selectedCommodity}
          onChange={(e) => setSelectedCommodity(e.target.value)}
          className="flex-1 min-w-0 text-sm border border-gray-200 rounded-lg px-3 py-2 bg-white"
          aria-label="Filter by commodity"
        >
          <option value="">All commodities</option>
          {(commodities as string[]).map((c) => (
            <option key={c} value={c}>{c}</option>
          ))}
        </select>

        <select
          value={sortBy}
          onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
          className="flex-shrink-0 text-sm border border-gray-200 rounded-lg px-3 py-2 bg-white"
          aria-label="Sort by"
        >
          <option value="price_high">Price: high to low</option>
          <option value="price_low">Price: low to high</option>
          <option value="distance">Nearest first</option>
        </select>

        <button
          onClick={requestLocation}
          className={`flex-shrink-0 text-sm rounded-lg px-3 py-2 border ${
            geoEnabled
              ? 'bg-orange-50 border-orange-300 text-orange-700'
              : 'bg-white border-gray-200 text-gray-600'
          }`}
          title={geoEnabled ? 'Filtering by your location' : 'Show prices near me'}
        >
          📍
        </button>
      </div>

      {/* Results */}
      {isLoading && <LoadingSkeleton shape="card" count={6} />}

      {!isLoading && error && (
        <Card>
          <p className="text-sm text-amber-700">
            ⚠️ Could not fetch live prices. Showing last available data.
          </p>
        </Card>
      )}

      {!isLoading && sorted.length === 0 && (
        <EmptyState
          title="No prices found"
          body="Try expanding your search radius or selecting a different commodity."
        />
      )}

      {!isLoading && sorted.length > 0 && (
        <>
          {data?.fromCache && (
            <div className="text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2 mb-3">
              Showing cached prices · Last updated {data.fetchedAt ? new Date(data.fetchedAt).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }) : 'earlier today'}
            </div>
          )}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {sorted.map((price) => (
              <Card key={price.id} hover accent="orange">
                <div className="flex justify-between items-start">
                  <div className="flex-1 min-w-0">
                    <div className="font-semibold text-sm text-gray-800">{price.mandiName}</div>
                    <div className="text-xs text-gray-500">{price.district}, {price.state}</div>
                    <div className="text-xs text-gray-600 mt-0.5">{price.commodity} · {price.variety}</div>
                  </div>
                  <div className="text-right shrink-0 ml-3">
                    <div className="text-xl font-bold text-orange-600">₹{price.modalPrice.toLocaleString('en-IN')}</div>
                    <div className="text-xs text-gray-400">per quintal</div>
                    <div className="text-xs text-gray-400">
                      ₹{price.minPrice}–{price.maxPrice}
                    </div>
                  </div>
                </div>
              </Card>
            ))}
          </div>
          <p className="text-xs text-gray-400 text-center mt-4">
            {sorted.length} prices · {data?.priceDate}
          </p>
        </>
      )}
    </div>
  );
}
