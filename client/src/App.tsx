import { useEffect, useRef, useState } from 'react';
import { Navbar } from './components/Navbar';
import { LandingView } from './components/LandingView';
import { MasonryGrid } from './components/MasonryGrid';
import { PinModal } from './components/PinModal';
import { CreatePinModal } from './components/CreatePinModal';
import { ProfileView } from './components/ProfileView';
import { AuthModal } from './components/AuthModal';
import { DiscoverDashboard } from './components/DiscoverDashboard';
import { readDiscoverSection, type DiscoverSection } from './components/discoverFilters';
import { api } from './services/api';
import { useBrowserIds } from './services/browserIds';
import type { Post, User } from './types';

type View = 'landing' | 'feed' | 'profile';

export function App() {
  const [pins, setPins] = useState<Post[]>([]);
  const [feedState, setFeedState] = useState<'loading' | 'ready' | 'error'>('loading');
  const [user, setUser] = useState<User | null>(null);
  const [requestedTab, setActiveTab] = useState<View | null>(() => readDiscoverSection() ? 'feed' : null);
  const [discoverSection, setDiscoverSection] = useState<DiscoverSection>(() => readDiscoverSection() ?? 'discover');
  const activeTab = requestedTab ?? (user ? 'profile' : 'landing');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedPin, setSelectedPin] = useState<Post | null>(null);
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [isAuthOpen, setIsAuthOpen] = useState(false);
  const saved = useBrowserIds(`atelier:saved:${user?._id ?? 'guest'}`);
  const savedPins = saved.ids;
  const [printSource, setPrintSource] = useState<HTMLElement | null>(null);
  function openPrint(pin: Post, source?: HTMLElement | null) {
    setPrintSource(source ?? (document.activeElement instanceof HTMLElement ? document.activeElement : null));
    setSelectedPin(pin);
  }
  const focusSearch = useRef(false);
  const boardAfterAuth = useRef(false);
  const pendingLikes = useRef(new Set<string>());

  async function readSession() {
    const status = await api.getAuthStatus();
    return status.isAuthenticated ? (await api.getMe()).user : null;
  }

  useEffect(() => {
    function syncLocation() {
      const section = readDiscoverSection();
      const previous = window.history.state?.atelierView;
      setActiveTab(section ? 'feed' : previous === 'landing' || previous === 'profile' ? previous : null);
      setDiscoverSection(section ?? 'discover');
      setSearchQuery('');
    }
    window.addEventListener('popstate', syncLocation);
    return () => window.removeEventListener('popstate', syncLocation);
  }, []);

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
    const hash = view === 'feed' ? '#discover' : '';
    if ((view === 'feed' || readDiscoverSection()) && window.location.hash !== hash) {
      window.history.pushState({ atelierView: view }, '', hash || window.location.pathname + window.location.search);
    }
    if (view === 'feed') setDiscoverSection('discover');
    setActiveTab(view);
    window.scrollTo({ top: 0, behavior: 'instant' });
  }

  function navigateDiscover(section: DiscoverSection) {
    const hash = section === 'discover' ? '#discover' : `#discover/${section}`;
    if (window.location.hash !== hash) window.history.pushState(null, '', hash);
    setDiscoverSection(section);
    setActiveTab('feed');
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
        if (activeTab !== 'feed' || boardAfterAuth.current) {
          setSearchQuery('');
          changeView('profile');
        }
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
    saved.toggle(id);
  }


  const gridProps = {
    onPinClick: openPrint,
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
      {activeTab !== 'feed' && <Navbar
        user={user}
        activeTab={activeTab}
        searchQuery={searchQuery}
        onSearchChange={(value) => { setSearchQuery(value); changeView('feed'); }}
        onTabChange={changeView}
        onOpenCreate={openUpload}
        onOpenAuth={() => setIsAuthOpen(true)}
        onLogout={handleLogout}
      />}
      <main id="main-content" tabIndex={-1}>
        {activeTab === 'landing' ? (
          <LandingView
            gallery={<MasonryGrid pins={pins} {...gridProps} />}
            onUpload={openUpload}
            onExplore={openSearch}
          />
        ) : activeTab === 'feed' ? (
          <DiscoverDashboard {...gridProps} pins={pins} user={user} section={discoverSection} query={searchQuery}
            onQuery={setSearchQuery} onNavigate={navigateDiscover}
            onHome={() => changeView('landing')}
            onBoard={() => {
              if (user) changeView('profile');
              else { boardAfterAuth.current = true; setIsAuthOpen(true); }
            }}
            onUpload={openUpload} onSignIn={() => setIsAuthOpen(true)} onLogout={handleLogout}
          />
        ) : user && (
          <ProfileView user={user} onPinClick={openPrint} onLike={handleLike} onOpenCreate={openUpload} savedPins={savedPins} onSave={toggleSave} />
        )}
      </main>
      <PinModal
        key={selectedPin?._id}
        source={printSource}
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
        onClose={() => { boardAfterAuth.current = false; setIsAuthOpen(false); }}
        onSuccess={handleAuthSuccess}
      />
    </div>
  );
}

export default App;
