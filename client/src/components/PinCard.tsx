import { useState } from 'react';
import { Bookmark, Heart, ImageOff, Share2 } from 'lucide-react';
import type { Post } from '../types';

interface PinCardProps {
  pin: Post;
  onClick: (pin: Post, source?: HTMLElement | null) => void;
  onLike: (pinId: string) => void;
  currentUserId?: string;
  saved: boolean;
  showCreator?: boolean;
  onSave: (id: string) => void;
}

export function PinCard({ pin, onClick, onLike, currentUserId, saved, onSave, showCreator }: PinCardProps) {
  const [failedImage, setFailedImage] = useState('');
  const [copyStatus, setCopyStatus] = useState('');
  const title = pin.imageText?.trim() || 'Untitled image';
  const liked = !!currentUserId && !!pin.likes?.includes(currentUserId);
  const count = pin.likes?.length ?? 0;
  const image = failedImage === pin.image
    ? <span className="pin-unavailable"><ImageOff size={21} aria-hidden="true" /> Image unavailable</span>
    : <img className="pin-img" src={pin.image} alt="" loading="lazy" decoding="async" onError={() => setFailedImage(pin.image)} />;

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(pin.image);
      setCopyStatus('Link copied');
    } catch {
      setCopyStatus('Could not copy link');
    }
  }

  return (
    <article className="pin-card">
      <button type="button" className="pin-open" aria-label={'View ' + title} onClick={(event) => onClick(pin, event.currentTarget)}>
        {showCreator ? (
          <>
            <span className="editorial-image">{image}</span>
            <span className="editorial-caption">
              {pin.user?.username && <span className="pin-credit">@{pin.user.username}</span>}
              <span className="pin-caption" title={title}>{title}</span>
            </span>
          </>
        ) : (
          <>{image}<span className="pin-caption" title={title}>{title}</span></>
        )}
      </button>
      <div className="pin-overlay" aria-label="Image actions">
        <button type="button" aria-label={liked ? 'Unlike image' : 'Like image'} aria-pressed={liked} onClick={() => onLike(pin._id)}>
          <Heart size={16} fill={liked ? 'currentColor' : 'none'} aria-hidden="true" />
          {count > 0 && count}
        </button>
        <button type="button" aria-label={saved ? 'Remove saved image' : 'Save image'} aria-pressed={saved} onClick={() => onSave(pin._id)}>
          <Bookmark size={16} fill={saved ? 'currentColor' : 'none'} aria-hidden="true" />
        </button>
        <button type="button" aria-label="Copy image link" onClick={copyLink}><Share2 size={16} aria-hidden="true" /></button>
      </div>
      <span className="sr-only" role="status">{copyStatus}</span>
    </article>
  );
}
