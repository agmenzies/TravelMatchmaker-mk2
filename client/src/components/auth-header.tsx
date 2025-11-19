import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { 
  DropdownMenu, 
  DropdownMenuContent, 
  DropdownMenuItem, 
  DropdownMenuLabel, 
  DropdownMenuSeparator, 
  DropdownMenuTrigger 
} from "@/components/ui/dropdown-menu";
import { Dialog, DialogContent, DialogTrigger } from "@/components/ui/dialog";
import { useAuth } from "@/hooks/useAuth";
import { User, Settings, History, LogOut, Users } from "lucide-react";
import { Link } from "wouter";
import { MultiAuthSignIn } from "./multi-auth-signin";
import { useState } from "react";

export function AuthHeader() {
  const { user, isAuthenticated, isLoading } = useAuth();
  const [isSignInDialogOpen, setIsSignInDialogOpen] = useState(false);

  if (isLoading) {
    return <div className="h-10 w-10 animate-pulse bg-gray-200 rounded-full"></div>;
  }

  if (!isAuthenticated) {
    return (
      <Dialog open={isSignInDialogOpen} onOpenChange={setIsSignInDialogOpen}>
        <DialogTrigger asChild>
          <Button className="bg-blue-600 hover:bg-blue-700">
            Sign In
          </Button>
        </DialogTrigger>
        <DialogContent className="sm:max-w-md">
          <MultiAuthSignIn 
            title="Welcome to High Flyve"
            description="Sign in to access collaborative travel planning features"
          />
        </DialogContent>
      </Dialog>
    );
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" className="h-10 w-10 rounded-full">
          <Avatar className="h-8 w-8">
            <AvatarImage 
              src={user.picture || user.profileImage || user.image || user.avatar || ''} 
              alt={user.name || 'User'}
              onError={(e) => {
                console.log('Avatar image failed to load:', user);
                e.currentTarget.style.display = 'none';
              }}
            />
            <AvatarFallback className="bg-blue-500 text-white">
              {user.name ? user.name.charAt(0).toUpperCase() : (user.email ? user.email.charAt(0).toUpperCase() : 'U')}
            </AvatarFallback>
          </Avatar>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-56">
        <DropdownMenuLabel className="font-normal">
          <div className="flex flex-col space-y-1">
            <p className="text-sm font-medium leading-none">
              {user?.firstName && user?.lastName 
                ? `${user.firstName} ${user.lastName}`
                : user?.firstName || "User"}
            </p>
            <p className="text-xs leading-none text-muted-foreground">
              {user?.email}
            </p>
          </div>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem asChild>
          <Link href="/profile" className="w-full cursor-pointer">
            <User className="mr-2 h-4 w-4" />
            Profile
          </Link>
        </DropdownMenuItem>
        <DropdownMenuItem asChild>
          <Link href="/search-history" className="w-full cursor-pointer">
            <History className="mr-2 h-4 w-4" />
            Search History
          </Link>
        </DropdownMenuItem>
        <DropdownMenuItem asChild>
          <Link href="/plans-destinations" className="w-full cursor-pointer">
            <Users className="mr-2 h-4 w-4" />
            Plans & Destinations
          </Link>
        </DropdownMenuItem>
        <DropdownMenuItem asChild>
          <Link href="/settings" className="w-full cursor-pointer">
            <Settings className="mr-2 h-4 w-4" />
            Settings
          </Link>
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem 
          onClick={() => window.location.href = "/api/auth/logout"}
          className="cursor-pointer"
        >
          <LogOut className="mr-2 h-4 w-4" />
          Sign Out
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}