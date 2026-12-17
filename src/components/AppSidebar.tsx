import type { ReactNode } from 'react';
import {
  Activity,
  Armchair,
  Award,
  BarChart3,
  Bell,
  BookMarked,
  BookOpen,
  Boxes,
  CalendarClock,
  ChevronLeft,
  ChevronRight,
  Clock,
  Compass,
  FileText,
  Flame,
  Gift,
  Heart,
  Home,
  Image as ImageIcon,
  Layers,
  LayoutDashboard,
  Library,
  LogIn,
  LogOut,
  Palette,
  MessageSquare,
  Paintbrush,
  Quote,
  Search,
  Settings,
  Shield,
  Sparkles,
  Star,
  Target,
  Trophy,
  Upload,
  UserCircle,
  Users,
  X,
  Zap,
} from 'lucide-react';
import type { AdminTab, NavSection, SiteBrandingPayload } from '../types';

export interface SidebarMenuItem<T extends string = string> {
  id: T;
  label: string;
  icon: ReactNode;
  badge?: string | number;
  tone?: 'default' | 'danger' | 'accent';
}

export interface SidebarMenuGroup<T extends string = string> {
  label: string;
  items: SidebarMenuItem<T>[];
}

export function buildMemberMenuGroups(opts: {
  isSignedIn: boolean;
  isAdmin: boolean;
  activeLoanCount: number;
  unreadNotifCount: number;
  claimableQuestCount: number;
  dailyRewardAvailable?: boolean;
}): SidebarMenuGroup<NavSection | '__logout'>[] {
  const groups: SidebarMenuGroup<NavSection | '__logout'>[] = [
    {
      label: 'Utama',
      items: [
        { id: 'katalog', label: 'Beranda', icon: <Home className="w-4 h-4" /> },
        { id: 'dashboard', label: 'Dasbor Anggota', icon: <LayoutDashboard className="w-4 h-4" /> },
        { id: 'katalog', label: 'Katalog Buku', icon: <BookOpen className="w-4 h-4" /> },
        { id: 'pencarian-lanjutan', label: 'Pencarian Lanjutan', icon: <Search className="w-4 h-4" /> },
      ],
    },
    {
      label: 'Koleksi & Aktivitas',
      items: [
        { id: 'favorit', label: 'Koleksi Favorit', icon: <Heart className="w-4 h-4" /> },
        { id: 'reservasi', label: 'Reservasi Buku', icon: <CalendarClock className="w-4 h-4" /> },
        { id: 'rak-buku', label: 'Rak Buku Personal', icon: <Library className="w-4 h-4" /> },
        {
          id: 'pinjaman',
          label: 'Rak Pinjaman',
          icon: <BookMarked className="w-4 h-4" />,
          badge: opts.activeLoanCount > 0 ? opts.activeLoanCount : undefined,
        },
        { id: 'statistik', label: 'Statistik Membaca', icon: <BarChart3 className="w-4 h-4" /> },
        { id: 'rekomendasi', label: 'Rekomendasi Buku', icon: <Sparkles className="w-4 h-4" /> },
        { id: 'ulasan-saya', label: 'Ulasan dan Rating', icon: <MessageSquare className="w-4 h-4" /> },
      ],
    },
    {
      label: 'Reading Experience',
      items: [
        { id: 'challenge', label: 'Reading Challenge', icon: <Target className="w-4 h-4" /> },
        { id: 'kuis', label: 'Kuis Literasi', icon: <Award className="w-4 h-4" /> },
        {
          id: 'quest',
          label: 'Quest',
          icon: <Flame className="w-4 h-4" />,
          badge: opts.claimableQuestCount > 0 ? opts.claimableQuestCount : undefined,
          tone: opts.claimableQuestCount > 0 ? 'accent' : 'default',
        },
        { id: 'badge', label: 'Badge', icon: <Shield className="w-4 h-4" /> },
        { id: 'level-xp', label: 'Level dan XP', icon: <Zap className="w-4 h-4" /> },
        { id: 'achievement', label: 'Achievement Collection', icon: <Trophy className="w-4 h-4" /> },
        {
          id: 'daily-rewards',
          label: 'Daily Rewards',
          icon: <Gift className="w-4 h-4" />,
          badge: opts.dailyRewardAvailable ? '!' : undefined,
          tone: opts.dailyRewardAvailable ? 'danger' : 'default',
        },
        { id: 'reading-room', label: 'My Reading Room', icon: <Armchair className="w-4 h-4" /> },
        { id: 'explorer-3d', label: 'Tatang Lib 3D Explorer', icon: <Compass className="w-4 h-4" /> },
      ],
    },
    {
      label: 'Konten',
      items: [
        { id: 'kutipan', label: 'Quote of the Day', icon: <Quote className="w-4 h-4" /> },
        { id: 'buku-minggu-ini', label: 'Book of the Week', icon: <Star className="w-4 h-4" /> },
      ],
    },
  ];

  const accountItems: SidebarMenuItem<NavSection | '__logout'>[] = [
    {
      id: 'notifikasi',
      label: 'Notifikasi',
      icon: <Bell className="w-4 h-4" />,
      badge: opts.unreadNotifCount > 0 ? opts.unreadNotifCount : undefined,
      tone: opts.unreadNotifCount > 0 ? 'danger' : 'default',
    },
  ];

  if (opts.isSignedIn) {
    accountItems.push(
      { id: 'profil', label: 'Profil Saya', icon: <UserCircle className="w-4 h-4" /> },
      { id: 'pengaturan', label: 'Pengaturan', icon: <Settings className="w-4 h-4" /> }
    );
    if (opts.isAdmin) {
      accountItems.push({
        id: 'admin',
        label: 'Portal Admin',
        icon: <Shield className="w-4 h-4 text-[#B91C1C]" />,
      });
    }
    accountItems.push({
      id: '__logout',
      label: 'Logout',
      icon: <LogOut className="w-4 h-4 text-[#B91C1C]" />,
      tone: 'danger',
    });
  } else {
    accountItems.push(
      { id: 'login', label: 'Masuk Anggota', icon: <LogIn className="w-4 h-4" /> },
      { id: 'register', label: 'Daftar Akun', icon: <UserCircle className="w-4 h-4" /> },
      { id: 'admin-login', label: 'Masuk Admin', icon: <Shield className="w-4 h-4" /> }
    );
  }

  groups.push({ label: 'Akun', items: accountItems });
  return groups;
}

export function buildAdminMenuGroups(opts: {
  overdueCount: number;
  pendingReservations: number;
  openReports: number;
  unreadNotifs: number;
}): SidebarMenuGroup<AdminTab | '__back_member' | '__logout'>[] {
  return [
    {
      label: 'Dashboard',
      items: [
        { id: 'aktivitas', label: 'Overview', icon: <LayoutDashboard className="w-4 h-4" /> },
      ],
    },
    {
      label: 'Pengelolaan Koleksi',
      items: [
        { id: 'katalog', label: 'Katalog Buku', icon: <BookOpen className="w-4 h-4" /> },
        { id: 'upload', label: 'Unggah PDF', icon: <Upload className="w-4 h-4" /> },
        { id: 'pencarian', label: 'Pencarian & Metadata', icon: <Search className="w-4 h-4" /> },
        { id: 'favorit', label: 'Koleksi Favorit', icon: <Heart className="w-4 h-4" /> },
        {
          id: 'reservasi',
          label: 'Reservasi Buku',
          icon: <CalendarClock className="w-4 h-4" />,
          badge: opts.pendingReservations > 0 ? opts.pendingReservations : undefined,
        },
        {
          id: 'ulasan',
          label: 'Ulasan dan Rating',
          icon: <MessageSquare className="w-4 h-4" />,
          badge: opts.openReports > 0 ? opts.openReports : undefined,
          tone: opts.openReports > 0 ? 'danger' : 'default',
        },
        {
          id: 'keterlambatan',
          label: 'Keterlambatan',
          icon: <Clock className="w-4 h-4" />,
          badge: opts.overdueCount > 0 ? opts.overdueCount : undefined,
          tone: opts.overdueCount > 0 ? 'danger' : 'default',
        },
      ],
    },
    {
      label: 'Pengelolaan Aktivitas Membaca',
      items: [
        { id: 'statistik', label: 'Statistik Membaca', icon: <BarChart3 className="w-4 h-4" /> },
        { id: 'rekomendasi', label: 'Rekomendasi Buku', icon: <Sparkles className="w-4 h-4" /> },
        { id: 'challenge', label: 'Reading Challenge', icon: <Target className="w-4 h-4" /> },
        { id: 'kuis', label: 'Kuis Literasi', icon: <Award className="w-4 h-4" /> },
        { id: 'badge', label: 'Badge', icon: <Shield className="w-4 h-4" /> },
        { id: 'quest', label: 'Quest', icon: <Flame className="w-4 h-4" /> },
        { id: 'level-xp', label: 'Level dan XP', icon: <Zap className="w-4 h-4" /> },
        { id: 'achievement', label: 'Achievement', icon: <Trophy className="w-4 h-4" /> },
        { id: 'daily-rewards', label: 'Daily Rewards', icon: <Gift className="w-4 h-4" /> },
      ],
    },
    {
      label: 'Pengelolaan Konten',
      items: [
        { id: 'kutipan', label: 'Quote of the Day', icon: <Quote className="w-4 h-4" /> },
        { id: 'buku-minggu-ini', label: 'Book of the Week', icon: <Star className="w-4 h-4" /> },
        { id: 'reading-room', label: 'My Reading Room', icon: <Armchair className="w-4 h-4" /> },
        { id: 'dekorasi', label: 'Item Dekorasi', icon: <Paintbrush className="w-4 h-4" /> },
        { id: 'explorer-3d', label: '3D Explorer', icon: <Compass className="w-4 h-4" /> },
        { id: 'beranda-visual', label: 'Foto & Banner Beranda', icon: <ImageIcon className="w-4 h-4" /> },
        { id: 'identitas-brand', label: 'Logo & Header', icon: <Palette className="w-4 h-4" /> },
        { id: 'media-library', label: 'Aset & Media', icon: <Layers className="w-4 h-4" /> },
      ],
    },
    {
      label: 'Pengelolaan Sistem',
      items: [
        { id: 'anggota', label: 'Member Management', icon: <Users className="w-4 h-4" /> },
        {
          id: 'notifikasi',
          label: 'Notifikasi',
          icon: <Bell className="w-4 h-4" />,
          badge: opts.unreadNotifs > 0 ? opts.unreadNotifs : undefined,
        },
        { id: 'laporan', label: 'Laporan', icon: <FileText className="w-4 h-4" /> },
        { id: 'activity-log', label: 'Activity Log', icon: <Activity className="w-4 h-4" /> },
        { id: 'pengaturan-sistem', label: 'Pengaturan Sistem', icon: <Settings className="w-4 h-4" /> },
      ],
    },
    {
      label: 'Akun',
      items: [
        { id: 'profil-admin', label: 'Profil Admin', icon: <UserCircle className="w-4 h-4" /> },
        { id: '__back_member', label: 'Tampilan Anggota', icon: <Boxes className="w-4 h-4" /> },
        { id: '__logout', label: 'Logout', icon: <LogOut className="w-4 h-4 text-[#B91C1C]" />, tone: 'danger' },
      ],
    },
  ];
}

export function TatangLibLogo({
  compact = false,
  branding,
  placement = 'sidebar',
}: {
  compact?: boolean;
  branding?: SiteBrandingPayload;
  placement?: 'sidebar' | 'topbar' | 'login' | 'hero' | 'footer';
}) {
  const cfg = branding?.placements?.[placement];
  const showLogo = cfg ? cfg.enabled && cfg.showLogo : true;
  const showText = compact ? false : cfg ? cfg.enabled && cfg.showBrandText : true;
  const customLogoUrl = branding?.logoUrl || '';
  const sizeCls =
    cfg?.size === 'lg' ? 'h-10' : cfg?.size === 'sm' ? 'h-7' : 'h-8';
  const ratioCls =
    cfg?.aspectRatio === 'wide' ? 'max-w-[140px] w-auto' : cfg?.aspectRatio === 'auto' ? 'w-auto max-w-[120px]' : cfg?.size === 'lg' ? 'w-10' : cfg?.size === 'sm' ? 'w-7' : 'w-8';
  const fitCls = cfg?.objectFit === 'cover' ? 'object-cover' : 'object-contain';

  return (
    <span className="inline-flex items-center gap-2.5 min-w-0">
      {showLogo && (
        customLogoUrl ? (
          <img
            src={customLogoUrl}
            alt={branding?.logoAlt || 'Logo Tatang Lib'}
            className={`${sizeCls} ${ratioCls} ${fitCls} rounded-md shrink-0`}
            referrerPolicy="no-referrer"
          />
        ) : (
          <svg
            className={`${sizeCls} ${cfg?.size === 'lg' ? 'w-10' : cfg?.size === 'sm' ? 'w-7' : 'w-8'} shrink-0`}
            viewBox="0 0 32 32"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
            aria-hidden="true"
          >
            <rect width="32" height="32" rx="8" fill="#0369A1" />
            <path
              d="M8.5 10.5C8.5 9.67157 9.17157 9 10 9H15.2C15.6418 9 16 9.35817 16 9.8V22.2C16 22.6418 15.6418 23 15.2 23H10C9.17157 23 8.5 22.3284 8.5 21.5V10.5Z"
              fill="#FAF6EE"
            />
            <path
              d="M23.5 10.5C23.5 9.67157 22.8284 9 22 9H16.8C16.3582 9 16 9.35817 16 9.8V22.2C16 22.6418 16.3582 23 16.8 23H22C22.8284 23 23.5 22.3284 23.5 21.5V10.5Z"
              fill="#E0F2FE"
            />
            <path d="M19.5 9H22V14.5L20.75 13.4L19.5 14.5V9Z" fill="#DC2626" />
          </svg>
        )
      )}
      {showText && (
        <span className="flex flex-col leading-tight min-w-0">
          <span className="font-serif text-lg font-semibold tracking-tight text-[#0F2740] truncate">
            {branding?.brandName || 'Tatang Lib'}
          </span>
          <span className="text-[10px] font-mono uppercase tracking-wider text-[#0369A1] truncate">
            {branding?.brandTagline || 'Perpustakaan Digital'}
          </span>
        </span>
      )}
    </span>
  );
}

interface AppSidebarProps<T extends string> {
  title?: string;
  isAdminMode: boolean;
  groups: SidebarMenuGroup<T>[];
  activeId: string;
  activeLabelHint?: string;
  collapsed: boolean;
  mobileOpen: boolean;
  branding?: SiteBrandingPayload;
  onToggleCollapse: () => void;
  onCloseMobile: () => void;
  onSelect: (id: T, label: string) => void;
  onBrandClick: () => void;
}

export function AppSidebar<T extends string>({
  title,
  isAdminMode,
  groups,
  activeId,
  activeLabelHint,
  collapsed,
  mobileOpen,
  branding,
  onToggleCollapse,
  onCloseMobile,
  onSelect,
  onBrandClick,
}: AppSidebarProps<T>) {
  const renderSidebarBody = (isMobileDrawer: boolean) => {
    const isCollapsed = isMobileDrawer ? false : collapsed;
    const sidebarCfg = branding?.placements?.sidebar;
    const alignCls =
      sidebarCfg?.align === 'center' ? 'justify-center' : sidebarCfg?.align === 'right' ? 'justify-end' : 'justify-between';

    return (
      <div className="flex flex-col h-full bg-[#EFF7FC] border-r border-[#CBE0EE] text-[#0F2740]">
        {/* Brand Top Row */}
        <div
          className={`h-16 px-3.5 border-b border-[#CBE0EE] flex items-center shrink-0 ${
            isCollapsed ? 'justify-center' : `${alignCls} gap-2`
          }`}
        >
          {(!sidebarCfg || sidebarCfg.enabled) && (
            <button
              type="button"
              onClick={() => {
                onBrandClick();
                if (isMobileDrawer) onCloseMobile();
              }}
              className="text-left focus:outline-none min-w-0 cursor-pointer"
              title={branding?.brandName || 'Tatang Lib'}
            >
              <TatangLibLogo compact={isCollapsed} branding={branding} placement="sidebar" />
            </button>
          )}

          {isMobileDrawer ? (
            <button
              type="button"
              onClick={onCloseMobile}
              aria-label="Tutup menu sidebar"
              className="p-1.5 rounded-lg text-slate-600 hover:bg-[#E0F2FE] hover:text-[#0F2740]"
            >
              <X className="w-4 h-4" />
            </button>
          ) : (
            !isCollapsed && (
              <button
                type="button"
                onClick={onToggleCollapse}
                aria-label="Ciutkan sidebar"
                title="Ciutkan sidebar"
                className="p-1.5 rounded-lg text-slate-600 hover:bg-[#E0F2FE] hover:text-[#0F2740] transition-colors shrink-0"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
            )
          )}
        </div>

        {/* Mode Badge */}
        {!isCollapsed && (
          <div className="px-4 py-2.5 bg-[#FAF6EE]/80 border-b border-[#DCE7EE] flex items-center justify-between gap-2 shrink-0">
            <span className="text-[10px] font-mono uppercase tracking-wider font-semibold text-[#0369A1] truncate">
              {title || (isAdminMode ? 'Panel Administrator' : 'Ruang Anggota')}
            </span>
            {isAdminMode && (
              <span className="w-2 h-2 rounded-full bg-[#B91C1C] shrink-0" aria-hidden="true" />
            )}
          </div>
        )}

        {/* Expand button when collapsed on desktop */}
        {!isMobileDrawer && isCollapsed && (
          <div className="px-2 pt-2.5 flex justify-center shrink-0">
            <button
              type="button"
              onClick={onToggleCollapse}
              aria-label="Perluas sidebar"
              title="Perluas sidebar"
              className="p-1.5 rounded-lg bg-white border border-[#CBE0EE] text-[#0369A1] hover:bg-[#E0F2FE] transition-colors"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Scrollable Grouped Nav Links */}
        <nav
          aria-label={isAdminMode ? 'Navigasi Admin' : 'Navigasi Anggota'}
          className="flex-1 overflow-y-auto px-2.5 py-3 space-y-5"
        >
          {groups.map((group) => (
            <div key={group.label} className="space-y-1">
              {!isCollapsed && (
                <p className="px-2.5 pb-1 text-[10px] font-mono uppercase tracking-wider text-slate-500 font-semibold truncate">
                  {group.label}
                </p>
              )}
              {isCollapsed && (
                <div className="mx-2 my-1.5 border-t border-[#CBE0EE]" aria-hidden="true" />
              )}
              <ul className="space-y-0.5">
                {group.items.map((item) => {
                  const isActive =
                    activeId === item.id &&
                    (!activeLabelHint ||
                      (item.id !== 'katalog' ? true : item.label === activeLabelHint));
                  const key = `${group.label}-${item.id}-${item.label}`;
                  return (
                    <li key={key}>
                      <button
                        type="button"
                        onClick={() => {
                          onSelect(item.id, item.label);
                          if (isMobileDrawer) onCloseMobile();
                        }}
                        title={isCollapsed ? item.label : undefined}
                        aria-current={isActive ? 'page' : undefined}
                        className={`group relative w-full flex items-center ${
                          isCollapsed ? 'justify-center px-2 py-2.5' : 'justify-between gap-2.5 px-2.5 py-2'
                        } rounded-lg text-[13px] font-medium transition-colors cursor-pointer ${
                          isActive
                            ? 'bg-white text-[#0369A1] shadow-xs border border-[#CBE0EE]'
                            : item.tone === 'danger'
                              ? 'text-[#B91C1C] hover:bg-red-50/90 border border-transparent'
                              : 'text-[#0F2740]/85 hover:bg-[#E0F2FE]/80 hover:text-[#0F2740] border border-transparent'
                        }`}
                      >
                        {isActive && (
                          <span
                            className="absolute left-0 top-1.5 bottom-1.5 w-1 rounded-r bg-[#0284C7]"
                            aria-hidden="true"
                          />
                        )}
                        <span
                          className={`flex items-center min-w-0 ${
                            isCollapsed ? 'justify-center' : 'gap-2.5'
                          }`}
                        >
                          <span
                            className={`shrink-0 ${
                              isActive
                                ? 'text-[#0284C7]'
                                : item.tone === 'danger'
                                  ? 'text-[#B91C1C]'
                                  : 'text-slate-500 group-hover:text-[#0369A1]'
                            }`}
                          >
                            {item.icon}
                          </span>
                          {!isCollapsed && <span className="truncate">{item.label}</span>}
                        </span>

                        {!isCollapsed && item.badge !== undefined && (
                          <span
                            className={`px-1.5 py-0.5 text-[10px] font-mono font-semibold rounded-full tabular-nums shrink-0 ${
                              item.tone === 'danger'
                                ? 'bg-[#B91C1C] text-white'
                                : item.tone === 'accent'
                                  ? 'bg-[#0284C7] text-white'
                                  : 'bg-[#DCEEF8] text-[#0369A1]'
                            }`}
                          >
                            {item.badge}
                          </span>
                        )}

                        {isCollapsed && item.badge !== undefined && (
                          <span
                            className={`absolute top-1.5 right-1.5 w-2 h-2 rounded-full ${
                              item.tone === 'danger' ? 'bg-[#B91C1C]' : 'bg-[#0284C7]'
                            }`}
                            aria-hidden="true"
                          />
                        )}
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </nav>
      </div>
    );
  };

  return (
    <>
      {/* Desktop / Tablet Persistent Sidebar */}
      <aside
        className={`hidden md:block fixed inset-y-0 left-0 z-40 transition-all duration-200 ${
          collapsed ? 'w-[72px]' : 'w-64'
        }`}
      >
        {renderSidebarBody(false)}
      </aside>

      {/* Mobile Drawer Overlay + Sidebar */}
      {mobileOpen && (
        <div className="md:hidden fixed inset-0 z-50 flex">
          <div
            className="fixed inset-0 bg-[#0F2740]/45 backdrop-blur-[1px]"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside className="relative z-10 w-72 max-w-[85vw] h-full shadow-2xl">
            {renderSidebarBody(true)}
          </aside>
        </div>
      )}
    </>
  );
}
