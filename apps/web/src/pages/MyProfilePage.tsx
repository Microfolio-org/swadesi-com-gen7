import { useState } from 'react';
import useSWR from 'swr';
import { profilesApi } from '../lib/api';
import { ProfilePage } from './ProfilePage';
import { Card } from '../components/ui/Card';
import { LoadingSkeleton } from '../components/ui/LoadingSkeleton';

// In production this comes from Supabase Auth JWT.
// In dev we store a stable guest ID in localStorage.
function getGuestUserId(): string {
  let id = localStorage.getItem('guest_user_id');
  if (!id) {
    id = crypto.randomUUID();
    localStorage.setItem('guest_user_id', id);
  }
  return id;
}

const LANG_OPTIONS = [
  { code: 'hi', label: 'Hindi' }, { code: 'en', label: 'English' },
  { code: 'bn', label: 'Bengali' }, { code: 'te', label: 'Telugu' },
  { code: 'mr', label: 'Marathi' }, { code: 'ta', label: 'Tamil' },
  { code: 'gu', label: 'Gujarati' }, { code: 'kn', label: 'Kannada' },
  { code: 'ml', label: 'Malayalam' }, { code: 'pa', label: 'Punjabi' },
];

function CreateProfileForm({ userId, onCreated }: { userId: string; onCreated: (id: string) => void }) {
  const [step, setStep] = useState(1);
  const [form, setForm] = useState({
    displayName: '',
    livelihoodTitle: '',
    locationName: '',
    bioText: '',
    languages: ['hi'],
  });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError('');
    try {
      const result = await profilesApi.create({ ...form, userId }) as { data: { id: string } };
      onCreated(result.data.id);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to create profile');
    } finally {
      setSubmitting(false);
    }
  };

  const toggleLang = (code: string) => {
    setForm((f) => ({
      ...f,
      languages: f.languages.includes(code)
        ? f.languages.filter((l) => l !== code)
        : [...f.languages, code],
    }));
  };

  return (
    <div className="max-w-lg">
      <div className="flex gap-1 mb-6">
        {[1, 2, 3].map((s) => (
          <div key={s} className={`h-1 flex-1 rounded-full ${s <= step ? 'bg-orange-500' : 'bg-gray-200'}`} />
        ))}
      </div>

      <form onSubmit={handleSubmit}>
        {step === 1 && (
          <div className="space-y-4">
            <h2 className="text-lg font-bold text-gray-900">Who are you?</h2>
            <div>
              <label className="text-xs font-medium text-gray-600">Your name</label>
              <input
                required
                value={form.displayName}
                onChange={(e) => setForm({ ...form, displayName: e.target.value })}
                placeholder="e.g. Ramesh Kadu"
                className="mt-1 w-full text-sm border border-gray-200 rounded-lg px-3 py-2.5 focus:outline-none focus:border-orange-400"
              />
            </div>
            <div>
              <label className="text-xs font-medium text-gray-600">What is your livelihood? (how do you earn / contribute?)</label>
              <input
                required
                value={form.livelihoodTitle}
                onChange={(e) => setForm({ ...form, livelihoodTitle: e.target.value })}
                placeholder="e.g. Cotton farmer, Madhubani painter, Software engineer"
                className="mt-1 w-full text-sm border border-gray-200 rounded-lg px-3 py-2.5 focus:outline-none focus:border-orange-400"
              />
            </div>
            <div>
              <label className="text-xs font-medium text-gray-600">Where are you based?</label>
              <input
                required
                value={form.locationName}
                onChange={(e) => setForm({ ...form, locationName: e.target.value })}
                placeholder="e.g. Pusad, Yavatmal, Maharashtra"
                className="mt-1 w-full text-sm border border-gray-200 rounded-lg px-3 py-2.5 focus:outline-none focus:border-orange-400"
              />
            </div>
            <button
              type="button"
              onClick={() => setStep(2)}
              disabled={!form.displayName || !form.livelihoodTitle || !form.locationName}
              className="w-full bg-orange-500 text-white text-sm font-medium py-2.5 rounded-lg disabled:opacity-40"
            >
              Continue →
            </button>
          </div>
        )}

        {step === 2 && (
          <div className="space-y-4">
            <h2 className="text-lg font-bold text-gray-900">Tell your story</h2>
            <div>
              <label className="text-xs font-medium text-gray-600">Short bio (optional)</label>
              <textarea
                rows={3}
                value={form.bioText}
                onChange={(e) => setForm({ ...form, bioText: e.target.value })}
                placeholder="A sentence or two about your work and experience..."
                className="mt-1 w-full text-sm border border-gray-200 rounded-lg px-3 py-2.5 focus:outline-none focus:border-orange-400"
              />
            </div>
            <div className="flex gap-3">
              <button type="button" onClick={() => setStep(1)} className="flex-1 border border-gray-200 text-gray-600 text-sm font-medium py-2.5 rounded-lg">
                ← Back
              </button>
              <button type="button" onClick={() => setStep(3)} className="flex-1 bg-orange-500 text-white text-sm font-medium py-2.5 rounded-lg">
                Continue →
              </button>
            </div>
          </div>
        )}

        {step === 3 && (
          <div className="space-y-4">
            <h2 className="text-lg font-bold text-gray-900">Your languages</h2>
            <p className="text-xs text-gray-500">Select languages you speak or work in</p>
            <div className="grid grid-cols-3 gap-2">
              {LANG_OPTIONS.map(({ code, label }) => (
                <button
                  key={code}
                  type="button"
                  onClick={() => toggleLang(code)}
                  className={`text-xs py-2 px-3 rounded-lg border font-medium transition-colors ${
                    form.languages.includes(code)
                      ? 'bg-orange-500 text-white border-orange-500'
                      : 'bg-white text-gray-600 border-gray-200 hover:border-orange-300'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
            {error && <p className="text-xs text-red-600">{error}</p>}
            <div className="flex gap-3">
              <button type="button" onClick={() => setStep(2)} className="flex-1 border border-gray-200 text-gray-600 text-sm font-medium py-2.5 rounded-lg">
                ← Back
              </button>
              <button
                type="submit"
                disabled={submitting || form.languages.length === 0}
                className="flex-1 bg-orange-500 text-white text-sm font-medium py-2.5 rounded-lg disabled:opacity-40"
              >
                {submitting ? 'Creating...' : 'Create Profile'}
              </button>
            </div>
          </div>
        )}
      </form>
    </div>
  );
}

function AddTimelineForm({ profileId, onAdded }: { profileId: string; onAdded: () => void }) {
  const [form, setForm] = useState({ title: '', body: '', entryDate: new Date().toISOString().slice(0, 7), isCurrent: false });
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await profilesApi.addTimeline(profileId, form);
      setForm({ title: '', body: '', entryDate: new Date().toISOString().slice(0, 7), isCurrent: false });
      onAdded();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-3">
      <div className="flex gap-2">
        <div className="flex-1">
          <label className="text-xs font-medium text-gray-600">Title</label>
          <input required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })}
            placeholder="e.g. Started farming cotton"
            className="mt-1 w-full text-sm border border-gray-200 rounded-lg px-3 py-2" />
        </div>
        <div>
          <label className="text-xs font-medium text-gray-600">Date</label>
          <input type="month" required value={form.entryDate} onChange={(e) => setForm({ ...form, entryDate: e.target.value })}
            className="mt-1 w-full text-sm border border-gray-200 rounded-lg px-3 py-2" />
        </div>
      </div>
      <div>
        <label className="text-xs font-medium text-gray-600">Details</label>
        <textarea required rows={2} value={form.body} onChange={(e) => setForm({ ...form, body: e.target.value })}
          placeholder="Describe this milestone..."
          className="mt-1 w-full text-sm border border-gray-200 rounded-lg px-3 py-2" />
      </div>
      <label className="flex items-center gap-2 text-xs text-gray-600 cursor-pointer">
        <input type="checkbox" checked={form.isCurrent} onChange={(e) => setForm({ ...form, isCurrent: e.target.checked })} />
        This is what I'm currently doing
      </label>
      <button type="submit" disabled={submitting}
        className="w-full bg-green-600 text-white text-sm font-medium py-2 rounded-lg disabled:opacity-40">
        {submitting ? 'Adding...' : 'Add to Journey'}
      </button>
    </form>
  );
}

function AddTagForm({ profileId, onAdded }: { profileId: string; onAdded: () => void }) {
  const [form, setForm] = useState({ tag: '', tagType: 'skill' as const, featured: false });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError('');
    try {
      await profilesApi.addTag(profileId, form);
      setForm({ tag: '', tagType: 'skill', featured: false });
      onAdded();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to add tag');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-3">
      <div className="flex gap-2">
        <div className="flex-1">
          <label className="text-xs font-medium text-gray-600">Tag</label>
          <input required value={form.tag} onChange={(e) => setForm({ ...form, tag: e.target.value })}
            placeholder="e.g. Organic farming, Madhubani painting"
            className="mt-1 w-full text-sm border border-gray-200 rounded-lg px-3 py-2" />
        </div>
        <div>
          <label className="text-xs font-medium text-gray-600">Type</label>
          <select value={form.tagType} onChange={(e) => setForm({ ...form, tagType: e.target.value as 'skill' })}
            className="mt-1 w-full text-sm border border-gray-200 rounded-lg px-3 py-2">
            {['skill', 'knowledge', 'craft', 'language', 'other'].map((t) => (
              <option key={t} value={t}>{t}</option>
            ))}
          </select>
        </div>
      </div>
      <label className="flex items-center gap-2 text-xs text-gray-600 cursor-pointer">
        <input type="checkbox" checked={form.featured} onChange={(e) => setForm({ ...form, featured: e.target.checked })} />
        Feature on profile (max 3)
      </label>
      {error && <p className="text-xs text-red-600">{error}</p>}
      <button type="submit" disabled={submitting}
        className="w-full bg-blue-600 text-white text-sm font-medium py-2 rounded-lg disabled:opacity-40">
        {submitting ? 'Adding...' : 'Add Tag'}
      </button>
    </form>
  );
}

export function MyProfilePage() {
  const userId = getGuestUserId();
  const [profileId, setProfileId] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'view' | 'timeline' | 'tags'>('view');

  const { data, isLoading, mutate } = useSWR(
    `my-profile-${userId}`,
    () => profilesApi.get(userId).catch(() => null),
    { revalidateOnFocus: false },
  );

  const profile = data?.data as { id: string; displayName: string; yogdanScore: number } | undefined;

  if (isLoading) return <LoadingSkeleton shape="card" count={3} />;

  // No profile yet — show creation wizard
  if (!profile && !profileId) {
    return (
      <div className="w-full">
        <h1 className="text-xl font-bold text-gray-900 mb-2">Create Your Yogdan Profile</h1>
        <p className="text-sm text-gray-500 mb-6">
          Your economic identity on Swadesi — tell India who you are and what you contribute.
        </p>
        <CreateProfileForm userId={userId} onCreated={(id) => { setProfileId(id); mutate(); }} />
      </div>
    );
  }

  const currentProfileId = profile?.id ?? profileId ?? '';

  return (
    <div className="w-full">
      {/* Tab bar */}
      <div className="flex items-center gap-2 mb-4 flex-wrap">
        <h1 className="text-xl font-bold text-gray-900 mr-2">My Profile</h1>
        {(['view', 'timeline', 'tags'] as const).map((tab) => (
          <button
            key={tab}
            onClick={() => setActiveTab(tab)}
            className={`text-sm font-medium px-3 py-1.5 rounded-full border transition-colors ${
              activeTab === tab
                ? 'bg-orange-500 text-white border-orange-500'
                : 'bg-white text-gray-600 border-gray-200 hover:border-orange-300'
            }`}
          >
            {tab === 'view' ? 'View' : tab === 'timeline' ? '+ Journey' : '+ Tags'}
          </button>
        ))}
        {profile && (
          <button
            onClick={async () => {
              await profilesApi.refreshScore(currentProfileId);
              mutate();
            }}
            className="text-xs text-gray-500 hover:text-orange-600 ml-auto"
          >
            ↻ Refresh score
          </button>
        )}
      </div>

      {activeTab === 'view' && <ProfilePage userId={userId} />}

      {activeTab === 'timeline' && (
        <div className="max-w-lg">
          <h2 className="text-base font-semibold text-gray-800 mb-3">Add to your Journey</h2>
          <Card>
            <AddTimelineForm profileId={currentProfileId} onAdded={() => { mutate(); setActiveTab('view'); }} />
          </Card>
        </div>
      )}

      {activeTab === 'tags' && (
        <div className="max-w-lg">
          <h2 className="text-base font-semibold text-gray-800 mb-3">Add a Skill or Knowledge Tag</h2>
          <Card>
            <AddTagForm profileId={currentProfileId} onAdded={() => { mutate(); setActiveTab('view'); }} />
          </Card>
        </div>
      )}
    </div>
  );
}
