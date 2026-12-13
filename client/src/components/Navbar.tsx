import { Search } from 'lucide-react';
import type { User } from '../types';

interface NavbarProps {
  user: User | null;
  searchQuery: string;
  onSearchChange: (query: string) => void;
  onTabChange: (view: 'landing' | 'feed') => void;
  onOpenCreate: () => void;
  onOpenAuth: () => void;
  onLogout: () => void;
}

export function Navbar({ user, searchQuery, onSearchChange, onTabChange, onOpenCreate, onOpenAuth, onLogout }: NavbarProps) {
  return (
    <header className="site-width peach-nav">
      <button className="wordmark" type="button" onClick={() => onTabChange('landing')}>Atelier</button>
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
      <nav className="peach-account" aria-label="Account navigation">
        {user ? (
          <>
            <button type="button" onClick={() => onTabChange('feed')}>Gallery</button>
            <button type="button" onClick={onLogout}>Log out</button>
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
