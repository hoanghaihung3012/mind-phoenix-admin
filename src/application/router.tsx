import React, { useSyncExternalStore } from 'react';

const NAVIGATE_EVENT = 'app:navigate';

/** "/live-rubik/" and "/live-rubik" are the same page. */
const getPath = () => window.location.pathname.replace(/\/+$/, '') || '/';

function subscribe(onChange: () => void) {
  window.addEventListener('popstate', onChange);
  window.addEventListener(NAVIGATE_EVENT, onChange);
  return () => {
    window.removeEventListener('popstate', onChange);
    window.removeEventListener(NAVIGATE_EVENT, onChange);
  };
}

export function navigate(to: string) {
  if (to === getPath()) return;
  window.history.pushState(null, '', to);
  window.dispatchEvent(new Event(NAVIGATE_EVENT));
  window.scrollTo(0, 0);
}

export const usePath = () => useSyncExternalStore(subscribe, getPath);

/** A real link, so opening in a new tab and copying the address work as usual. */
export const Link: React.FC<React.AnchorHTMLAttributes<HTMLAnchorElement> & { to: string }> = ({
  to,
  onClick,
  ...props
}) => (
  <a
    {...props}
    href={to}
    onClick={event => {
      onClick?.(event);
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) {
        return;
      }
      event.preventDefault();
      navigate(to);
    }}
  />
);
