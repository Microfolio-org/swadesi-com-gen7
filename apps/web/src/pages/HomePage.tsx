import useSWR from 'swr';
import { Card } from '../components/ui/Card';
import { LoadingSkeleton } from '../components/ui/LoadingSkeleton';
import { EmptyState } from '../components/ui/EmptyState';
import { Badge } from '../components/ui/Badge';
import { mandiApi, storiesApi } from '../lib/api';

// ─── Mandi Price Widget ───────────────────────────────────────────────────────

function MandiWidget() {
  const { data, error, isLoading } = useSWR(
    'mandi-widget',
    () => mandiApi.getPrices({}),
    { revalidateOnFocus: false },
  );

  if (isLoading) return <LoadingSkeleton shape="card" count={3} />;

  const prices = (data?.data ?? []) as Array<{
    mandiName: string;
    district: string;
    commodity: string;
    modalPrice: number;
    priceDate: string;
  }>;

  if (error || prices.length === 0) {
    return (
      <Card accent="orange">
        <p className="text-sm text-gray-500">
          {error ? '⚠️ Could not load prices' : 'No prices available for your area today.'}
        </p>
      </Card>
    );
  }

  return (
    <div className="space-y-2">
      {prices.slice(0, 3).map((p, i) => (
        <Card key={i} hover accent="orange">
          <div className="flex justify-between items-start">
            <div>
              <div className="font-semibold text-sm text-gray-800">{p.mandiName}</div>
              <div className="text-xs text-gray-500">{p.district} · {p.commodity}</div>
            </div>
            <div className="text-right">
              <div className="text-lg font-bold text-orange-600">₹{p.modalPrice}</div>
              <div className="text-xs text-gray-400">per quintal</div>
            </div>
          </div>
        </Card>
      ))}
      <p className="text-xs text-gray-400 text-center">
        {data?.fromCache ? 'Cached prices' : 'Live prices'} · {data?.priceDate}
      </p>
    </div>
  );
}

// ─── Stories Feed ─────────────────────────────────────────────────────────────

function StoriesFeed() {
  const { data, isLoading } = useSWR('stories-home', () => storiesApi.list({ page: 1 }));

  if (isLoading) return <LoadingSkeleton shape="card" count={4} />;

  const stories = (data?.data ?? []) as Array<{
    id: string;
    slug: string;
    centralQuestion: string;
    category: string;
    locationName: string;
    followerCount: number;
    status: string;
  }>;

  if (stories.length === 0) {
    return (
      <EmptyState
        title="No stories yet"
        body="The first Living Stories are being prepared. Check back soon."
      />
    );
  }

  const categoryColors: Record<string, 'orange' | 'green' | 'blue'> = {
    agriculture: 'green',
    craft: 'orange',
    education: 'blue',
  };

  return (
    <div className="space-y-3">
      {stories.map((story) => (
        <Card key={story.id} hover accent="none" onClick={() => window.location.href = `/stories/${story.slug}`}>
          <div className="flex items-start justify-between gap-2">
            <div className="flex-1 min-w-0">
              <Badge
                label={story.category}
                color={categoryColors[story.category] ?? 'default'}
                className="mb-1.5"
              />
              <p className="text-sm font-medium text-gray-800 leading-snug">{story.centralQuestion}</p>
              <p className="text-xs text-gray-500 mt-1">{story.locationName} · {story.followerCount.toLocaleString('en-IN')} following</p>
            </div>
            <Badge
              label={story.status.replace('_', ' ')}
              color={story.status === 'ongoing' ? 'green' : 'default'}
              variant="outline"
              className="shrink-0"
            />
          </div>
        </Card>
      ))}
    </div>
  );
}

// ─── Home Page ────────────────────────────────────────────────────────────────

export function HomePage() {
  return (
    <div className="w-full">
      <div className="md:grid md:grid-cols-2 lg:grid-cols-3 md:gap-8">
        {/* Mandi Prices Section */}
        <section className="mb-6 md:mb-0 lg:col-span-2">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-base font-bold text-gray-900">Mandi Prices</h2>
            <a href="/mandi" className="text-xs text-orange-600 font-medium">See all →</a>
          </div>
          <MandiWidget />
        </section>

        {/* Living Stories Section */}
        <section>
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-base font-bold text-gray-900">Living Stories</h2>
            <a href="/stories" className="text-xs text-orange-600 font-medium">See all →</a>
          </div>
          <StoriesFeed />
        </section>
      </div>
    </div>
  );
}
