import { useState } from 'react';
import useSWR from 'swr';
import { storiesApi } from '../lib/api';
import { Card } from '../components/ui/Card';
import { Badge } from '../components/ui/Badge';
import { LoadingSkeleton } from '../components/ui/LoadingSkeleton';

interface StoryUpdate {
  id: string;
  bodyText: string;
  voiceUrl: string | null;
  photoUrl: string | null;
  authorId: string;
  publishedAt: string;
}

interface Story {
  id: string;
  slug: string;
  centralQuestion: string;
  status: string;
  locationName: string;
  category: string;
  followerCount: number;
  consentDocUrl: string | null;
  publishedAt: string;
  updates: StoryUpdate[];
}

const CATEGORY_COLORS: Record<string, 'green' | 'orange' | 'blue' | 'default'> = {
  agriculture: 'green',
  craft: 'orange',
  education: 'blue',
  livelihood: 'green',
  default: 'default',
};

// Persist follows in localStorage (replaced by JWT in production)
const FOLLOWS_KEY = 'followed_stories';
function getFollows(): string[] {
  try { return JSON.parse(localStorage.getItem(FOLLOWS_KEY) ?? '[]'); } catch { return []; }
}
function saveFollows(ids: string[]) {
  localStorage.setItem(FOLLOWS_KEY, JSON.stringify(ids));
}
// Stable guest userId from localStorage
function getGuestUserId(): string {
  let id = localStorage.getItem('guest_user_id');
  if (!id) {
    id = crypto.randomUUID();
    localStorage.setItem('guest_user_id', id);
  }
  return id;
}

function formatDate(dateStr: string): string {
  return new Date(dateStr).toLocaleDateString('en-IN', {
    day: 'numeric', month: 'long', year: 'numeric',
  });
}

export function StoryDetailPage({ slug }: { slug: string }) {
  const [following, setFollowing] = useState(() => getFollows().includes(slug));
  const [followLoading, setFollowLoading] = useState(false);

  const { data, isLoading, error } = useSWR(
    slug ? `story-${slug}` : null,
    () => storiesApi.get(slug),
    { revalidateOnFocus: false },
  );

  const story = data?.data as Story | undefined;

  const handleFollowToggle = async () => {
    if (!story) return;
    const userId = getGuestUserId();
    setFollowLoading(true);
    try {
      if (following) {
        await storiesApi.unfollow(story.id, userId);
        const updated = getFollows().filter((s) => s !== slug);
        saveFollows(updated);
        setFollowing(false);
      } else {
        await storiesApi.follow(story.id, userId);
        saveFollows([...getFollows(), slug]);
        setFollowing(true);
      }
    } catch {
      // ignore
    } finally {
      setFollowLoading(false);
    }
  };

  if (isLoading) {
    return (
      <div className="max-w-2xl">
        <LoadingSkeleton shape="card" count={4} />
      </div>
    );
  }

  if (error || !story) {
    return (
      <div className="max-w-lg mx-auto px-4 py-8 text-center">
        <p className="text-gray-500 text-sm mb-4">Story not found.</p>
        <a href="/stories" className="text-orange-600 font-medium text-sm">← Back to Stories</a>
      </div>
    );
  }

  return (
    <div className="max-w-2xl">
      {/* Back nav */}
      <a href="/stories" className="text-xs text-gray-500 hover:text-orange-600 mb-3 inline-block">
        ← Living Stories
      </a>

      {/* Story header */}
      <div className="mb-4">
        <div className="flex items-center gap-2 mb-2">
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
        <h1 className="text-xl font-bold text-gray-900 leading-snug mb-2">
          {story.centralQuestion}
        </h1>
        <div className="flex items-center justify-between">
          <p className="text-xs text-gray-500">
            {story.locationName} · Published {formatDate(story.publishedAt)}
          </p>
          <button
            onClick={handleFollowToggle}
            disabled={followLoading}
            className={`text-sm font-medium px-4 py-1.5 rounded-full border transition-colors ${
              following
                ? 'bg-orange-500 text-white border-orange-500'
                : 'bg-white text-orange-600 border-orange-400 hover:bg-orange-50'
            }`}
          >
            {followLoading ? '...' : following ? 'Following' : 'Follow'}
          </button>
        </div>
        <p className="text-xs text-gray-400 mt-1">
          {story.followerCount.toLocaleString('en-IN')} people following this story
        </p>
      </div>

      {/* Updates timeline */}
      <div>
        <h2 className="text-sm font-semibold text-gray-600 uppercase tracking-wide mb-3">
          Updates ({story.updates.length})
        </h2>

        {story.updates.length === 0 && (
          <Card>
            <p className="text-sm text-gray-500 text-center py-2">No updates yet.</p>
          </Card>
        )}

        <div className="relative">
          {/* Timeline line */}
          {story.updates.length > 1 && (
            <div className="absolute left-3 top-4 bottom-4 w-0.5 bg-orange-100" />
          )}

          <div className="space-y-4">
            {story.updates.map((update, i) => (
              <div key={update.id} className="flex gap-3">
                {/* Timeline dot */}
                <div className="flex-shrink-0 mt-1">
                  <div className={`w-6 h-6 rounded-full border-2 flex items-center justify-center text-xs font-bold ${
                    i === 0 ? 'bg-orange-500 border-orange-500 text-white' : 'bg-white border-orange-200 text-gray-400'
                  }`}>
                    {story.updates.length - i}
                  </div>
                </div>

                <div className="flex-1 min-w-0 pb-1">
                  <p className="text-xs text-gray-400 mb-1">{formatDate(update.publishedAt)}</p>
                  <p className="text-sm text-gray-800 leading-relaxed">{update.bodyText}</p>

                  {update.photoUrl && (
                    <img
                      src={update.photoUrl}
                      alt="Story photo"
                      className="mt-2 rounded-lg w-full max-h-48 object-cover"
                      loading="lazy"
                    />
                  )}

                  {update.voiceUrl && (
                    <audio
                      controls
                      src={update.voiceUrl}
                      className="mt-2 w-full h-8"
                      aria-label="Voice version of update"
                    />
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
