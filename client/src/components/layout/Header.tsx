import { useState, useEffect, useRef } from "react";
import { Link, useLocation } from "wouter";
import { Button } from "@/components/ui/button";
import { Menu, X, User, LogIn } from "lucide-react";
import { cn } from "@/lib/utils";
import { useIsMobile } from "@/hooks/use-mobile";
import logoImage from "@assets/bcslogo (3)_1756309053901.png";

const navLinks = [
  { href: "/", label: "Home" },
  { href: "/about", label: "About Us" },
  { href: "/training-programs", label: "Training Programs" },
  { href: "/verify-certificate", label: "Verify Certificate" },
  { href: "/contact", label: "Contact" }
];

export default function Header() {
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [location] = useLocation();
  const [scrolled, setScrolled] = useState(false);
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const isMobile = useIsMobile();
  const menuRef = useRef<HTMLDivElement>(null);

  // Check if participant is logged in
  useEffect(() => {
    const participant = sessionStorage.getItem('participant');
    setIsLoggedIn(!!participant);
  }, [location]);

  // Close menu when route changes and scroll to top
  useEffect(() => {
    setIsMenuOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [location]);

  // Handle scrolling effects
  useEffect(() => {
    const handleScroll = () => {
      const isScrolled = window.scrollY > 10;
      if (isScrolled !== scrolled) {
        setScrolled(isScrolled);
      }
    };

    window.addEventListener("scroll", handleScroll);
    return () => window.removeEventListener("scroll", handleScroll);
  }, [scrolled]);

  // Prevent body scroll when mobile menu is open
  useEffect(() => {
    if (isMenuOpen) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = 'unset';
    }
    return () => {
      document.body.style.overflow = 'unset';
    };
  }, [isMenuOpen]);

  // Handle clicks outside the menu to close it
  useEffect(() => {
    const handleOutsideClick = (event: MouseEvent) => {
      const target = event.target as HTMLElement;
      // Check if click is on hamburger button or its children
      const isHamburgerButton = target.closest('[aria-label*="navigation menu"]');
      
      if (isMenuOpen && menuRef.current && !menuRef.current.contains(target) && !isHamburgerButton) {
        setIsMenuOpen(false);
      }
    };

    document.addEventListener("mousedown", handleOutsideClick);
    return () => document.removeEventListener("mousedown", handleOutsideClick);
  }, [isMenuOpen]);

  const toggleMenu = () => {
    setIsMenuOpen(!isMenuOpen);
  };

  const closeMenu = () => {
    setIsMenuOpen(false);
  };

  return (
    <header className={cn(
      "sticky top-0 z-50 w-full transition-all duration-300",
      scrolled 
        ? "bg-white bg-opacity-95 backdrop-blur-sm shadow-md" 
        : "bg-white shadow-sm"
    )}>
      <a 
        href="#main-content" 
        className="sr-only focus:not-sr-only focus:absolute focus:top-4 focus:left-4 focus:z-[60] focus:px-4 focus:py-2 focus:bg-primary focus:text-white focus:rounded-md focus:font-medium"
      >
        Skip to main content
      </a>
      <div className="container mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex justify-between items-center py-2">
          <Link href="/" className="flex items-center space-x-3">
            <img 
              src={logoImage} 
              alt="Bhumi Consultancy Services" 
              className="h-16 w-auto object-contain transition-transform hover:scale-105"
            />
            <div>
              <h1 className="text-primary text-xl font-bold tracking-tight">Bhumi Consultancy Services</h1>
              <p className="text-xs text-gray-600 font-medium">Professional Business Solutions</p>
            </div>
          </Link>
          
          {/* Desktop Nav */}
          <nav className="hidden md:flex items-center space-x-1 lg:space-x-2">
            {navLinks.map((link) => (
              <Link 
                key={link.href} 
                href={link.href}
                className={cn(
                  "px-3 py-2 rounded-md font-medium text-sm transition-all duration-300 border-b-2",
                  location === link.href 
                    ? "text-primary bg-primary/5 font-semibold border-primary" 
                    : "text-gray-700 hover:text-primary hover:bg-gray-50 border-transparent"
                )}
                aria-current={location === link.href ? "page" : undefined}
              >
                {link.label}
              </Link>
            ))}
            {isLoggedIn ? (
              <Link href="/participant/dashboard">
                <Button 
                  className="ml-2 font-medium shadow-sm"
                  size="sm"
                  variant="outline"
                >
                  <User className="h-4 w-4 mr-2" />
                  Dashboard
                </Button>
              </Link>
            ) : (
              <Link href="/participant/login">
                <Button 
                  className="ml-2 font-medium shadow-sm"
                  size="sm"
                >
                  <LogIn className="h-4 w-4 mr-2" />
                  Login
                </Button>
              </Link>
            )}
          </nav>
          
          {/* Mobile menu button */}
          <div className="md:hidden">
            <Button 
              variant="ghost" 
              size="icon" 
              onClick={(e) => {
                e.stopPropagation();
                toggleMenu();
              }}
              aria-label={isMenuOpen ? "Close navigation menu" : "Open navigation menu"}
              aria-expanded={isMenuOpen}
              className={cn(
                "text-gray-700 hover:bg-gray-100",
                isMenuOpen && "bg-gray-100"
              )}
            >
              {isMenuOpen ? <X size={24} /> : <Menu size={24} />}
            </Button>
          </div>
        </div>
        
        {/* Mobile Nav - with smooth animation */}
        <div 
          ref={menuRef}
          className={cn(
            "md:hidden overflow-hidden transition-all duration-300 border-t border-gray-100",
            isMenuOpen 
              ? "max-h-96 opacity-100" 
              : "max-h-0 opacity-0 border-t-0"
          )}
        >
          <div className="flex flex-col space-y-1 py-4">
            {navLinks.map((link) => (
              <Link 
                key={link.href} 
                href={link.href}
                className={cn(
                  "px-4 py-4 min-h-[48px] rounded-md font-medium transition-colors duration-200 active:bg-primary/10",
                  location === link.href 
                    ? "text-primary bg-primary/5 font-semibold" 
                    : "text-gray-700 hover:text-primary hover:bg-gray-50"
                )}
                onClick={closeMenu}
              >
                {link.label}
              </Link>
            ))}
            <div className="pt-2 pb-1 px-4">
              {isLoggedIn ? (
                <Link href="/participant/dashboard">
                  <Button className="w-full font-medium shadow-sm" variant="outline" onClick={closeMenu}>
                    <User className="h-4 w-4 mr-2" />
                    Dashboard
                  </Button>
                </Link>
              ) : (
                <Link href="/participant/login">
                  <Button className="w-full font-medium shadow-sm" onClick={closeMenu}>
                    <LogIn className="h-4 w-4 mr-2" />
                    Login
                  </Button>
                </Link>
              )}
            </div>
          </div>
        </div>
      </div>
    </header>
  );
}
