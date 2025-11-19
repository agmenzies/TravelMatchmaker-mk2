import React, { useState, useEffect } from 'react';
import { Link, useLocation } from 'wouter';
import { Plane, MapPin, Users, Settings, LogOut, Menu, X, Globe } from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Dialog, DialogContent, DialogTrigger, DialogTitle } from '@/components/ui/dialog';
import { MultiAuthSignIn } from './multi-auth-signin';
import Logo from '@/components/logo';

export function TravelHeader() {
  const [isScrolled, setIsScrolled] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [location] = useLocation();

  // Check if user is authenticated
  const { data: user } = useQuery({
    queryKey: ['/api/auth/user'],
    retry: false,
  });

  // Handle scroll effect
  useEffect(() => {
    const handleScroll = () => {
      const scrolled = window.scrollY > 20;
      setIsScrolled(scrolled);
    };

    window.addEventListener('scroll', handleScroll);
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  const navigation = [
    { name: 'Find', href: '/', icon: Globe },
    { name: 'Travel Management', href: '/search-history', icon: MapPin },
    { name: 'About', href: '/about', icon: MapPin },
    { name: 'Profile', href: '/profile', icon: Users },
  ];

  const handleGoogleAuth = () => {
    window.location.href = '/api/auth/google';
  };

  const handleLogout = () => {
    window.location.href = '/api/auth/logout';
  };

  return (
    <header className={`fixed top-0 w-full z-40 transition-all duration-300 gradient-shift ${
      isScrolled 
        ? 'bg-gradient-to-r from-flyve-navy/95 via-flyve-teal/95 to-flyve-sky/95 backdrop-blur-md py-1 shadow-lg' 
        : 'bg-gradient-to-r from-flyve-navy-dark via-flyve-teal to-flyve-sky py-4 shadow-xl'
    }`}>
      <div className="container mx-auto px-4">
        <div className="flex items-center justify-between">
          {/* Logo */}
          <Link href="/">
            <div className={`flex items-center space-x-2 cursor-pointer group transition-all duration-300 ${
              isScrolled ? 'scale-90' : 'scale-100'
            }`}>
              <div className="text-white ml-16 sm:ml-20 md:ml-24">
                <h1 className={`font-bold tracking-wider transition-all duration-300 ${
                  isScrolled ? 'text-lg' : 'text-xl md:text-2xl'
                }`}>
                  Discover Together
                </h1>
                <p className={`text-white/80 transition-all duration-300 ${
                  isScrolled ? 'text-xs hidden md:block' : 'text-sm'
                }`}>
                  Where's best for you?
                </p>
              </div>
            </div>
          </Link>

          {/* Desktop Navigation */}
          <nav className="hidden md:flex items-center space-x-6">
            {navigation.map((item) => {
              const Icon = item.icon;
              const isActive = location === item.href;
              return (
                <Link key={item.name} href={item.href}>
                  <div className={`flex items-center space-x-2 px-4 py-2 rounded-full transition-all duration-300 cursor-pointer
                    ${isActive 
                      ? 'bg-white/20 text-white shadow-lg pulse-glow' 
                      : 'text-white/80 hover:text-white hover:bg-white/10'
                    } hover:scale-105 active:scale-95`}>
                    <Icon className="h-4 w-4" />
                    <span className={`font-medium transition-all duration-300 ${
                      isScrolled ? 'text-sm' : 'text-base'
                    }`}>
                      {item.name}
                    </span>
                  </div>
                </Link>
              );
            })}
          </nav>

          {/* Oversized Logo on Left - Independent of Bar Size */}
          <div className="absolute left-4 top-0 overflow-visible">
            <img 
              src="/high-flyve-logo.png" 
              alt="High Flyve Logo" 
              className={`rounded-full object-cover shadow-2xl transition-all duration-500 relative z-50 ${
                isScrolled ? 'h-16 w-16 sm:h-20 sm:w-20 md:h-24 md:w-24' : 'h-20 w-20 sm:h-24 sm:w-24 md:h-32 md:w-32 lg:h-36 lg:w-36'
              }`}
              style={{ 
                marginTop: isScrolled ? '-16px' : '-20px',
                marginBottom: isScrolled ? '-40px' : '-48px',
                marginLeft: '-12px'
              }}
              onError={(e) => {
                console.error('Logo failed to load, showing fallback');
                const fallback = document.createElement('div');
                fallback.className = `rounded-full bg-gradient-to-br from-blue-500 to-purple-600 flex items-center justify-center text-white font-bold shadow-2xl ${
                  isScrolled ? 'h-16 w-16 sm:h-20 sm:w-20 md:h-24 md:w-24 text-xs sm:text-sm' : 'h-20 w-20 sm:h-24 sm:w-24 md:h-32 md:w-32 lg:h-36 lg:w-36 text-sm sm:text-base'
                }`;
                fallback.style.marginTop = isScrolled ? '-16px' : '-20px';
                fallback.style.marginBottom = isScrolled ? '-40px' : '-48px';
                fallback.style.marginLeft = '-12px';
                fallback.style.position = 'relative';
                fallback.style.zIndex = '50';
                fallback.innerHTML = 'HF';
                e.currentTarget.parentElement?.appendChild(fallback);
                e.currentTarget.style.display = 'none';
              }}
              onLoad={() => {
                console.log('Logo loaded successfully');
              }}
            />
          </div>

          {/* User Menu */}
          <div className="flex items-center space-x-4">
            {user ? (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button
                    variant="ghost"
                    className="relative h-10 w-10 rounded-full bg-white/10 hover:bg-white/20 transition-all duration-300 hover:scale-105 active:scale-95"
                  >
                    <Avatar className="h-8 w-8">
                      <AvatarImage src={user.profileImageUrl} alt={user.firstName} />
                      <AvatarFallback className="bg-gradient-to-br from-blue-500 to-purple-500 text-white">
                        {user.firstName?.[0] || user.email?.[0] || 'U'}
                      </AvatarFallback>
                    </Avatar>
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent className="w-56 bg-white/95 backdrop-blur-md" align="end">
                  <DropdownMenuItem>
                    <Users className="mr-2 h-4 w-4" />
                    <span>Profile</span>
                  </DropdownMenuItem>
                  <DropdownMenuItem>
                    <Settings className="mr-2 h-4 w-4" />
                    <span>Settings</span>
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem onClick={handleLogout}>
                    <LogOut className="mr-2 h-4 w-4" />
                    <span>Log out</span>
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            ) : (
              <Dialog>
                <DialogTrigger asChild>
                  <Button
                    className="bg-white/20 hover:bg-white/30 text-white border-white/30 hover:border-white/50 transition-all duration-300 hover:scale-105 active:scale-95"
                    variant="outline"
                  >
                    Sign In
                  </Button>
                </DialogTrigger>
                <DialogContent className="sm:max-w-md">
                  <DialogTitle className="sr-only">Sign In</DialogTitle>
                  <MultiAuthSignIn 
                    title="Welcome to High Flyve"
                    description="Sign in to access collaborative travel planning features"
                  />
                </DialogContent>
              </Dialog>
            )}

            {/* Mobile Menu Toggle */}
            <Button
              variant="ghost"
              size="icon"
              className="md:hidden text-white hover:bg-white/10 transition-all duration-300 hover:scale-105 active:scale-95"
              onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
            >
              {isMobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </Button>
          </div>
        </div>

        {/* Mobile Menu */}
        {isMobileMenuOpen && (
          <div className="md:hidden mt-4 pb-4 border-t border-white/20">
            <nav className="flex flex-col space-y-2 pt-4">
              {navigation.map((item) => {
                const Icon = item.icon;
                const isActive = location === item.href;
                return (
                  <Link key={item.name} href={item.href}>
                    <div 
                      className={`flex items-center space-x-3 px-4 py-3 rounded-lg transition-all duration-300 cursor-pointer
                        ${isActive 
                          ? 'bg-white/20 text-white' 
                          : 'text-white/80 hover:text-white hover:bg-white/10'
                        } active:scale-95`}
                      onClick={() => setIsMobileMenuOpen(false)}
                    >
                      <Icon className="h-5 w-5" />
                      <span className="font-medium">{item.name}</span>
                    </div>
                  </Link>
                );
              })}
            </nav>
          </div>
        )}
      </div>

      {/* Animated background elements */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div className="absolute -top-4 -right-4 w-24 h-24 bg-white/5 rounded-full float-animation" />
        <div className="absolute top-8 left-1/4 w-16 h-16 bg-white/5 rounded-full float-animation" style={{ animationDelay: '1s' }} />
        <div className="absolute -bottom-2 left-1/3 w-20 h-20 bg-white/5 rounded-full float-animation" style={{ animationDelay: '0.5s' }} />
      </div>
    </header>
  );
}