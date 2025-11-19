
import React, { useState } from 'react';
import Logo from '@/components/logo';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { BackgroundSlideshow } from '@/components/background-slideshow';

export default function Landing() {
  const [testerCode, setTesterCode] = useState('');
  const [showTesterInput, setShowTesterInput] = useState(false);

  const handleTesterSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (testerCode.trim() === 'nestsen1980') {
      window.location.href = 'https://beta.highflyve.com';
    } else {
      alert('Invalid tester code');
      setTesterCode('');
    }
  };

  return (
    <div className="min-h-screen relative overflow-hidden">
      {/* Background */}
      <div className="absolute inset-0 z-0">
        <BackgroundSlideshow />
      </div>

      {/* Content */}
      <div className="relative z-10 min-h-screen flex flex-col items-center justify-center p-4 sm:p-6 md:p-8">
        <div className="text-center max-w-4xl mx-auto w-full">
          {/* Logo */}
          <div className="flex justify-center mb-6 sm:mb-8">
            <div className="w-16 h-16 sm:w-20 sm:h-20 md:w-24 md:h-24">
              <img 
                src="/high-flyve-logo.png" 
                alt="High Flyve Logo" 
                className="w-full h-full object-contain"
                onError={(e) => {
                  // Fallback to a simple text logo if image fails
                  const fallback = document.createElement('div');
                  fallback.className = 'w-full h-full bg-gradient-to-br from-blue-500 to-purple-600 rounded-full flex items-center justify-center text-white font-bold text-lg sm:text-xl md:text-2xl';
                  fallback.textContent = 'HF';
                  e.currentTarget.parentElement?.appendChild(fallback);
                  e.currentTarget.style.display = 'none';
                }}
              />
            </div>
          </div>

          {/* Brand Name */}
          <h1 className="text-4xl sm:text-6xl md:text-8xl font-bold mb-6 sm:mb-8 bg-gradient-to-r from-blue-600 via-purple-600 to-pink-600 bg-clip-text text-transparent px-4">
            High Flyve
          </h1>

          {/* Main Message */}
          <div className="bg-white/90 backdrop-blur-sm rounded-2xl p-6 sm:p-8 md:p-12 shadow-2xl mb-6 sm:mb-8 mx-4 sm:mx-0">
            <h2 className="text-2xl sm:text-3xl md:text-5xl font-bold text-gray-800 mb-4 sm:mb-6">
              Something Exciting is Coming
            </h2>
            <p className="text-lg sm:text-xl md:text-2xl text-gray-600 mb-4 sm:mb-6">
              For Group Travel Organisation and Coordination
            </p>
            <div className="flex flex-col sm:flex-row justify-center items-center space-y-2 sm:space-y-0 sm:space-x-4 text-gray-500 text-base sm:text-lg">
              <div className="flex items-center space-x-2">
                <span className="text-xl sm:text-2xl">✈️</span>
                <span>Plan Together</span>
              </div>
              <div className="hidden sm:block w-px h-6 bg-gray-300"></div>
              <div className="flex items-center space-x-2">
                <span className="text-xl sm:text-2xl">🌍</span>
                <span>Travel Smart</span>
              </div>
              <div className="hidden sm:block w-px h-6 bg-gray-300"></div>
              <div className="flex items-center space-x-2">
                <span className="text-xl sm:text-2xl">👥</span>
                <span>Stay Connected</span>
              </div>
            </div>
          </div>

          {/* Tester Access */}
          <div className="flex justify-center">
            {!showTesterInput ? (
              <Button
                variant="ghost"
                onClick={() => setShowTesterInput(true)}
                className="text-white/70 hover:text-white hover:bg-white/10 transition-all duration-300"
              >
                Testers
              </Button>
            ) : (
              <form onSubmit={handleTesterSubmit} className="bg-white/90 backdrop-blur-sm rounded-lg p-4 shadow-lg w-full max-w-sm mx-auto">
                <div className="flex flex-col sm:flex-row items-center gap-3">
                  <Input
                    type="text"
                    placeholder="Enter tester code"
                    value={testerCode}
                    onChange={(e) => setTesterCode(e.target.value)}
                    className="w-full sm:min-w-48"
                    autoComplete="off"
                    autoFocus
                  />
                  <div className="flex gap-2 w-full sm:w-auto">
                    <Button type="submit" size="sm" className="flex-1 sm:flex-none">
                      Access
                    </Button>
                    <Button 
                      type="button" 
                      variant="ghost" 
                      size="sm"
                      className="flex-1 sm:flex-none"
                      onClick={() => {
                        setShowTesterInput(false);
                        setTesterCode('');
                      }}
                    >
                      Cancel
                    </Button>
                  </div>
                </div>
              </form>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="absolute bottom-4 sm:bottom-8 left-1/2 transform -translate-x-1/2 px-4">
          <p className="text-white/60 text-xs sm:text-sm text-center">
            © 2025 High Flyve. Coming Soon.
          </p>
        </div>
      </div>
    </div>
  );
}
