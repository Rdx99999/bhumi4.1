import { Link, useLocation } from 'wouter';
import { 
  Sidebar, SidebarContent, SidebarFooter, 
  SidebarHeader, SidebarMenu, SidebarMenuItem,
  SidebarMenuButton, useSidebar 
} from '@/components/ui/sidebar';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { 
  LayoutDashboard, GraduationCap, ClipboardList, 
  Award, TrendingUp, BookOpen, MessageCircle, 
  Settings, LogOut 
} from 'lucide-react';

interface NavigationItem {
  id: string;
  label: string;
  icon: React.ElementType;
  href: string;
  badge?: number;
}

interface ParticipantSidebarProps {
  participant: any;
  enrollmentCount?: number;
  testCount?: number;
  certificateCount?: number;
}

export function ParticipantSidebar({ 
  participant, 
  enrollmentCount = 0,
  testCount = 0,
  certificateCount = 0
}: ParticipantSidebarProps) {
  const [location] = useLocation();
  const { state } = useSidebar();

  const navigationItems: NavigationItem[] = [
    { id: 'overview', label: 'Dashboard', icon: LayoutDashboard, href: '/participant/dashboard' },
    { id: 'programs', label: 'My Programs', icon: GraduationCap, href: '/participant/programs', badge: enrollmentCount },
    { id: 'tests', label: 'Tests', icon: ClipboardList, href: '/participant/tests', badge: testCount },
    { id: 'certificates', label: 'Certificates', icon: Award, href: '/participant/certificates', badge: certificateCount },
    { id: 'progress', label: 'Progress', icon: TrendingUp, href: '/participant/progress' },
    { id: 'resources', label: 'Resources', icon: BookOpen, href: '/participant/resources' },
    { id: 'support', label: 'Support', icon: MessageCircle, href: '/participant/support' },
  ];

  const handleLogout = async () => {
    const { logout } = await import('@/lib/auth');
    await logout();
  };

  return (
    <Sidebar>
      <SidebarHeader className="border-b px-4 py-4">
        <div className="flex items-center gap-3">
          <Avatar className="h-10 w-10">
            <AvatarImage src={participant?.avatar} />
            <AvatarFallback className="bg-primary text-primary-foreground">
              {participant?.full_name?.charAt(0) || participant?.username?.charAt(0) || 'U'}
            </AvatarFallback>
          </Avatar>
          {state === 'expanded' && (
            <div className="flex-1 min-w-0">
              <p className="font-semibold truncate text-sm">{participant?.full_name || 'User'}</p>
              <p className="text-xs text-muted-foreground truncate">{participant?.participant_id || ''}</p>
            </div>
          )}
        </div>
      </SidebarHeader>

      <SidebarContent>
        <SidebarMenu className="px-2 py-2">
          {navigationItems.map((item) => {
            const Icon = item.icon;
            const isActive = location === item.href || location.startsWith(item.href + '/');
            
            return (
              <SidebarMenuItem key={item.id}>
                <SidebarMenuButton asChild isActive={isActive} tooltip={item.label}>
                  <Link href={item.href}>
                    <Icon className="h-5 w-5" />
                    <span>{item.label}</span>
                    {item.badge !== undefined && item.badge > 0 && (
                      <Badge variant="secondary" className="ml-auto">
                        {item.badge}
                      </Badge>
                    )}
                  </Link>
                </SidebarMenuButton>
              </SidebarMenuItem>
            );
          })}
        </SidebarMenu>

        <div className="mt-auto pt-4 border-t px-2">
          <SidebarMenu>
            <SidebarMenuItem>
              <SidebarMenuButton asChild isActive={location === '/participant/settings'} tooltip="Settings">
                <Link href="/participant/settings">
                  <Settings className="h-5 w-5" />
                  <span>Settings</span>
                </Link>
              </SidebarMenuButton>
            </SidebarMenuItem>
          </SidebarMenu>
        </div>
      </SidebarContent>

      <SidebarFooter className="border-t p-4">
        <Button 
          variant="ghost" 
          className="w-full justify-start" 
          onClick={handleLogout}
        >
          <LogOut className="h-5 w-5 mr-2" />
          {state === 'expanded' && <span>Logout</span>}
        </Button>
      </SidebarFooter>
    </Sidebar>
  );
}
