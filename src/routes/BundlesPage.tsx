import { useEffect } from 'react';
import SiteNav from '../features/nav/components/SiteNav';
import SiteFooter from '../features/nav/components/SiteFooter';
import Bundles from '../features/shop/components/Bundles';
import '../features/shop/shop.css';

export default function BundlesPage() {
  useEffect(() => {
    document.documentElement.classList.add('gn-page');
    document.body.classList.add('gn-page');
    document.title = 'باقات الليلة | Game Night';
    window.scrollTo(0, 0);
    return () => {
      document.documentElement.classList.remove('gn-page');
      document.body.classList.remove('gn-page');
    };
  }, []);

  return (
    <>
      <SiteNav />
      <main id="main" className="gn-s-page">
        <Bundles />
      </main>
      <SiteFooter />
    </>
  );
}
