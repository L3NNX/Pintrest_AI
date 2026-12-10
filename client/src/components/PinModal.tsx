import { useLayoutEffect, useRef, useState } from 'react';
import { Bookmark, Heart, ImageOff, X } from 'lucide-react';
import { Dialog } from './Dialog';
import type { Post } from '../types';

interface PinModalProps {
  pin: Post | null;
  source: HTMLElement | null;
  onClose: () => void;
  onLike: (id: string) => void;
  currentUserId?: string;
  saved: boolean;
  onSave: (id: string) => void;
}

function thumbnailTransform(dialog: HTMLDialogElement, source: HTMLElement | null) {
  const rect = (source?.querySelector('img') ?? source)?.getBoundingClientRect();
  const box = dialog.getBoundingClientRect();
  if (!rect?.width || !box.width || rect.bottom < 0 || rect.top > innerHeight) return 'scale(.94)';
  const x = rect.left + rect.width / 2 - box.left - box.width / 2;
  const y = rect.top + rect.height / 2 - box.top - box.height / 2;
  return `translate(${x}px, ${y}px) scale(${Math.min(1, rect.width / box.width)})`;
}

export function PinModal({ pin, source, onClose, onLike, currentUserId, saved, onSave }: PinModalProps) {
  const [failedImage, setFailedImage] = useState('');
  const [copyStatus, setCopyStatus] = useState('');
  const [back, setBack] = useState(false);
  const detail = useRef<HTMLDivElement>(null);
  const animation = useRef<Animation | null>(null);
  const closing = useRef(false);
  const touchStart = useRef<number | null>(null);

  useLayoutEffect(() => {
    const dialog = detail.current?.closest('dialog');
    if (!dialog || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    animation.current = dialog.animate([
      { transform: thumbnailTransform(dialog, source), opacity: .25 },
      { transform: 'none', opacity: 1 },
    ], { duration: 360, easing: 'cubic-bezier(.2,.8,.2,1)' });
    return () => animation.current?.cancel();
  }, [source]);

  if (!pin) return null;

  const title = pin.imageText?.trim() || 'Untitled image';
  const liked = !!currentUserId && !!pin.likes?.includes(currentUserId);
  const creator = pin.user?.fullname || pin.user?.username;
  const date = new Date(pin.createdAt);

  function close() {
    if (closing.current) return;
    closing.current = true;
    const dialog = detail.current?.closest('dialog');
    if (!dialog || matchMedia('(prefers-reduced-motion: reduce)').matches) return onClose();
    const start = getComputedStyle(dialog).transform;
    animation.current?.cancel();
    animation.current = dialog.animate([
      { transform: start, opacity: 1 },
      { transform: thumbnailTransform(dialog, source), opacity: 0 },
    ], { duration: 230, easing: 'ease-in', fill: 'forwards' });
    animation.current.onfinish = onClose;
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
      <div className="image-detail" ref={detail}>
        <figure className="image-mat" onPointerDown={(event) => {
          if (event.pointerType === 'touch') {
            touchStart.current = event.clientY;
            event.currentTarget.setPointerCapture(event.pointerId);
          }
        }} onPointerCancel={() => { touchStart.current = null; }} onPointerUp={(event) => {
          if (touchStart.current !== null && event.clientY - touchStart.current > 75) close();
          touchStart.current = null;
        }}>
          <div className="print-turn" data-back={back}>
          <div className="print-front" aria-hidden={back}>
          {failedImage === pin.image ? (
            <span className="pin-unavailable"><ImageOff size={26} aria-hidden="true" /> Image unavailable</span>
          ) : (
            <img src={pin.image} alt={title} onError={() => setFailedImage(pin.image)} />
          )}
          </div>
          <div className="print-reverse" aria-hidden={!back}><div><strong>{title}</strong>{creator && <p>By {creator}</p>}{Number.isFinite(date.getTime()) && <p>{date.toLocaleDateString(undefined, { dateStyle: 'long' })}</p>}</div></div>
          </div>
        </figure>
        <div className="dialog-panel">
          <div className="dialog-heading">
            <button type="button" className="icon-button detail-close" aria-label="Close image" onClick={close}><X size={20} /></button>
          </div>
          <h2 id="pin-title">{title}</h2>
          {creator && <p className="detail-credit">By {creator}</p>}
          {Number.isFinite(date.getTime()) && <time dateTime={date.toISOString()}>{date.toLocaleDateString(undefined, { dateStyle: 'long' })}</time>}
          <button type="button" className="text-link print-flip" aria-pressed={back} onClick={() => setBack(!back)}>{back ? 'Show front' : 'Show back'}</button>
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
            <button className="text-link" type="button" onClick={() => copyLink(pin.image)}>Copy link</button>
          </div>
          <p className="copy-status" role="status">{copyStatus}</p>
        </div>
      </div>
    </Dialog>
  );
}
