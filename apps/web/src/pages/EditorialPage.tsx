import { useState } from 'react';
import useSWR from 'swr';
import { storiesApi } from '../lib/api';
import { Card } from '../components/ui/Card';
import { Badge } from '../components/ui/Badge';

// Editorial password in dev — replace with proper auth in production
const EDITORIAL_SECRET = 'swadesi-editorial-dev';

interface StoryListItem {
  id: string;
  slug: string;
  centralQuestion: string;
  status: string;
  category: string;
  locationName: string;
  publishedAt: string | null;
  consentDocUrl: string | null;
  followerCount: number;
}

const DEMO_AUTHOR_ID = '00000000-0000-0000-0000-000000000001';

function CreateStoryForm({ onCreated }: { onCreated: () => void }) {
  const [form, setForm] = useState({
    slug: '',
    centralQuestion: '',
    locationName: '',
    category: 'agriculture',
    languageOrigin: 'en',
    consentDocUrl: '',
  });
  const [status, setStatus] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatus('Creating...');
    try {
      await storiesApi.create({
        ...form,
        lat: 25.59,
        lng: 85.13,
        subjectIds: [],
        createdById: DEMO_AUTHOR_ID,
        consentDocUrl: form.consentDocUrl || undefined,
      });
      setStatus('Created! Refresh to see it.');
      setForm({ slug: '', centralQuestion: '', locationName: '', category: 'agriculture', languageOrigin: 'en', consentDocUrl: '' });
      onCreated();
    } catch (err: unknown) {
      setStatus('Error: ' + (err instanceof Error ? err.message : String(err)));
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-3">
      <div>
        <label className="text-xs text-gray-600 font-medium">Slug (URL identifier)</label>
        <input
          required
          value={form.slug}
          onChange={(e) => setForm({ ...form, slug: e.target.value.toLowerCase().replace(/\s+/g, '-').replace(/[^a-z0-9-]/g, '') })}
          placeholder="e.g. wheat-farmers-sitamarhi-2026"
          className="mt-1 w-full text-sm border border-gray-200 rounded-lg px-3 py-2"
        />
      </div>
      <div>
        <label className="text-xs text-gray-600 font-medium">Central Question</label>
        <textarea
          required
          rows={2}
          value={form.centralQuestion}
          onChange={(e) => setForm({ ...form, centralQuestion: e.target.value })}
          placeholder="What is the central question this story tracks?"
          className="mt-1 w-full text-sm border border-gray-200 rounded-lg px-3 py-2"
        />
      </div>
      <div className="flex gap-2">
        <div className="flex-1">
          <label className="text-xs text-gray-600 font-medium">Location</label>
          <input
            required
            value={form.locationName}
            onChange={(e) => setForm({ ...form, locationName: e.target.value })}
            placeholder="e.g. Sitamarhi, Bihar"
            className="mt-1 w-full text-sm border border-gray-200 rounded-lg px-3 py-2"
          />
        </div>
        <div>
          <label className="text-xs text-gray-600 font-medium">Category</label>
          <select
            value={form.category}
            onChange={(e) => setForm({ ...form, category: e.target.value })}
            className="mt-1 w-full text-sm border border-gray-200 rounded-lg px-3 py-2"
          >
            {['agriculture','craft','education','livelihood','diaspora','knowledge','other'].map(c => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>
        </div>
      </div>
      <div>
        <label className="text-xs text-gray-600 font-medium">Consent Doc URL (required to publish)</label>
        <input
          value={form.consentDocUrl}
          onChange={(e) => setForm({ ...form, consentDocUrl: e.target.value })}
          placeholder="https://s3.example.com/consent/signed-form.pdf"
          className="mt-1 w-full text-sm border border-gray-200 rounded-lg px-3 py-2"
        />
      </div>
      <button
        type="submit"
        className="w-full bg-orange-500 text-white text-sm font-medium py-2 rounded-lg hover:bg-orange-600"
      >
        Create Story Draft
      </button>
      {status && <p className="text-xs text-center text-gray-600">{status}</p>}
    </form>
  );
}

function AddUpdateForm({ storyId }: { storyId: string }) {
  const [bodyText, setBodyText] = useState('');
  const [status, setStatus] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatus('Publishing...');
    try {
      await storiesApi.addUpdate(storyId, { bodyText, authorId: DEMO_AUTHOR_ID });
      setStatus('Update published!');
      setBodyText('');
    } catch (err: unknown) {
      setStatus('Error: ' + (err instanceof Error ? err.message : String(err)));
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-2">
      <textarea
        required
        rows={3}
        value={bodyText}
        onChange={(e) => setBodyText(e.target.value)}
        placeholder="Write the story update (min 20 characters)..."
        className="w-full text-sm border border-gray-200 rounded-lg px-3 py-2"
      />
      <button
        type="submit"
        className="w-full bg-green-600 text-white text-sm font-medium py-2 rounded-lg hover:bg-green-700"
      >
        Publish Update
      </button>
      {status && <p className="text-xs text-center text-gray-600">{status}</p>}
    </form>
  );
}

export function EditorialPage() {
  const [auth, setAuth] = useState(() => localStorage.getItem('editorial_auth') === EDITORIAL_SECRET);
  const [password, setPassword] = useState('');
  const [selectedStoryId, setSelectedStoryId] = useState<string | null>(null);
  const [tab, setTab] = useState<'stories' | 'create'>('stories');
  const [publishStatus, setPublishStatus] = useState<Record<string, string>>({});
  const { data, mutate } = useSWR('editorial-stories', () =>
    fetch('/api/content/stories?per_page=50&include_drafts=true').then(r => r.json())
  );

  const login = () => {
    if (password === EDITORIAL_SECRET) {
      localStorage.setItem('editorial_auth', EDITORIAL_SECRET);
      setAuth(true);
    } else {
      alert('Wrong password');
    }
  };

  if (!auth) {
    return (
      <div className="max-w-sm">
        <h1 className="text-xl font-bold text-gray-900 mb-4">Editorial Dashboard</h1>
        <div className="space-y-3">
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Editorial password"
            className="w-full text-sm border border-gray-200 rounded-lg px-3 py-2"
            onKeyDown={(e) => e.key === 'Enter' && login()}
          />
          <button
            onClick={login}
            className="w-full bg-orange-500 text-white text-sm font-medium py-2 rounded-lg"
          >
            Enter Dashboard
          </button>
        </div>
      </div>
    );
  }

  const stories = ((data?.data ?? []) as StoryListItem[]);

  const handlePublish = async (storyId: string, consentDocUrl: string | null) => {
    if (!consentDocUrl) {
      const url = prompt('Paste consent document URL to continue:');
      if (!url) return;
      try {
        await storiesApi.patch(storyId, { consentDocUrl: url });
      } catch {
        setPublishStatus((s) => ({ ...s, [storyId]: 'Failed to save consent URL' }));
        return;
      }
    }
    setPublishStatus((s) => ({ ...s, [storyId]: 'Publishing...' }));
    try {
      await storiesApi.publish(storyId);
      setPublishStatus((s) => ({ ...s, [storyId]: 'Published!' }));
      await mutate();
    } catch (err: unknown) {
      setPublishStatus((s) => ({ ...s, [storyId]: 'Error: ' + (err instanceof Error ? err.message : String(err)) }));
    }
  };

  return (
    <div className="max-w-3xl">
      <div className="flex items-center justify-between mb-4">
        <h1 className="text-xl font-bold text-gray-900">Editorial Dashboard</h1>
        <button
          onClick={() => { localStorage.removeItem('editorial_auth'); setAuth(false); }}
          className="text-xs text-gray-400 hover:text-gray-600"
        >
          Sign out
        </button>
      </div>

      {/* Tabs */}
      <div className="flex gap-2 mb-4">
        {(['stories', 'create'] as const).map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={`text-sm font-medium px-4 py-1.5 rounded-full border transition-colors ${
              tab === t
                ? 'bg-orange-500 text-white border-orange-500'
                : 'bg-white text-gray-600 border-gray-200'
            }`}
          >
            {t === 'stories' ? `Stories (${stories.length})` : '+ New Story'}
          </button>
        ))}
      </div>

      {tab === 'create' && (
        <Card>
          <h2 className="text-sm font-semibold text-gray-800 mb-3">Create Story Draft</h2>
          <CreateStoryForm onCreated={() => { mutate(); setTab('stories'); }} />
        </Card>
      )}

      {tab === 'stories' && (
        <div className="space-y-3">
          {stories.length === 0 && (
            <p className="text-sm text-gray-500 text-center py-4">No stories yet. Create the first one.</p>
          )}
          {stories.map((story) => (
            <Card key={story.id}>
              <div className="flex items-start justify-between gap-2 mb-2">
                <div className="flex gap-1.5">
                  <Badge label={story.category} color="default" />
                  {story.publishedAt ? (
                    <Badge label="published" color="green" />
                  ) : (
                    <Badge label="draft" color="default" variant="outline" />
                  )}
                </div>
                {!story.publishedAt && (
                  <button
                    onClick={() => handlePublish(story.id, story.consentDocUrl)}
                    className="text-xs text-green-700 font-medium border border-green-300 px-2 py-0.5 rounded hover:bg-green-50"
                  >
                    {publishStatus[story.id] === 'Publishing...' ? 'Publishing...' : 'Publish'}
                  </button>
                )}
              </div>
              <p className="text-sm font-medium text-gray-800 mb-0.5">{story.centralQuestion}</p>
              <p className="text-xs text-gray-500 mb-2">{story.locationName} · {story.followerCount} followers</p>

              {story.publishedAt && (
                <>
                  <button
                    onClick={() => setSelectedStoryId(selectedStoryId === story.id ? null : story.id)}
                    className="text-xs text-orange-600 font-medium"
                  >
                    {selectedStoryId === story.id ? 'Cancel' : '+ Add Update'}
                  </button>
                  {selectedStoryId === story.id && (
                    <div className="mt-2">
                      <AddUpdateForm storyId={story.id} />
                    </div>
                  )}
                </>
              )}

              {!story.consentDocUrl && !story.publishedAt && (
                <p className="text-xs text-amber-600 mt-1">⚠ No consent doc — you will be prompted when publishing</p>
              )}
              {story.consentDocUrl && !story.publishedAt && (
                <p className="text-xs text-green-600 mt-1">✓ Consent doc on file</p>
              )}
              {publishStatus[story.id] && (
                <p className={`text-xs mt-1 ${publishStatus[story.id].startsWith('Error') ? 'text-red-600' : 'text-green-700'}`}>
                  {publishStatus[story.id]}
                </p>
              )}
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
