import { useState } from 'react';
import { Link, NavLink, Outlet } from 'react-router-dom';

const linkClass = ({ isActive }: { isActive: boolean }) =>
  `block rounded px-3 py-2 text-sm ${isActive ? 'bg-accent text-white' : 'text-muted hover:bg-surface-alt hover:text-text'}`;

export default function Layout() {
  const [menuOpen, setMenuOpen] = useState(false);

  return (
    <div className="flex h-screen flex-col overflow-hidden bg-bg text-text">
      <header className="flex shrink-0 items-center gap-3 border-b border-border bg-surface px-4 py-3">
        <button
          onClick={() => setMenuOpen((open) => !open)}
          aria-label="Toggle menu"
          className="rounded p-1 text-text hover:bg-surface-alt"
        >
          <svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.5">
            <path d="M2 5h16M2 10h16M2 15h16" strokeLinecap="round" />
          </svg>
        </button>
        <Link to="/" className="font-semibold text-text hover:text-accent-2">
          PSN Games List
        </Link>
      </header>

      <div className="flex flex-1 overflow-hidden">
        {menuOpen && (
          <nav className="w-48 shrink-0 overflow-y-auto border-r border-border bg-surface p-3">
            <ul className="flex flex-col gap-1">
              <li>
                <NavLink to="/" end className={linkClass}>
                  Library
                </NavLink>
              </li>
              <li>
                <NavLink to="/config/games" className={linkClass}>
                  Config: Games
                </NavLink>
              </li>
              <li>
                <NavLink to="/config/transactions" className={linkClass}>
                  Config: Transactions
                </NavLink>
              </li>
              <li>
                <NavLink to="/graveyard" className={linkClass}>
                  Graveyard
                </NavLink>
              </li>
              <li>
                <NavLink to="/import-history" className={linkClass}>
                  Import History
                </NavLink>
              </li>
            </ul>
          </nav>
        )}

        <main className="flex-1 overflow-hidden">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
