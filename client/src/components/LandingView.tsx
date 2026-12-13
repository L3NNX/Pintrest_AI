import { useLayoutEffect, useRef, type MouseEvent } from 'react';
import markup from './landing/story.html?raw';
import { mountStory } from './landing/animateStory.js';
import './landing/story.css';

interface LandingViewProps {
  signedIn: boolean;
  onAccount: () => void;
  onUpload: () => void;
  onExplore: () => void;
}

export function LandingView({ signedIn, onAccount, onUpload, onExplore }: LandingViewProps) {
  const page = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const root = page.current;
    if (!root) return;

    // The bundled design's markup is static. Each mount owns its animation and DOM.
    root.innerHTML = markup;
    const unmountStory = mountStory(root);
    return () => {
      unmountStory();
      root.replaceChildren();
      root.removeAttribute('style');
      root.className = 'atelier-story';
    };
  }, []);

  useLayoutEffect(() => {
    const account = page.current?.querySelector('[data-action="account"]');
    if (account) account.textContent = signedIn ? 'My board' : 'Log in';
  }, [signedIn]);

  function handleClick(event: MouseEvent<HTMLDivElement>) {
    if (!(event.target instanceof Element) || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const action = event.target.closest<HTMLElement>('[data-action]')?.dataset.action;
    if (action === 'explore') {
      event.preventDefault();
      onExplore();
    } else if (action === 'account') {
      onAccount();
    } else if (action === 'upload') {
      onUpload();
    }
  }

  return <div className="atelier-story" ref={page} onClick={handleClick} />;
}
