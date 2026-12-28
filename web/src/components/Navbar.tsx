import { useEffect, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../lib/auth';
import { BrandLogo } from './BrandLogo';
import { Button, ButtonLink } from './Button';
import { Icon } from './Icon';

const NAV_LINKS = [
  { label: 'Product', to: '/product' },
  { label: 'Pricing', to: '/pricing' },
  { label: 'Security', to: '/security' },
  { label: 'Help', to: '/help' },
] as const;

export function Navbar() {
  const [menuOpen, setMenuOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();
  const { isAuthenticated, hasRole, logout } = useAuth();

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  useEffect(() => {
    setMenuOpen(false);
  }, [location.pathname, location.hash]);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 12);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  return (
    <header
      className={`sticky top-0 z-40 w-full transition-colors duration-base ease-standard ${
        scrolled || menuOpen
          ? 'border-b border-hairline bg-canvas/95 backdrop-blur'
          : 'border-b border-transparent bg-canvas/90 backdrop-blur'
      }`}
    >
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-space-4 sm:px-space-6 lg:px-space-8">
        <Link
          to="/"
          className="rounded-button focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-button"
          aria-label="payNEXT home"
        >
          <BrandLogo size="md" />
        </Link>

        <nav aria-label="Primary" className="hidden items-center gap-space-8 md:flex">
          {NAV_LINKS.map((link) => (
            <NavLink
              key={link.label}
              to={link.to}
              className={({ isActive }) =>
                `rounded-button px-space-1 py-space-1 text-body-sm transition-colors duration-fast ${
                  isActive
                    ? 'font-semibold text-brand-button'
                    : 'font-medium text-ink-secondary hover:text-ink'
                }`
              }
            >
              {link.label}
            </NavLink>
          ))}
        </nav>

        <div className="hidden items-center gap-space-3 md:flex">
          {isAuthenticated ? (
            <>
              <ButtonLink to="/dashboard" variant="ghost" size="sm">
                Dashboard
              </ButtonLink>
              {hasRole('admin') && (
                <ButtonLink to="/admin" variant="secondary" size="sm">
                  Admin
                </ButtonLink>
              )}
              <Button variant="ghost" size="sm" onClick={handleLogout}>
                Log out
              </Button>
            </>
          ) : (
            <>
              <ButtonLink to="/login" variant="ghost" size="sm">
                Log in
              </ButtonLink>
              <ButtonLink to="/signup" variant="primary" size="sm">
                Open a wallet
                <Icon
                  name="arrow-right"
                  size={16}
                  className="transition-transform duration-fast group-hover:translate-x-0.5"
                />
              </ButtonLink>
            </>
          )}
        </div>

        <button
          type="button"
          onClick={() => setMenuOpen((prev) => !prev)}
          aria-expanded={menuOpen}
          aria-controls="mobile-nav"
          aria-label={menuOpen ? 'Close menu' : 'Open menu'}
          className="inline-flex h-10 w-10 items-center justify-center rounded-button border border-hairline text-ink hover:bg-surface md:hidden"
        >
          <Icon name={menuOpen ? 'close' : 'menu'} size={20} />
        </button>
      </div>

      {menuOpen && (
        <nav
          id="mobile-nav"
          aria-label="Mobile"
          className="border-t border-hairline bg-canvas px-space-4 pb-space-6 pt-space-4 md:hidden"
        >
          <ul className="flex flex-col gap-space-1">
            {NAV_LINKS.map((link) => (
              <li key={link.label}>
                <NavLink
                  to={link.to}
                  className={({ isActive }) =>
                    `block rounded-button px-space-3 py-space-3 text-base transition-colors duration-fast ${
                      isActive
                        ? 'bg-brand-tint font-semibold text-brand-button'
                        : 'font-medium text-ink-secondary hover:bg-surface hover:text-ink'
                    }`
                  }
                >
                  {link.label}
                </NavLink>
              </li>
            ))}
          </ul>
          <div className="mt-space-4 flex flex-col gap-space-2 border-t border-hairline pt-space-4">
            {isAuthenticated ? (
              <>
                <ButtonLink to="/dashboard" variant="primary" fullWidth>
                  Dashboard
                </ButtonLink>
                {hasRole('admin') && (
                  <ButtonLink to="/admin" variant="secondary" fullWidth>
                    Admin console
                  </ButtonLink>
                )}
                <Button variant="secondary" fullWidth onClick={handleLogout}>
                  Log out
                </Button>
              </>
            ) : (
              <>
                <ButtonLink to="/login" variant="secondary" fullWidth>
                  Log in
                </ButtonLink>
                <ButtonLink to="/signup" variant="primary" fullWidth>
                  Open a wallet
                  <Icon name="arrow-right" size={16} />
                </ButtonLink>
              </>
            )}
          </div>
        </nav>
      )}
    </header>
  );
}
