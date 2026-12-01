import '../site-nav.css';
import BagDrawer from '../../bag/components/BagDrawer';
import { bagCount, bagDrawer, useBag } from '../../../shared/lib/bagStore';

// Absolute hashes: the same links work from the home page and from game pages.
const LINKS = [
  { href: '/#hall', label: 'القاعة' },
  { href: '/#collection', label: 'الألعاب' },
  { href: '/bundles', label: 'الباقات' },
  { href: '/rules', label: 'القواعد' },
];

export default function SiteNav() {
  const count = bagCount(useBag());
  return (
    <>
      <a className="gn-skip" href="#main">تخطّى للمحتوى</a>
      <header className="gn-nav">
        <a className="gn-nav-logo" href="/#top">
          <img id="gn-nav-logo-img" src="/brand/logo.webp" alt="Game Night، ليلة لعب" width={1262} height={641} />
        </a>
        <nav className="gn-nav-links" aria-label="التنقل الرئيسي">
          {LINKS.map((l) => (
            <a key={l.href} href={l.href}>
              {l.label}
            </a>
          ))}
        </nav>
        <button type="button" className="gn-nav-bag" aria-label={`افتح السلة، ${count} عناصر`} onClick={bagDrawer.open}>
          <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M6 7h12l1 13H5L6 7z" />
            <path d="M9 7V5a3 3 0 0 1 6 0v2" />
          </svg>
          <span className="gn-nav-badge" key={count}>{count.toLocaleString('ar-EG')}</span>
        </button>
      </header>
      <BagDrawer />
    </>
  );
}
