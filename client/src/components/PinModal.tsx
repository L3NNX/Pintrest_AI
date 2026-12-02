import { useState } from 'react';
import { Bookmark, Heart, ImageOff, X } from 'lucide-react';
import { Dialog } from './Dialog';
import type { Post } from '../types';

interface PinModalProps {
  pin: Post | null;
  onClose: () => void;
  onLike: (id: string) => void;
  currentUserId?: string;
  saved: boolean;
  onSave: (id: string) => void;
}

export function PinModal({ pin, onClose, onLike, currentUserId, saved, onSave }: PinModalProps) {
  const [failedImage, setFailedImage] = useState('');
  const [copyStatus, setCopyStatus] = useState('');
  if (!pin) return null;

  const title = pin.imageText?.trim() || 'Untitled image';
  const liked = !!currentUserId && !!pin.likes?.includes(currentUserId);
  const creator = pin.user?.fullname || pin.user?.username;
  const date = new Date(pin.createdAt);

  function close() {
    setCopyStatus('');
    onClose();
  }

  async function copyLink(image: string) {
    try {
      await navigator.clipboard.writeText(image);
      setCopyStatus('Image link copied.');
    } catch {
      setCopyStatus('Could not copy the link.');
    }
  }

  return (
    <Dialog titleId="pin-title" className="image-dialog" onClose={close}>
      <div className="image-detail">
        <figure className="image-mat">
          {failedImage === pin.image ? (
            <span className="pin-unavailable"><ImageOff size={26} aria-hidden="true" /> Image unavailable</span>
          ) : (
            <img src={pin.image} alt={title} onError={() => setFailedImage(pin.image)} />
          )}
        </figure>
        <div className="dialog-panel">
          <div className="dialog-heading">
            <button type="button" className="icon-button detail-close" aria-label="Close image" onClick={close}><X size={20} /></button>
          </div>
          <h2 id="pin-title">{title}</h2>
          {creator && <p className="detail-credit">By {creator}</p>}
          {Number.isFinite(date.getTime()) && <time dateTime={date.toISOString()}>{date.toLocaleDateString(undefined, { dateStyle: 'long' })}</time>}
          <div className="detail-actions">
            <button type="button" className="button" aria-pressed={liked} onClick={() => onLike(pin._id)}>
              <Heart size={16} fill={liked ? 'currentColor' : 'none'} aria-hidden="true" /> {liked ? 'Liked' : 'Like'} · {pin.likes?.length ?? 0}
            </button>
            <button type="button" className="button" aria-pressed={saved} onClick={() => onSave(pin._id)}>
              <Bookmark size={16} aria-hidden="true" /> {saved ? 'Saved' : 'Save'}
            </button>
          </div>
          <div className="detail-links">
            <a className="text-link" href={pin.image} target="_blank" rel="noreferrer">Open original</a>
            <button className="text-link" type="button" onClick={() => copyLink(pin.image)}>Copy image link</button>
          </div>
          <p className="copy-status" role="status">{copyStatus}</p>
        </div>
      </div>
    </Dialog>
  );
}
