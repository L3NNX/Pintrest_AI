import { useState } from 'react';

import { PinCard } from './PinCard';
import { MoodBoard } from './MoodBoard';
import type { Post, User } from '../types';

interface ProfileViewProps {
  user: User;
  onPinClick: (pin: Post) => void;
  onLike: (id: string) => void;
  onOpenCreate: () => void;
  savedPins: ReadonlySet<string>;
  onSave: (id: string) => void;
}

export function ProfileView({ user, onPinClick, onLike, onOpenCreate, savedPins, onSave }: ProfileViewProps) {
  const [failedAvatar, setFailedAvatar] = useState('');
  const name = user.fullname || user.username;
  const pins = (user.posts ?? []).map((pin) => ({ ...pin, user }));

  return (
    <div className="archive-page">
      <div className="site-width">
        <header className="collection-header">
          <div className="collection-avatar" aria-hidden="true">
            {user.dp && user.dp !== failedAvatar
              ? <img src={user.dp} alt="" onError={() => setFailedAvatar(user.dp ?? '')} />
              : name.trim().slice(0, 1).toUpperCase()}
          </div>
          <div className="collection-identity">
            <h1>{name}</h1>
            <p><span>@{user.username}</span><span>{pins.length} {pins.length === 1 ? 'print' : 'prints'}</span></p>
          </div>
        </header>
      </div>
      {pins.length ? (
        <MoodBoard key={user._id} owner={user._id} prints={pins.map((pin) => ({
          id: pin._id,
          label: pin.imageText || 'image',
          card: <PinCard pin={pin} onClick={onPinClick} onLike={onLike} currentUserId={user._id} saved={savedPins.has(pin._id)} onSave={onSave} />,
        }))} />
      ) : (
        <div className="site-width">
          <div className="collector-empty">
            <h2>Start with one image.</h2>
            <button type="button" className="button button-dark" onClick={onOpenCreate}>Upload your first print</button>
          </div>
        </div>
      )}
    </div>
  );
}
