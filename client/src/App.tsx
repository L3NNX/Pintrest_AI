import { useEffect, useRef, useState } from 'react';
import { Navbar } from './components/Navbar';
import { LandingView } from './components/LandingView';
import { MasonryGrid } from './components/MasonryGrid';
import { PinModal } from './components/PinModal';
import { CreatePinModal } from './components/CreatePinModal';
import { ProfileView } from './components/ProfileView';
import { AuthModal } from './components/AuthModal';
import { api } from './services/api';
import type { Post, User } from './types';

type View = 'landing' | 'feed' | 'profile';

export function App() {
  const [pins, setPins] = useState<Post[]>([]);
  const [feedState, setFeedState] = useState<'loading' | 'ready' | 'error'>('loading');
  const [user, setUser] = useState<User | null>(null);
  const [requestedTab, setActiveTab] = useState<View>('landing');
  const activeTab = user && requestedTab === 'landing' ? 'profile' : requestedTab;
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedPin, setSelectedPin] = useState<Post | null>(null);
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [isAuthOpen, setIsAuthOpen] = useState(false);
  const [savedPins, setSavedPins] = useState<Set<string>>(() => new Set());
  const focusSearch = useRef(false);
  const pendingLikes = useRef(new Set<string>());

  async function readSession() {
    const status = await api.getAuthStatus();
    return status.isAuthenticated ? (await api.getMe()).user : null;
  }

  useEffect(() => {
    const controller = new AbortController();
    void readSession().then(
      (account) => { if (!controller.signal.aborted) setUser(account); },
      () => { if (!controller.signal.aborted) setUser(null); },
    );
    void api.getFeed().then(
      (posts) => {
        if (controller.signal.aborted) return;
        setPins(posts);
        setFeedState('ready');
      },
      () => { if (!controller.signal.aborted) setFeedState('error'); },
    );
    return () => controller.abort();
  }, []);

  useEffect(() => {
    if (activeTab === 'feed' && focusSearch.current) {
      focusSearch.current = false;
      document.getElementById('gallery-search')?.focus();
    }
  }, [activeTab]);

  function changeView(view: View) {
    setActiveTab(view);
    window.scrollTo({ top: 0, behavior: 'instant' });
  }

  function openSearch() {
    focusSearch.current = true;
    changeView('feed');
  }

  function openUpload() {
    if (user) setIsCreateOpen(true);
    else {
      setIsAuthOpen(true);
    }
  }

  async function handleAuthSuccess() {
    try {
      const account = await readSession();
      setUser(account);
      if (account) {
        setSelectedPin(null);
        setSearchQuery('');
        changeView('profile');
      }
    } catch {
      setUser(null);
    }
  }

  async function retryFeed() {
    setFeedState('loading');
    try {
      setPins(await api.getFeed());
      setFeedState('ready');
    } catch {
      setFeedState('error');
    }
  }

  async function handleLike(id: string) {
    if (!user) {
      setIsAuthOpen(true);
      return;
    }
    if (pendingLikes.current.has(id)) return;
    pendingLikes.current.add(id);
    try {
      const { isLiked } = await api.toggleLike(id);
      function update(pin: Post) {
        if (pin._id !== id || !user) return pin;
        const likes = (pin.likes ?? []).filter((like) => like !== user._id);
        return { ...pin, likes: isLiked ? [...likes, user._id] : likes };
      }
      setPins((posts) => posts.map(update));
      setUser((account) => account?.posts ? { ...account, posts: account.posts.map(update) } : account);
      setSelectedPin((pin) => pin ? update(pin) : null);
    } catch (error) {
      console.error('Failed to update like', error);
    } finally {
      pendingLikes.current.delete(id);
    }
  }

  async function handleLogout() {
    const response = await fetch('/api/auth/logout', { credentials: 'include' }).catch(() => null);
    if (response?.ok) {
      setUser(null);
      changeView('landing');
    }
  }

  function handlePinCreated(pin: Post) {
    setPins((posts) => [pin, ...posts.filter((post) => post._id !== pin._id)]);
    setUser((account) => account ? { ...account, posts: [pin, ...(account.posts ?? []).filter((post) => post._id !== pin._id)] } : account);
    setSearchQuery('');
    setFeedState('ready');
    changeView('feed');
  }

  function toggleSave(id: string) {
    setSavedPins((previous) => {
      const next = new Set(previous);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  const query = searchQuery.trim().toLowerCase();
  const filteredPins = query ? pins.filter((pin) =>
    [pin.imageText, pin.user?.fullname, pin.user?.username].some((field) => field?.toLowerCase().includes(query)),
  ) : pins;

  const gridProps = {
    onPinClick: setSelectedPin,
    onLike: handleLike,
    savedPins,
    onSave: toggleSave,
    currentUserId: user?._id,
    loading: feedState === 'loading',
    error: feedState === 'error',
    onRetry: retryFeed,
  };

  return (
    <div id="top">
      <a className="skip-link" href="#main-content">Skip to content</a>
      <Navbar
        user={user}
        activeTab={activeTab}
        searchQuery={searchQuery}
        onSearchChange={(value) => { setSearchQuery(value); setActiveTab('feed'); }}
        onTabChange={changeView}
        onOpenCreate={openUpload}
        onOpenAuth={() => setIsAuthOpen(true)}
        onLogout={handleLogout}
      />
      <main id="main-content" tabIndex={-1}>
        {activeTab === 'landing' ? (
          <LandingView
            gallery={<MasonryGrid pins={pins} {...gridProps} />}
            onUpload={openUpload}
            onExplore={openSearch}
          />
        ) : activeTab === 'feed' ? (
          <section className="archive-page gallery-page" aria-labelledby="explore-title">
            <header className="site-width gallery-header">
              <h1 id="explore-title">{query ? 'Search results' : 'Gallery'}</h1>
              <div className="gallery-status">
                <p role="status">{feedState === 'ready' && (query
                  ? `${filteredPins.length} ${filteredPins.length === 1 ? 'result' : 'results'} for “${searchQuery.trim()}”`
                  : `${pins.length} ${pins.length === 1 ? 'print' : 'prints'}`)}</p>
                {query && <button type="button" className="text-link" onClick={() => { setSearchQuery(''); document.getElementById('gallery-search')?.focus(); }}>Clear search</button>}
              </div>
            </header>
            <div className="gallery-exhibition">
              <div className="site-width">
                <MasonryGrid pins={filteredPins} {...gridProps} showCreator emptyTitle={query ? 'No matching images.' : undefined} />
              </div>
            </div>
          </section>
        ) : user && (
          <ProfileView user={user} onPinClick={setSelectedPin} onLike={handleLike} onOpenCreate={openUpload} savedPins={savedPins} onSave={toggleSave} />
        )}
      </main>
      <PinModal
        pin={selectedPin}
        onClose={() => setSelectedPin(null)}
        onLike={handleLike}
        currentUserId={user?._id}
        saved={!!selectedPin && savedPins.has(selectedPin._id)}
        onSave={toggleSave}
      />
      <CreatePinModal isOpen={isCreateOpen} onClose={() => setIsCreateOpen(false)} onPinCreated={handlePinCreated} />
      <AuthModal
        isOpen={isAuthOpen}
        onClose={() => setIsAuthOpen(false)}
        onSuccess={handleAuthSuccess}
      />
    </div>
  );
}

export default App;
