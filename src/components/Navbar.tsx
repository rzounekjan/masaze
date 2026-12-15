import { useState } from 'react';
import { Menu, X } from 'lucide-react';

interface NavbarProps {
  onNavigateSection: (sectionId: string) => void;
  onStartBooking: () => void;
}

const NAV_LINKS = [
  { id: 'sluzby', label: 'Služby' },
  { id: 'metoda', label: 'Metoda' },
  { id: 'cenik', label: 'Ceník' },
  { id: 'clanky', label: 'Články' },
  { id: 'kontakt', label: 'Kontakt' },
] as const;

export function Navbar({ onNavigateSection, onStartBooking }: NavbarProps) {
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleLinkClick = (id: string) => {
    setMobileOpen(false);
    onNavigateSection(id);
  };

  return (
    <header className="sticky top-0 z-40 bg-[#F8F9F8]/95 backdrop-blur-md border-b border-[#E1E6E3]">
      <div className="max-w-[1200px] mx-auto px-4 sm:px-5 md:px-8 h-16 md:h-[72px] flex items-center justify-between gap-4 md:gap-8">
        {/* Zone 1: Single text element wordmark */}
        <button
          type="button"
          onClick={() => handleLinkClick('domu')}
          className="font-editorial text-xl sm:text-2xl md:text-[26px] font-semibold tracking-tight text-[#111A17] whitespace-nowrap shrink-0 cursor-pointer text-left"
        >
          Masáže na Ládví
        </button>

        {/* Zone 2: 5 concise single-line text nav links */}
        <nav
          aria-label="Hlavní navigace"
          className="hidden md:flex items-center gap-7 text-sm font-medium text-[#4A5852]"
        >
          {NAV_LINKS.map((link) => (
            <button
              key={link.id}
              type="button"
              onClick={() => handleLinkClick(link.id)}
              className="relative py-1 hover:text-[#111A17] transition-colors whitespace-nowrap shrink-0 cursor-pointer after:content-[''] after:absolute after:left-0 after:bottom-0 after:w-full after:h-[1px] after:bg-[#14533C] after:scale-x-0 hover:after:scale-x-100 after:origin-left after:transition-transform after:duration-200"
            >
              {link.label}
            </button>
          ))}
        </nav>

        {/* Zone 3: 1 primary CTA action */}
        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => {
              setMobileOpen(false);
              onStartBooking();
            }}
            className="hidden sm:inline-flex items-center justify-center px-5 py-2.5 text-sm font-medium text-white bg-[#14533C] hover:bg-[#0E3D2C] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Rezervovat termín
          </button>

          <button
            type="button"
            aria-label={mobileOpen ? 'Zavřít menu' : 'Otevřít menu'}
            aria-expanded={mobileOpen}
            onClick={() => setMobileOpen((prev) => !prev)}
            className="md:hidden inline-flex items-center justify-center w-11 h-11 text-[#111A17] border border-[#E1E6E3] bg-white cursor-pointer"
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {mobileOpen && (
        <div className="md:hidden border-t border-[#E1E6E3] bg-[#F8F9F8] px-4 sm:px-5 py-4">
          <nav className="flex flex-col gap-1" aria-label="Mobilní navigace">
            {NAV_LINKS.map((link) => (
              <button
                key={link.id}
                type="button"
                onClick={() => handleLinkClick(link.id)}
                className="w-full min-h-[44px] flex items-center text-left py-2.5 px-2 text-base font-medium text-[#111A17] border-b border-[#E1E6E3]/70 cursor-pointer"
              >
                {link.label}
              </button>
            ))}
            <button
              type="button"
              onClick={() => {
                setMobileOpen(false);
                onStartBooking();
              }}
              className="mt-4 w-full min-h-[44px] py-3 px-5 text-sm font-medium text-white bg-[#14533C] hover:bg-[#0E3D2C] transition-colors cursor-pointer"
            >
              Rezervovat termín online
            </button>
          </nav>
        </div>
      )}
    </header>
  );
}
