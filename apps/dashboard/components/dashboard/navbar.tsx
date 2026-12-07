'use client';
import { Center, Stack, Tooltip, UnstyledButton } from '@mantine/core';
import {
  IconBell,
  IconChartLine,
  IconCode,
  IconFlag,
  IconHeartbeat,
  IconHistory,
  type IconHome2,
  IconLogout,
  IconMapPin,
  IconMessageReport,
  IconSettings,
  IconSpeakerphone,
  IconThumbUp,
  IconUsers,
} from '@tabler/icons-react';
import Image from 'next/image';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { logout } from '@/app/actions/auth';
import { cn } from '@/lib/utils';

interface NavbarLinkProps {
  icon: typeof IconHome2;
  label: string;
  href?: string;
  active?: boolean;
  onClick?: () => void;
}

function NavbarLink({ icon: Icon, label, href, active, onClick }: NavbarLinkProps) {
  const router = useRouter();

  const handleClick = () => {
    if (onClick) {
      onClick();
    }
    if (href) {
      router.push(href);
    }
  };

  return (
    <Tooltip label={label} position="right" transitionProps={{ duration: 0 }}>
      <UnstyledButton
        aria-label={label}
        component={href ? 'a' : 'button'}
        onClick={handleClick}
        href={href}
        data-active={active || undefined}
        className={cn(
          'group flex items-center justify-center rounded-md',
          active ? 'bg-UTColors-50' : 'hover:bg-gray-50',
        )}
        h={50}
        w={50}
      >
        <Icon className={cn(active && 'text-UTColors-filled')} size={20} stroke={1.5} />
      </UnstyledButton>
    </Tooltip>
  );
}

const mockdata = [
  { icon: IconMapPin, label: 'Locations', href: '/dashboard' },
  {
    icon: IconSettings,
    label: 'App Configuration',
    href: '/dashboard/configuration',
  },
  {
    icon: IconBell,
    label: 'Push Notifications',
    href: '/dashboard/notifications',
  },
  { icon: IconHistory, label: 'Changelog', href: '/dashboard/changelog' },
  { icon: IconHeartbeat, label: 'Status', href: '/dashboard/status' },
  { icon: IconUsers, label: 'App Users', href: '/dashboard/users' },
  { icon: IconChartLine, label: 'Traffic', href: '/dashboard/traffic' },
  {
    icon: IconSpeakerphone,
    label: 'Announcements',
    href: '/dashboard/announcements',
  },
  { icon: IconMessageReport, label: 'Reports', href: '/dashboard/reports' },
  { icon: IconThumbUp, label: 'Dish Ratings', href: '/dashboard/ratings' },
  { icon: IconFlag, label: 'Feature Flags', href: '/dashboard/feature-flags' },
];

export function DashboardNavbar() {
  const pathname = usePathname();
  const [isDevelopment, setIsDevelopment] = useState(false);

  useEffect(() => {
    setIsDevelopment(process.env.NODE_ENV === 'development');
  }, []);

  const links = mockdata.map((link) => (
    <NavbarLink
      {...link}
      key={link.label}
      active={
        link.href === '/dashboard'
          ? pathname === '/dashboard'
          : pathname.startsWith(link.href || '')
      }
    />
  ));

  return (
    <nav className="p-md flex h-[46.875rem] w-[5rem] flex-col border-r-1 border-gray-200 bg-white">
      <Center>
        <Image src={'/logo.png'} alt="Logo" width={40} height={40} />
      </Center>

      <div className="mt-[3.125rem] flex-1">
        <Stack justify="center" gap={0}>
          {links}
        </Stack>
      </div>

      <Stack justify="center" gap={0}>
        {isDevelopment && (
          <Tooltip label="Development Mode" position="right" transitionProps={{ duration: 0 }}>
            <UnstyledButton
              aria-label="Development Mode"
              className="group flex items-center justify-center rounded-md hover:!bg-[var(--mantine-color-blue-7)]"
              h={50}
              w={50}
              bg="blue.6"
              c="white"
            >
              <IconCode size={20} stroke={1.5} />
            </UnstyledButton>
          </Tooltip>
        )}
        <NavbarLink onClick={logout} icon={IconLogout} label="Logout" />
      </Stack>
    </nav>
  );
}
