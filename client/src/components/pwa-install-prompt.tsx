
import { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Download, X } from 'lucide-react';

export default function PWAInstallPrompt() {
  const [deferredPrompt, setDeferredPrompt] = useState<any>(null);
  const [showPrompt, setShowPrompt] = useState(false);
  const [isInstalled, setIsInstalled] = useState(false);

  useEffect(() => {
    // Check if app is already installed
    const checkInstallStatus = () => {
      // Check for standalone mode (PWA is installed)
      const isStandalone = window.matchMedia('(display-mode: standalone)').matches;
      // Check for iOS standalone mode
      const isIOSStandalone = (window.navigator as any).standalone === true;
      // Check if running in PWA mode
      const isPWA = window.location.search.includes('source=pwa') || 
                    document.referrer.includes('android-app://') ||
                    window.matchMedia('(display-mode: standalone)').matches ||
                    (window.navigator as any).standalone;
      
      if (isStandalone || isIOSStandalone || isPWA) {
        setIsInstalled(true);
        return true;
      }
      return false;
    };

    // Don't show prompt if already installed
    if (checkInstallStatus()) {
      return;
    }

    // Check if user has already dismissed the prompt recently
    const dismissedTime = localStorage.getItem('pwa-install-dismissed');
    if (dismissedTime) {
      const dismissedDate = new Date(dismissedTime);
      const hoursSinceDismissed = (Date.now() - dismissedDate.getTime()) / (1000 * 60 * 60);
      if (hoursSinceDismissed < 24) { // Don't show for 24 hours after dismissal
        return;
      }
    }

    const handler = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e);
      setShowPrompt(true);
    };

    window.addEventListener('beforeinstallprompt', handler);

    // Listen for app installed event
    window.addEventListener('appinstalled', () => {
      setIsInstalled(true);
      setShowPrompt(false);
      setDeferredPrompt(null);
    });

    return () => {
      window.removeEventListener('beforeinstallprompt', handler);
      window.removeEventListener('appinstalled', () => {});
    };
  }, []);

  const handleInstall = async () => {
    if (!deferredPrompt) return;

    deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    
    if (outcome === 'accepted') {
      console.log('User accepted the install prompt');
    }
    
    setDeferredPrompt(null);
    setShowPrompt(false);
  };

  const handleDismiss = () => {
    setShowPrompt(false);
    // Store dismissal time to prevent showing for 24 hours
    localStorage.setItem('pwa-install-dismissed', new Date().toISOString());
  };

  // Don't show if already installed or no prompt available
  if (isInstalled || !showPrompt || !deferredPrompt) {
    return null;
  }

  return (
    <div className="fixed bottom-4 left-4 right-4 bg-primary text-primary-foreground p-4 rounded-lg shadow-lg z-50 md:left-auto md:right-4 md:w-80">
      <div className="flex items-start justify-between gap-3">
        <div className="flex-1">
          <h3 className="font-heading font-bold text-sm mb-1">Install High Flyve</h3>
          <p className="text-xs opacity-90">
            Install our app for quick access and offline features!
          </p>
        </div>
        <button 
          onClick={handleDismiss}
          className="text-primary-foreground/80 hover:text-primary-foreground"
        >
          <X size={16} />
        </button>
      </div>
      <div className="flex gap-2 mt-3">
        <Button 
          onClick={handleInstall}
          size="sm"
          variant="secondary"
          className="flex items-center gap-1"
        >
          <Download size={14} />
          Install
        </Button>
        <Button 
          onClick={handleDismiss}
          size="sm"
          variant="ghost"
          className="text-primary-foreground hover:text-primary-foreground/80"
        >
          Maybe later
        </Button>
      </div>
    </div>
  );
}
