export const smallScreenMQ = window.matchMedia(
  '(max-width: 819px), ((orientation: portrait) and (max-width: 1100px)), ((orientation: landscape) and (max-height: 500px))'
);
export const reducedMotionMQ = window.matchMedia('(prefers-reduced-motion: reduce)');

export const isSmallScreen = () => smallScreenMQ.matches;
export const isPortraitSmall = () => isSmallScreen() && window.innerHeight > window.innerWidth;
export const isReducedMotion = () => reducedMotionMQ.matches;
