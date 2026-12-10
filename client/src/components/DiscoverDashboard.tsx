import { useEffect, useMemo, useRef, useState, type ComponentProps } from 'react';
import { Bell, Bookmark, Heart, LayoutGrid, Layers, LogOut, Menu, Pin, Plus, Search, TrendingUp, Upload, Users, X } from 'lucide-react';
import { PictureRailGallery, type PictureRailItem } from './PictureRailGallery';
import { Dialog } from './Dialog';
import { MasonryGrid } from './MasonryGrid';
import { useBrowserIds } from '../services/browserIds';
import { colors, matchesCaption, readPrintColors, tags, topics, type ColorName, type DiscoverSection } from './discoverFilters';
import type { Post, User } from '../types';
import './discover.css';

type DashboardProps = Pick<ComponentProps<typeof MasonryGrid>, 'onPinClick' | 'onLike' | 'savedPins' | 'onSave' | 'loading' | 'error' | 'onRetry'> & {
  pins: Post[];
  user: User | null;
  section: DiscoverSection;
  query: string;
  onQuery: (value: string) => void;
  onNavigate: (section: DiscoverSection) => void;
  onHome: () => void;
  onBoard: () => void;
  onUpload: () => void;
  onSignIn: () => void;
  onLogout: () => void;
};

const exploreLinks = [
  ['discover', 'Discover', LayoutGrid], ['following', 'Following', Users],
  ['trending', 'Trending', TrendingUp], ['collections', 'Collections', Layers],
] as const;
const personalLinks = [
  ['uploads', 'My uploads', Upload], ['saved', 'Saved', Bookmark], ['liked', 'Liked', Heart],
] as const;
const creatorColors = ['#f0b896', '#bcd9c7', '#d3c9ee', '#b7cde6'];

function titleOf(pin: Post) {
  return pin.imageText?.trim() || 'Untitled print';
}

export function DiscoverDashboard({ pins, user, section, query, onQuery, onNavigate, onHome, onBoard, onUpload, onSignIn, onLogout, ...grid }: DashboardProps) {
  const [topic, setTopic] = useState('');
  const [tag, setTag] = useState('');
  const [color, setColor] = useState<ColorName | null>(null);
  const [sort, setSort] = useState('newest');
  const [palette, setPalette] = useState<Record<string, ColorName[] | null>>({});
  const [notifications, setNotifications] = useState(false);
  const [allTags, setAllTags] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const menuButton = useRef<HTMLButtonElement>(null);
  const feed = useRef<HTMLDivElement>(null);
  const following = useBrowserIds(`atelier:following:${user?._id ?? 'guest'}`);
  const seen = useBrowserIds(`atelier:discover-seen:${user?._id ?? 'guest'}`);
  const accountName = user?.fullname || user?.username || '';
  const creators = [...new Map(pins.filter((pin) => pin.user?._id && pin.user._id !== user?._id).map((pin) => [pin.user._id, pin.user])).values()];
  const followed = pins.filter((pin) => following.ids.has(pin.user?._id));
  const newActivity = followed.some((pin) => !seen.ids.has(pin._id));
  const owned = user ? (user.posts ?? []).map((pin) => ({ ...pin, user })) : [];
  const searchable = [...new Map([...pins, ...owned].map((pin) => [pin._id, pin])).values()];
  const hasQuery = !!query.trim();
  const selectedTopic = topics.find(([name]) => name === topic);
  const selectedTag = tags.find(([name]) => name === tag);
  const shelves = topics.map(([name, pattern]) => ({ name, prints: pins.filter((pin) => matchesCaption(pin, pattern)) })).filter(({ prints }) => prints.length);
  const risingTags = tags.filter(([, pattern]) => pins.some((pin) => matchesCaption(pin, pattern)));
  const railPins = useMemo(() => pins.slice(0, 5), [pins]);
  const railItems = useMemo<PictureRailItem[]>(() => railPins.map((pin, i) => ({
    id: pin._id, image: pin.image, title: titleOf(pin), artist: pin.user?.username,
    frame: i % 2 ? 'black' : 'oak', mat: true, aspect: [1.4, 1, .8, 1.25, .85][i],
    drop: [0, .12, .04, .16, .07][i],
  })), [railPins]);
  const title = [...exploreLinks, ...personalLinks].find(([id]) => id === section)?.[1] ?? 'Discover';

  useEffect(() => {
    if (!color) return;
    let current = true;
    void Promise.all(pins.map(async ({ image }) => [image, await readPrintColors(image)] as const)).then((results) => {
      if (current) setPalette(Object.fromEntries(results));
    });
    return () => { current = false; };
  }, [color, pins]);

  const source = section === 'uploads' ? owned : section === 'following' ? followed : section === 'saved'
    ? searchable.filter((pin) => grid.savedPins.has(pin._id)) : section === 'liked'
      ? searchable.filter((pin) => user && pin.likes?.includes(user._id)) : pins;
  const term = query.trim().toLowerCase();
  const matchingTopics = [...topics, ...tags].filter(([name]) => name.toLowerCase().includes(term));
  const visible = source.filter((pin) => (
    (!term || [pin.imageText, pin.user?.username, pin.user?.fullname].some((value) => value?.toLowerCase().replace(/^@/, '').includes(term.replace(/^@/, '')))
      || matchingTopics.some(([, pattern]) => matchesCaption(pin, pattern)))
    && (!selectedTopic || matchesCaption(pin, selectedTopic[1]))
    && (!selectedTag || matchesCaption(pin, selectedTag[1]))
    && (!color || palette[pin.image]?.includes(color))
  )).sort((a, b) => {
    const newest = (Date.parse(b.createdAt) || 0) - (Date.parse(a.createdAt) || 0);
    if (sort === 'popular' || section === 'trending') return (b.likes?.length ?? 0) - (a.likes?.length ?? 0) || newest;
    return sort === 'oldest' ? -newest : newest;
  });

  const filtersActive = hasQuery || !!topic || !!tag || !!color;
  const original = section === 'discover' && !hasQuery;
  const needsAccount = !user && ['following', 'uploads', 'liked'].includes(section);
  const colorLoading = !!color && pins.some((pin) => !(pin.image in palette));
  const unknownColors = color && source.some((pin) => palette[pin.image] === null);
  const emptyTitle = filtersActive ? 'No prints match these filters.'
    : section === 'following' ? 'Follow a creator to see their prints here.'
    : section === 'uploads' ? 'You haven’t uploaded a print yet.'
    : section === 'saved' ? 'No saved prints yet.'
    : section === 'liked' ? 'No liked prints yet.'
    : 'No prints yet.';

  function clearFilters() {
    setTopic('');
    setTag('');
    setColor(null);
    onQuery('');
  }

  function navigate(next: DiscoverSection) {
    closeMenu();
    clearFilters();
    setSort('newest');
    onNavigate(next);
  }

  function closeMenu() {
    if (menuOpen) {
      setMenuOpen(false);
      menuButton.current?.focus();
    }
  }

  function jumpToPrints() {
    feed.current?.scrollIntoView({ block: 'start', behavior: 'auto' });
  }

  function chooseTag(name: string) {
    setTopic('');
    setTag(name);
    setAllTags(false);
    jumpToPrints();
  }

  function openShelf(name: string) {
    navigate('collections');
    setTopic(name);
  }

  function showNotifications() {
    setNotifications(true);
    seen.replace(new Set([...seen.ids, ...followed.map((pin) => pin._id)]));
  }

  function renderGrid(items: Post[]) {
    return <MasonryGrid {...grid} pins={items} currentUserId={user?._id} showCreator
      loading={grid.loading || colorLoading} error={grid.error && section !== 'uploads'} emptyTitle={emptyTitle} />;
  }

  function renderShelves(compact = false) {
    return <section className="discover-shelves">
      {compact && <div className="discover-panel-header">
        <h2>Collections</h2>
        <button type="button" className="text-link" onClick={() => navigate('collections')}>View all</button>
      </div>}
      {shelves.length ? <div className="discover-shelf-grid">
        {shelves.slice(0, compact ? 3 : undefined).map(({ name, prints }) => (
          <button type="button" key={name} onClick={() => openShelf(name)}>
            <span className="discover-shelf-prints" aria-hidden="true">
              {prints.slice(0, 3).map((pin) => <img key={pin._id} src={pin.image} alt="" loading="lazy" />)}
            </span>
            <strong>{name}</strong>
            <span>{prints.length} {prints.length === 1 ? 'print' : 'prints'}</span>
          </button>
        ))}
      </div> : <p>{grid.loading ? 'Loading collections…' : 'No collections yet.'}</p>}
    </section>;
  }

  return (
    <div className="discover-dashboard">
      <aside className="discover-sidebar" aria-label="Dashboard navigation" data-menu-open={menuOpen}
        onKeyDown={(event) => {
          if (event.key === 'Escape' && menuOpen) closeMenu();
        }}>
        <button className="discover-brand" type="button" onClick={onHome}>Atelier</button>
        <button ref={menuButton} className="discover-icon discover-menu-toggle" type="button"
          aria-expanded={menuOpen} aria-controls="discover-menu" aria-label={menuOpen ? 'Close navigation' : 'Open navigation'}
          onClick={() => setMenuOpen(!menuOpen)}>
          {menuOpen ? <X size={21} aria-hidden="true" /> : <Menu size={21} aria-hidden="true" />}
        </button>
        <div className="discover-menu" id="discover-menu">
          <nav className="discover-nav" aria-label="Explore Atelier">
            {exploreLinks.map(([id, label, Icon]) => <button key={id} type="button" aria-current={section === id ? 'page' : undefined} onClick={() => navigate(id)}><Icon size={18} aria-hidden="true" />{label}</button>)}
          </nav>
          <div>
            <p className="discover-kicker discover-sidebar-label">You</p>
            <nav className="discover-nav" aria-label="Your Atelier">
              <button type="button" onClick={() => { closeMenu(); onBoard(); }}><Pin size={18} aria-hidden="true" />My board</button>
              {personalLinks.map(([id, label, Icon]) => <button key={id} type="button" aria-current={section === id ? 'page' : undefined} onClick={() => navigate(id)}><Icon size={18} aria-hidden="true" />{label}</button>)}
            </nav>
          </div>
          <div className="discover-note">
            <p className="discover-kicker">Your board</p>
            <p>Arrange prints on your board.</p>
            <button type="button" className="text-link" onClick={onBoard}>Open my board</button>
          </div>
          <div className="discover-account">
            {user ? <>
              <span className="discover-avatar" aria-hidden="true">{accountName.slice(0, 1).toUpperCase()}</span>
              <button className="discover-account-name" type="button" onClick={() => { closeMenu(); onBoard(); }}><strong>{accountName}</strong><span>@{user.username}</span></button>
              <button type="button" className="discover-icon" aria-label="Log out" onClick={() => { closeMenu(); onLogout(); }}><LogOut size={17} /></button>
            </> : <button type="button" className="text-link" onClick={() => { closeMenu(); onSignIn(); }}>Log in</button>}
          </div>
        </div>
      </aside>

      <div className="discover-content">
        <div className="discover-top">
          <form className="discover-search" role="search" onSubmit={(event) => { event.preventDefault(); jumpToPrints(); }}>
            <Search size={18} aria-hidden="true" />
            <input id="gallery-search" type="search" aria-label="Search prints, people and tags" placeholder="Search prints" value={query}
              onChange={(event) => { if (section === 'collections' && !topic) onNavigate('discover'); onQuery(event.target.value); }} />
          </form>
          <button type="button" className="discover-icon discover-bell" aria-label="Notifications" onClick={showNotifications}>
            <Bell size={20} aria-hidden="true" />{newActivity && <span aria-label="New updates" />}
          </button>
          <button type="button" className="button button-dark discover-upload" aria-label="Upload" onClick={onUpload}><Plus size={17} aria-hidden="true" /><span>Upload</span></button>
        </div>

        <header className="discover-heading">
          <h1>{hasQuery ? 'Search results' : title}</h1>
        </header>

        {original && railItems.length > 0 && <div className="discover-feature-grid">
          <PictureRailGallery className="atelier-rail" heading="Featured prints" items={railItems}
            onOpenChange={(index, source) => grid.onPinClick(railPins[index], source)} />
          <div className="discover-feature-aside">
            <section className="discover-panel">
              <div className="discover-panel-header"><h2>Tags</h2>{risingTags.length > 5 && <button type="button" className="text-link" onClick={() => setAllTags(true)}>View all</button>}</div>
              <div className="discover-tags">{risingTags.slice(0, 5).map(([name]) => <button key={name} type="button" aria-pressed={tag === name} onClick={() => chooseTag(name)}># {name}</button>)}</div>
              {!risingTags.length && <p>No tags yet.</p>}
            </section>
            <section className="discover-panel discover-creators">
              <h2>Suggested creators</h2>
              {creators.slice(0, 3).map((creator, index) => (
                <div className="discover-creator" key={creator._id}>
                  <span className="discover-avatar" style={{ background: creatorColors[index] }} aria-hidden="true">{creator.username.slice(0, 1).toUpperCase()}</span>
                  <div><strong>@{creator.username}</strong><span>{creator.fullname || creator.username}</span></div>
                  <button type="button" className="button" aria-label={`${following.ids.has(creator._id) ? 'Unfollow' : 'Follow'} @${creator.username}`} aria-pressed={following.ids.has(creator._id)}
                    onClick={() => user ? following.toggle(creator._id) : onSignIn()}>{following.ids.has(creator._id) ? 'Following' : 'Follow'}</button>
                </div>
              ))}
              {!creators.length && <p>No suggestions yet.</p>}
            </section>
          </div>
        </div>}

        <div className="discover-feed" ref={feed}>
          {needsAccount ? <div className="gallery-message"><p>Log in to continue.</p><button type="button" className="button button-dark" onClick={onSignIn}>Log in</button></div>
            : section === 'collections' && !topic ? renderShelves()
              : <>
                <div className="discover-filters">
                  <div className="discover-chips" aria-label="Print topics">
                    <button type="button" aria-pressed={section === 'discover' && !topic} onClick={() => navigate('discover')}>All prints</button>
                    <button type="button" aria-pressed={section === 'following' && !topic} onClick={() => navigate('following')}>Following</button>
                    {topics.map(([name]) => <button key={name} type="button" aria-pressed={topic === name} onClick={() => { setTopic(topic === name ? '' : name); setTag(''); }}>{name}</button>)}
                  </div>
                  {section !== 'trending' && <select aria-label="Sort prints" value={sort} onChange={(event) => setSort(event.target.value)}>
                    <option value="newest">Newest</option><option value="oldest">Oldest</option><option value="popular">Most liked</option>
                  </select>}
                </div>
                <div className="discover-colors">
                  <span>Colour</span>
                  {colors.map(([name, hex]) => <button type="button" key={name} aria-label={`Filter by ${name}`} title={name} aria-pressed={color === name} style={{ background: hex }}
                    onClick={() => setColor(color === name ? null : name)} />)}
                  {color && <span>{colorLoading ? 'Checking image colours…' : color}</span>}
                  {filtersActive && <button type="button" className="text-link discover-clear" onClick={clearFilters}>Clear filters</button>}
                </div>
                {unknownColors && !colorLoading && <p className="discover-status" role="status">Some prints don’t provide colour data and are hidden while this filter is on.</p>}
                {tag && <p className="discover-status">Tag: #{tag}</p>}
                {section === 'collections' && topic && <div className="discover-panel-header discover-collection-heading"><h2>{topic}</h2><button className="text-link" type="button" onClick={() => navigate('collections')}>All collections</button></div>}
                {hasQuery && !colorLoading && <p className="discover-status" role="status">{visible.length} {visible.length === 1 ? 'print' : 'prints'} found</p>}
                {renderGrid(original && !filtersActive ? visible.slice(0, 8) : visible)}
                {original && !filtersActive && shelves.length > 0 && renderShelves(true)}
                {original && !filtersActive && visible.length > 8 && renderGrid(visible.slice(8))}
                {!visible.length && !filtersActive && !grid.loading && !grid.error && (
                  <div className="discover-empty-action">
                    {section === 'uploads' ? <button type="button" className="button button-dark" onClick={onUpload}>Upload a print</button>
                      : section !== 'discover' && <button type="button" className="text-link" onClick={() => navigate('discover')}>Discover prints</button>}
                  </div>
                )}
              </>}
        </div>
      </div>

      {notifications && <Dialog titleId="discover-notifications" className="form-dialog" onClose={() => setNotifications(false)}>
        <div className="dialog-panel discover-dialog-panel">
          <h2 id="discover-notifications">Notifications</h2>
          {followed.length ? <ul>{followed.slice(0, 8).map((pin) => <li key={pin._id}><button type="button" className="text-link" onClick={() => { setNotifications(false); grid.onPinClick(pin); }}>@{pin.user?.username} shared {titleOf(pin)}</button></li>)}</ul>
            : <p>No activity from creators you follow yet.</p>}
          <button type="button" className="button" onClick={() => setNotifications(false)}>Close</button>
        </div>
      </Dialog>}
      {allTags && <Dialog titleId="discover-all-tags" className="form-dialog" onClose={() => setAllTags(false)}>
        <div className="dialog-panel discover-dialog-panel">
          <h2 id="discover-all-tags">Tags</h2>
          <div className="discover-tags">{risingTags.map(([name]) => <button type="button" key={name} onClick={() => chooseTag(name)}># {name}</button>)}</div>
          <button type="button" className="button" onClick={() => setAllTags(false)}>Close</button>
        </div>
      </Dialog>}
    </div>
  );
}
