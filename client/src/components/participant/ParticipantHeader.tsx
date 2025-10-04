import { SidebarTrigger } from '@/components/ui/sidebar';
import { Separator } from '@/components/ui/separator';
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from '@/components/ui/breadcrumb';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Button } from '@/components/ui/button';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Bell, User, Settings, LogOut } from 'lucide-react';
import { useLocation } from 'wouter';

interface ParticipantHeaderProps {
  participant: any;
}

export function ParticipantHeader({ participant }: ParticipantHeaderProps) {
  const [location, setLocation] = useLocation();

  const getBreadcrumbs = () => {
    const paths = location.split('/').filter(Boolean);
    const breadcrumbs = [];
    
    if (paths[1] === 'dashboard') {
      breadcrumbs.push({ label: 'Dashboard', href: '/participant/dashboard' });
    } else if (paths[1] === 'programs') {
      breadcrumbs.push({ label: 'My Programs', href: '/participant/programs' });
    } else if (paths[1] === 'tests') {
      breadcrumbs.push({ label: 'Tests', href: '/participant/tests' });
    } else if (paths[1] === 'certificates') {
      breadcrumbs.push({ label: 'Certificates', href: '/participant/certificates' });
    } else if (paths[1] === 'progress') {
      breadcrumbs.push({ label: 'Progress', href: '/participant/progress' });
    } else if (paths[1] === 'resources') {
      breadcrumbs.push({ label: 'Resources', href: '/participant/resources' });
    } else if (paths[1] === 'support') {
      breadcrumbs.push({ label: 'Support', href: '/participant/support' });
    } else if (paths[1] === 'settings') {
      breadcrumbs.push({ label: 'Settings', href: '/participant/settings' });
    }
    
    return breadcrumbs;
  };

  const handleLogout = async () => {
    const { logout } = await import('@/lib/auth');
    await logout();
  };

  const breadcrumbs = getBreadcrumbs();

  return (
    <header className="sticky top-0 z-10 flex h-16 shrink-0 items-center gap-2 border-b bg-background px-4">
      <div className="flex flex-1 items-center gap-2">
        <SidebarTrigger className="-ml-1" />
        <Separator orientation="vertical" className="h-6" />
        <div className="hidden md:flex">
          <Breadcrumb>
            <BreadcrumbList>
              <BreadcrumbItem>
                <BreadcrumbLink href="/participant/dashboard">Home</BreadcrumbLink>
              </BreadcrumbItem>
              {breadcrumbs.map((crumb, index) => (
                <div key={index} className="flex items-center gap-2">
                  <BreadcrumbSeparator />
                  <BreadcrumbItem>
                    {index === breadcrumbs.length - 1 ? (
                      <BreadcrumbPage>{crumb.label}</BreadcrumbPage>
                    ) : (
                      <BreadcrumbLink href={crumb.href}>{crumb.label}</BreadcrumbLink>
                    )}
                  </BreadcrumbItem>
                </div>
              ))}
            </BreadcrumbList>
          </Breadcrumb>
        </div>
      </div>

      <div className="flex items-center gap-2">
        <Button variant="ghost" size="icon" className="relative">
          <Bell className="h-5 w-5" />
          <span className="absolute top-1 right-1 h-2 w-2 rounded-full bg-red-500" />
        </Button>

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" className="flex items-center gap-2 px-2">
              <Avatar className="h-8 w-8">
                <AvatarImage src={participant?.avatar} />
                <AvatarFallback className="bg-primary text-primary-foreground text-xs">
                  {participant?.full_name?.charAt(0) || 'U'}
                </AvatarFallback>
              </Avatar>
              <span className="hidden md:inline text-sm">{participant?.full_name || 'User'}</span>
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-56">
            <DropdownMenuLabel>
              <div className="flex flex-col space-y-1">
                <p className="text-sm font-medium">{participant?.full_name || 'User'}</p>
                <p className="text-xs text-muted-foreground">{participant?.email || ''}</p>
              </div>
            </DropdownMenuLabel>
            <DropdownMenuSeparator />
            <DropdownMenuItem onClick={() => setLocation('/participant/dashboard')}>
              <User className="mr-2 h-4 w-4" />
              <span>Profile</span>
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => setLocation('/participant/settings')}>
              <Settings className="mr-2 h-4 w-4" />
              <span>Settings</span>
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem onClick={handleLogout}>
              <LogOut className="mr-2 h-4 w-4" />
              <span>Logout</span>
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </header>
  );
}
