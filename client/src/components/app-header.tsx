import { Link } from "wouter";
import { AuthHeader } from "@/components/auth-header";
import { Plane, Search, History, User, Code } from "lucide-react";

interface AppHeaderProps {
  title?: string;
  icon?: React.ReactNode;
  className?: string;
}

export function AppHeader({ title = "Discover Together", icon, className = "" }: AppHeaderProps) {
  return (
    <header className={`bg-white shadow-sm border-b ${className} overflow-visible`}>
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex justify-between items-center py-4 overflow-visible">
          <div className="flex items-center space-x-4">
            <Link href="/" className="flex items-center space-x-3">
              <span className="text-xl font-bold text-gray-900 bg-gradient-to-r from-blue-600 to-purple-600 bg-clip-text text-transparent">Discover Together</span>
            </Link>
            
            {/* Navigation Menu */}
            <nav className="hidden md:flex items-center space-x-1">
              <Link href="/" className="px-3 py-2 rounded-md text-sm font-medium text-gray-700 hover:text-blue-600 hover:bg-blue-50 transition-colors">
                <Search className="h-4 w-4 inline mr-1" />
                Search
              </Link>
              <Link href="/search-history" className="px-3 py-2 rounded-md text-sm font-medium text-gray-700 hover:text-blue-600 hover:bg-blue-50 transition-colors">
                <History className="h-4 w-4 inline mr-1" />
                History
              </Link>
              <Link href="/profile" className="px-3 py-2 rounded-md text-sm font-medium text-gray-700 hover:text-blue-600 hover:bg-blue-50 transition-colors">
                <User className="h-4 w-4 inline mr-1" />
                Profile
              </Link>
              <Link href="/amadeus-demo" className="px-3 py-2 rounded-md text-sm font-medium text-gray-700 hover:text-blue-600 hover:bg-blue-50 transition-colors">
                <Code className="h-4 w-4 inline mr-1" />
                API Demo
              </Link>
            </nav>
          </div>
          <div className="flex items-center space-x-4 relative">
            <AuthHeader />
            <div className="relative overflow-visible">
              <img 
                src="/high-flyve-logo.png" 
                alt="High Flyve Logo" 
                className="h-16 w-16 sm:h-20 sm:w-20 md:h-24 md:w-24 rounded-full object-cover shadow-2xl transition-all duration-300 relative z-50"
                style={{ 
                  marginTop: '-12px', 
                  marginBottom: '-12px',
                  marginRight: '-8px' 
                }}
                onError={(e) => {
                  console.error('Logo failed to load, showing fallback');
                  const fallback = document.createElement('div');
                  fallback.className = 'h-16 w-16 sm:h-20 sm:w-20 md:h-24 md:w-24 rounded-full bg-gradient-to-br from-blue-500 to-purple-600 flex items-center justify-center text-white font-bold text-xs shadow-2xl';
                  fallback.style.marginTop = '-12px';
                  fallback.style.marginBottom = '-12px';
                  fallback.style.marginRight = '-8px';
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
          </div>
        </div>
      </div>
    </header>
  );
}