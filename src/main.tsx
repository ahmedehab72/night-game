import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import './index.css';
import './shared/styles/fonts.css';
import './shared/styles/tokens.css';

const root = document.getElementById('root')!;
createRoot(root).render(<App />);

// Take the static splash down as soon as a page has actually rendered (the intro, the table
// loader, or a lazy page's <main>), so a slow route never shows an empty screen.
const boot = document.getElementById('boot');
if (boot) {
  const hide = () => {
    boot.classList.add('is-out');
    window.setTimeout(() => boot.remove(), 400);
  };
  const ready = () => root.querySelector('.gn-intro, .gn-loader, main') !== null;
  if (ready()) {
    requestAnimationFrame(hide);
  } else {
    const mo = new MutationObserver(() => {
      if (ready()) {
        mo.disconnect();
        requestAnimationFrame(hide);
      }
    });
    mo.observe(root, { childList: true, subtree: true });
    window.setTimeout(() => {
      mo.disconnect();
      hide();
    }, 8000); // never leave it up forever
  }
}
