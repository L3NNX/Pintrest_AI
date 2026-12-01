import { Search } from 'lucide-react';
import type { User } from '../types';

type View = 'landing' | 'feed' | 'profile';

interface NavbarProps {
  user: User | null;
  activeTab: View;
  searchQuery: string;
  onSearchChange: (query: string) => void;
  onTabChange: (view: View) => void;
  onOpenCreate: () => void;
  onOpenAuth: () => void;
  onLogout: () => void;
}

export function Navbar({ user, activeTab, searchQuery, onSearchChange, onTabChange, onOpenCreate, onOpenAuth, onLogout }: NavbarProps) {
  return (
    <header className="site-width peach-nav">
      {activeTab === 'landing' ? (
        <a className="wordmark" href="#top">Atelier</a>
      ) : (
        <button className="wordmark" type="button" onClick={() => onTabChange('landing')}>Atelier</button>
      )}
      {activeTab === 'landing' ? (
        <nav className="peach-nav-links" aria-label="Main navigation">
          <a href="#how">How it works</a><a href="#wall">Gallery</a><a href="#hosted">Self-hosted</a><a href="#faq">FAQ</a>
        </nav>
      ) : (
        <form className="peach-search" role="search" onSubmit={(event) => event.preventDefault()}>
          <Search size={18} aria-hidden="true" />
          <input
            id="gallery-search"
            type="search"
            value={searchQuery}
            placeholder="Search images"
            aria-label="Search images"
            onChange={(event) => onSearchChange(event.target.value)}
          />
        </form>
      )}
      <nav className="peach-account" aria-label="Account navigation">
        {user ? (
          <>
            {activeTab === 'profile' ? (
              <>
                <button type="button" onClick={() => onTabChange('feed')}>Gallery</button>
                <button type="button" onClick={onLogout}>Log out</button>
              </>
            ) : (
              <button type="button" onClick={() => onTabChange('profile')}>Profile</button>
            )}
            <button className="button button-dark" type="button" onClick={onOpenCreate}>Upload</button>
          </>
        ) : (
          <>
            <button type="button" onClick={onOpenAuth}>Log in</button>
            <button className="button button-dark" type="button" onClick={onOpenCreate}>Get started</button>
          </>
        )}
      </nav>
    </header>
  );
}
