import { PinCard } from './PinCard';
import type { Post } from '../types';

interface MasonryGridProps {
  pins: Post[];
  onPinClick: (pin: Post, source?: HTMLElement | null) => void;
  onLike: (id: string) => void;
  savedPins: ReadonlySet<string>;
  onSave: (id: string) => void;
  currentUserId?: string;
  loading?: boolean;
  error?: boolean;
  onRetry?: () => void;
  emptyTitle?: string;
  showCreator?: boolean;
}

export function MasonryGrid({ pins, onPinClick, onLike, savedPins, onSave, currentUserId, loading, error, onRetry, emptyTitle = 'The gallery is empty.', showCreator }: MasonryGridProps) {
  if (loading) {
    return (
      <div aria-busy="true" aria-label="Loading images" className="image-wall">
        {Array.from({ length: 8 }, (_, index) => <div key={index} className="gallery-placeholder skeleton" />)}
      </div>
    );
  }

  if (error) {
    return (
      <div className="gallery-message" role="status">
        <h3>The gallery couldn’t load.</h3>
        <button type="button" className="button" onClick={onRetry}>Try again</button>
      </div>
    );
  }

  if (!pins.length) return <div className="gallery-message"><h3>{emptyTitle}</h3></div>;

  return (
    <div className="image-wall">
      {pins.map((pin) => (
        <PinCard key={pin._id} pin={pin} onClick={onPinClick} onLike={onLike} currentUserId={currentUserId} saved={savedPins.has(pin._id)} onSave={onSave} showCreator={showCreator} />
      ))}
    </div>
  );
}
