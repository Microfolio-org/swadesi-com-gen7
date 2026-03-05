import './index.css';
import { AppShell } from './components/layout/AppShell';
import { ErrorBoundary } from './components/ui/ErrorBoundary';
import { HomePage } from './pages/HomePage';
import { MandiPage } from './pages/MandiPage';
import { StoriesPage } from './pages/StoriesPage';
import { StoryDetailPage } from './pages/StoryDetailPage';
import { EditorialPage } from './pages/EditorialPage';
import { MyProfilePage } from './pages/MyProfilePage';
import { ProfilePage } from './pages/ProfilePage';

// Simple client-side router without react-router for minimal bundle size
function Router() {
  const path = window.location.pathname;

  if (path === '/' || path === '') return <HomePage />;
  if (path === '/mandi' || path.startsWith('/mandi/')) return <MandiPage />;
  if (path === '/stories' || path === '/stories/') return <StoriesPage />;
  if (path === '/editorial') return <EditorialPage />;
  if (path === '/profile') return <MyProfilePage />;
  if (path.startsWith('/profiles/')) {
    const userId = path.replace('/profiles/', '').replace(/\/$/, '');
    return <ProfilePage userId={userId} />;
  }
  if (path.startsWith('/stories/')) {
    const slug = path.replace('/stories/', '').replace(/\/$/, '');
    return <StoryDetailPage slug={slug} />;
  }

  return (
    <div className="max-w-lg mx-auto px-4 py-8 text-center">
      <h2 className="text-lg font-bold text-gray-800 mb-2">Coming Soon</h2>
      <p className="text-sm text-gray-500">This section is being built. Check back soon.</p>
      <a href="/" className="mt-4 inline-block text-orange-600 font-medium text-sm">← Back to Home</a>
    </div>
  );
}

function App() {
  return (
    <ErrorBoundary>
      <AppShell>
        <ErrorBoundary>
          <Router />
        </ErrorBoundary>
      </AppShell>
    </ErrorBoundary>
  );
}

export default App;
