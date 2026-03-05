import { useState } from 'react';
import useSWR from 'swr';
import { storiesApi } from '../lib/api';
import { Card } from '../components/ui/Card';
import { Badge } from '../components/ui/Badge';
import { LoadingSkeleton } from '../components/ui/LoadingSkeleton';
import { EmptyState } from '../components/ui/EmptyState';

interface StoryListItem {
  id: string;
  slug: string;
  centralQuestion: string;
  status: string;
  locationName: string;
  category: string;
  followerCount: number;
  publishedAt: string;
  updates: Array<{ publishedAt: string; bodyText: string }>;
}

const CATEGORIES = ['', 'agriculture', 'craft', 'education', 'livelihood', 'diaspora', 'knowledge', 'other'];
const CATEGORY_LABELS: Record<string, string> = {
  '': 'All',
  agriculture: 'Agriculture',
  craft: 'Craft',
  education: 'Education',
  livelihood: 'Livelihood',
  diaspora: 'Diaspora',
  knowledge: 'Knowledge',
  other: 'Other',
};
const CATEGORY_COLORS: Record<string, 'green' | 'orange' | 'blue' | 'default'> = {
  agriculture: 'green',
  craft: 'orange',
  education: 'blue',
  livelihood: 'green',
  default: 'default',
};

function timeAgo(dateStr: string): string {
  const diff = Date.now() - new Date(dateStr).getTime();
  const days = Math.floor(diff / 86400000);
  if (days === 0) return 'Today';
  if (days === 1) return 'Yesterday';
  if (days < 30) return `${days}d ago`;
  return new Date(dateStr).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
}

export function StoriesPage() {
  const [category, setCategory] = useState('');

  const { data, isLoading } = useSWR(
    ['stories', category],
    () => storiesApi.list({ category: category || undefined, page: 1 }),
    { revalidateOnFocus: false },
  );

  const stories = (data?.data ?? []) as StoryListItem[];

  return (
    <div className="w-full">
      <h1 className="text-xl font-bold text-gray-900 mb-4">Living Stories</h1>

      {/* Category filter */}
      <div className="flex gap-2 overflow-x-auto pb-2 mb-4 scrollbar-hide">
        {CATEGORIES.map((cat) => (
          <button
            key={cat}
            onClick={() => setCategory(cat)}
            className={`flex-shrink-0 text-xs px-3 py-1.5 rounded-full border font-medium transition-colors ${
              category === cat
                ? 'bg-orange-500 text-white border-orange-500'
                : 'bg-white text-gray-600 border-gray-200 hover:border-orange-300'
            }`}
          >
            {CATEGORY_LABELS[cat]}
          </button>
        ))}
      </div>

      {isLoading && <LoadingSkeleton shape="card" count={5} />}

      {!isLoading && stories.length === 0 && (
        <EmptyState
          title="No stories yet"
          body="The first Living Stories are being prepared. Check back soon."
        />
      )}

      {!isLoading && stories.length > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {stories.map((story) => {
            const latestUpdate = story.updates?.[0];
            return (
              <Card
                key={story.id}
                hover
                accent="none"
                onClick={() => { window.location.href = `/stories/${story.slug}`; }}
              >
                <div className="flex items-start justify-between gap-2 mb-2">
                  <Badge
                    label={story.category}
                    color={CATEGORY_COLORS[story.category] ?? 'default'}
                  />
                  <Badge
                    label={story.status.replace(/_/g, ' ')}
                    color={story.status === 'ongoing' ? 'green' : 'default'}
                    variant="outline"
                  />
                </div>
                <p className="text-sm font-medium text-gray-800 leading-snug mb-1">
                  {story.centralQuestion}
                </p>
                {latestUpdate && (
                  <p className="text-xs text-gray-500 line-clamp-2 mb-2">
                    {latestUpdate.bodyText}
                  </p>
                )}
                <div className="flex items-center justify-between text-xs text-gray-400">
                  <span>{story.locationName}</span>
                  <div className="flex items-center gap-2">
                    <span>{story.followerCount.toLocaleString('en-IN')} following</span>
                    {latestUpdate && <span>{timeAgo(latestUpdate.publishedAt)}</span>}
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {!isLoading && data?.total !== undefined && data.total > stories.length && (
        <p className="text-xs text-gray-400 text-center mt-4">
          Showing {stories.length} of {data.total} stories
        </p>
      )}
    </div>
  );
}
