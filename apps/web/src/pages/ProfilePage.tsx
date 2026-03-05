import useSWR from 'swr';
import { profilesApi } from '../lib/api';
import { Card } from '../components/ui/Card';
import { Badge } from '../components/ui/Badge';
import { LoadingSkeleton } from '../components/ui/LoadingSkeleton';

interface TimelineEntry {
  id: string;
  entryDate: string;
  title: string;
  body: string;
  isCurrent: boolean;
}

interface KnowledgeTag {
  id: string;
  tag: string;
  tagType: string;
  featured: boolean;
  addedBy: string;
}

interface Profile {
  id: string;
  userId: string;
  displayName: string;
  livelihoodTitle: string;
  locationName: string;
  languages: string[];
  bioText: string | null;
  bioVoiceUrl: string | null;
  yogdanScore: number;
  verified: boolean;
  verifiedAt: string | null;
  createdAt: string;
  timelineEntries: TimelineEntry[];
  knowledgeTags: KnowledgeTag[];
}

const TAG_TYPE_COLORS: Record<string, 'green' | 'orange' | 'blue' | 'default'> = {
  skill: 'blue',
  craft: 'orange',
  knowledge: 'green',
  language: 'default',
  other: 'default',
};

function ScoreBadge({ score }: { score: number }) {
  const tier = score >= 500 ? { label: 'Visheshagya', color: 'bg-purple-100 text-purple-800' }
    : score >= 200 ? { label: 'Nishnat', color: 'bg-orange-100 text-orange-800' }
    : score >= 100 ? { label: 'Karyakar', color: 'bg-blue-100 text-blue-800' }
    : { label: 'Naya', color: 'bg-gray-100 text-gray-600' };

  return (
    <span className={`inline-flex items-center gap-1 text-xs font-semibold px-2 py-0.5 rounded-full ${tier.color}`}>
      ◆ {score} · {tier.label}
    </span>
  );
}

export function ProfilePage({ userId }: { userId: string }) {
  const { data, isLoading, error } = useSWR(
    userId ? `profile-${userId}` : null,
    () => profilesApi.get(userId),
    { revalidateOnFocus: false },
  );

  const profile = data?.data as Profile | undefined;

  if (isLoading) {
    return (
      <div>
        <LoadingSkeleton shape="card" count={3} />
      </div>
    );
  }

  if (error || !profile) {
    return (
      <div className="text-center py-12">
        <p className="text-gray-500 text-sm mb-4">Profile not found.</p>
        <a href="/profiles" className="text-orange-600 font-medium text-sm">← Browse profiles</a>
      </div>
    );
  }

  const currentEntry = profile.timelineEntries.find((e) => e.isCurrent);
  const featuredTags = profile.knowledgeTags.filter((t) => t.featured);
  const otherTags = profile.knowledgeTags.filter((t) => !t.featured);

  return (
    <div className="max-w-2xl">
      {/* Profile header */}
      <Card className="mb-4">
        <div className="flex items-start gap-4">
          {/* Avatar */}
          <div className="h-16 w-16 rounded-full bg-gradient-to-br from-orange-400 to-green-500 flex items-center justify-center flex-shrink-0">
            <span className="text-white text-2xl font-bold">
              {profile.displayName.charAt(0).toUpperCase()}
            </span>
          </div>

          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h1 className="text-xl font-bold text-gray-900">{profile.displayName}</h1>
              {profile.verified && (
                <span className="text-blue-600 text-sm" title="Aadhaar verified">✓</span>
              )}
            </div>
            <p className="text-sm text-gray-700 font-medium">{profile.livelihoodTitle}</p>
            <p className="text-xs text-gray-500 mt-0.5">{profile.locationName}</p>
            <div className="mt-2">
              <ScoreBadge score={profile.yogdanScore} />
            </div>
          </div>
        </div>

        {profile.bioText && (
          <p className="mt-3 text-sm text-gray-700 leading-relaxed border-t border-gray-100 pt-3">
            {profile.bioText}
          </p>
        )}

        {profile.bioVoiceUrl && (
          <audio controls src={profile.bioVoiceUrl} className="mt-3 w-full h-8" aria-label="Bio voice recording" />
        )}

        <div className="mt-3 flex flex-wrap gap-1.5">
          {profile.languages.map((lang) => (
            <span key={lang} className="text-xs bg-gray-100 text-gray-600 px-2 py-0.5 rounded-full">
              {lang}
            </span>
          ))}
        </div>
      </Card>

      {/* Current work */}
      {currentEntry && (
        <div className="mb-4">
          <h2 className="text-sm font-semibold text-gray-500 uppercase tracking-wide mb-2">Currently</h2>
          <Card accent="orange">
            <p className="text-sm font-semibold text-gray-800">{currentEntry.title}</p>
            <p className="text-sm text-gray-600 mt-1">{currentEntry.body}</p>
          </Card>
        </div>
      )}

      {/* Featured knowledge tags */}
      {featuredTags.length > 0 && (
        <div className="mb-4">
          <h2 className="text-sm font-semibold text-gray-500 uppercase tracking-wide mb-2">Known for</h2>
          <div className="flex flex-wrap gap-2">
            {featuredTags.map((tag) => (
              <span
                key={tag.id}
                className="inline-flex items-center gap-1 text-sm font-medium bg-orange-50 text-orange-800 border border-orange-200 px-3 py-1 rounded-full"
              >
                {tag.addedBy === 'community_vouched' && <span title="Community vouched">★</span>}
                {tag.tag}
              </span>
            ))}
          </div>
        </div>
      )}

      {/* Timeline */}
      {profile.timelineEntries.length > 0 && (
        <div className="mb-4">
          <h2 className="text-sm font-semibold text-gray-500 uppercase tracking-wide mb-3">
            Journey ({profile.timelineEntries.length})
          </h2>
          <div className="space-y-3">
            {profile.timelineEntries.map((entry) => (
              <Card key={entry.id}>
                <div className="flex items-start gap-3">
                  <div className="flex-shrink-0 text-xs text-gray-400 w-16 pt-0.5 text-right">
                    {entry.entryDate.slice(0, 7)}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <p className="text-sm font-semibold text-gray-800">{entry.title}</p>
                      {entry.isCurrent && <Badge label="current" color="green" />}
                    </div>
                    <p className="text-sm text-gray-600 mt-0.5">{entry.body}</p>
                  </div>
                </div>
              </Card>
            ))}
          </div>
        </div>
      )}

      {/* Other tags */}
      {otherTags.length > 0 && (
        <div className="mb-4">
          <h2 className="text-sm font-semibold text-gray-500 uppercase tracking-wide mb-2">Skills & Knowledge</h2>
          <div className="flex flex-wrap gap-2">
            {otherTags.map((tag) => (
              <Badge
                key={tag.id}
                label={tag.tag}
                color={TAG_TYPE_COLORS[tag.tagType] ?? 'default'}
                variant="outline"
              />
            ))}
          </div>
        </div>
      )}

      <p className="text-xs text-gray-400 text-center mt-6">
        Member since {new Date(profile.createdAt).toLocaleDateString('en-IN', { month: 'long', year: 'numeric' })}
      </p>
    </div>
  );
}
