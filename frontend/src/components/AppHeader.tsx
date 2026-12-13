import type { LucideIcon } from "lucide-react";
import {
  BarChart3,
  CalendarClock,
  CalendarDays,
  Ellipsis,
  House,
  LogOut,
  MessageCircle,
  Settings,
  ShieldCheck,
  UserRound,
  Users,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { NavLink, useLocation, useNavigate } from "react-router";
import { logoutApi } from "../api/auth";
import { peerlyIcon } from "../assets";
import { getFriendRequests } from "../services/friendApi";
import { getCurrentUser, ROLE_CHANGED_EVENT } from "../services/userApi";
import LanguageSwitcher from "./LanguageSwitcher";
import NotificationMenu from "./NotificationMenu";
import { useChat } from "./chat/chatContext";

type NavigationItem = {
  labelKey: string;
  icon: LucideIcon;
  path: string;
  badgeCount?: number;
};

function AppHeader() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const moreMenuRef = useRef<HTMLDetailsElement>(null);
  const [incomingRequestCount, setIncomingRequestCount] = useState<number>(0);
  const [isAdmin, setIsAdmin] = useState(false);
  const { unreadTotal, friendsRevision } = useChat();

  const handleLogout = async () => {
    try {
      await logoutApi();
    } finally {
      navigate("/login", { replace: true });
    }
  };

  useEffect(() => {
    const controller = new AbortController();

    const fetchIncomingRequests = async () => {
      try {
        const res = await getFriendRequests(controller.signal);
        if (!controller.signal.aborted) {
          setIncomingRequestCount(res.incoming.length);
        }
      } catch (error) {
        if (!controller.signal.aborted) {
          console.error("Failed to fetch friend requests:", error);
        }
      }
    };

    fetchIncomingRequests();

    return () => {
      controller.abort();
    };
  }, [friendsRevision, pathname]);

  // Only shows the link: /admin and the API check the role themselves. An admin
  // can change this account's role at any time, so the role is loaded again on
  // each page change and when a page sees it changed (ROLE_CHANGED_EVENT)
  useEffect(() => {
    let controller = new AbortController();
    const loadRole = () => {
      controller.abort();
      controller = new AbortController();
      getCurrentUser(controller.signal)
        .then((user) => setIsAdmin(user.role === "ADMIN"))
        .catch(() => {});
    };

    loadRole();
    window.addEventListener(ROLE_CHANGED_EVENT, loadRole);
    return () => {
      controller.abort();
      window.removeEventListener(ROLE_CHANGED_EVENT, loadRole);
    };
  }, [pathname]);

  const navigationItems: NavigationItem[] = [
    { labelKey: "home.navigation.home", icon: House, path: "/" },
    {
      labelKey: "home.navigation.friends",
      icon: Users,
      path: "/friends",
      badgeCount: incomingRequestCount,
    },
    {
      labelKey: "home.navigation.chat",
      icon: MessageCircle,
      path: "/chat",
      badgeCount: unreadTotal,
    },
    {
      labelKey: "home.navigation.planner",
      icon: CalendarDays,
      path: "/planner",
    },
    {
      labelKey: "home.navigation.schedule",
      icon: CalendarClock,
      path: "/schedule",
    },
    {
      labelKey: "home.navigation.analytics",
      icon: BarChart3,
      path: "/analytics",
    },
    { labelKey: "home.navigation.profile", icon: UserRound, path: "/profile" },
    {
      labelKey: "home.navigation.settings",
      icon: Settings,
      path: "/settings",
    },
    ...(isAdmin
      ? [{ labelKey: "home.navigation.admin", icon: ShieldCheck, path: "/admin" }]
      : []),
  ];

  const primaryItems = navigationItems.slice(0, 4);
  const moreItems = navigationItems.slice(4);
  const moreIsActive = moreItems.some(({ path }) => pathname === path || pathname.startsWith(path + "/"))
    || pathname.startsWith("/users/");

  return (
    <>
      <header className="sticky top-0 z-30 border-b border-base-content/10 bg-base-200/95 backdrop-blur">
        <div className="mx-auto flex max-w-7xl flex-col gap-3 px-4 py-3 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between gap-2 sm:gap-4">
            <NavLink
              to="/"
              className="flex min-w-0 items-center gap-2 sm:gap-3"
              aria-label="Peerly"
            >
              <img
                src={peerlyIcon}
                alt=""
                className="size-11 shrink-0 object-contain"
              />
              <span className="heading truncate text-lg sm:text-2xl">Peerly</span>
            </NavLink>

            <div className="flex shrink-0 items-center gap-2">
              <LanguageSwitcher />
              <NotificationMenu />
              <button
                type="button"
                onClick={handleLogout}
                className="btn btn-ghost px-3 sm:px-4"
                aria-label={t("home.navigation.logout")}
                title={t("home.navigation.logout")}
              >
                <LogOut aria-hidden="true" className="size-5" />
                <span className="hidden sm:inline">
                  {t("home.navigation.logout")}
                </span>
              </button>
            </div>
          </div>

          <nav
            aria-label={t("home.navigation.label")}
            className="hidden lg:block"
          >
            <ul className="flex flex-wrap items-center gap-1">
              {navigationItems.map(({ labelKey, icon: Icon, path, badgeCount }) => (
                <li key={labelKey}>
                  <NavLink
                    to={path}
                    className={({ isActive }) =>
                      `btn btn-ghost ${
                        isActive
                          ? "bg-primary/10 text-primary hover:bg-primary/20"
                          : "text-base-content hover:bg-base-300"
                      }`
                    }
                  >
                    <Icon aria-hidden="true" className="size-5" />
                    <span>{t(labelKey)}</span>
                    {typeof badgeCount === "number" && badgeCount > 0 && (
                      <span className="badge badge-primary badge-outline">
                        {badgeCount > 99 ? "99+" : badgeCount}
                      </span>
                    )}
                  </NavLink>
                </li>
              ))}
            </ul>
          </nav>
        </div>
      </header>

      <nav
        aria-label={t("home.navigation.label")}
        className="fixed inset-x-0 bottom-0 z-40 border-t border-base-content/10 bg-base-200/95 pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden"
      >
        <ul className="mx-auto grid max-w-2xl grid-cols-5 px-1 py-1">
          {primaryItems.map(({ labelKey, icon: Icon, path, badgeCount }) => (
            <li key={labelKey} className="min-w-0">
              <NavLink
                to={path}
                end={path === "/"}
                className={({ isActive }) =>
                  `relative flex min-h-14 flex-col items-center justify-center gap-1 rounded-xl px-1 transition-colors ${
                    isActive
                      ? "bg-primary/10 text-primary"
                      : "text-base-content/60 hover:bg-base-300 hover:text-base-content"
                  }`
                }
              >
                <span className="relative">
                  <Icon aria-hidden="true" className="size-5 shrink-0" />
                  {typeof badgeCount === "number" && badgeCount > 0 && (
                    <span className="badge badge-primary badge-xs absolute -top-1.5 -right-2.5">
                      {badgeCount > 99 ? "99+" : badgeCount}
                    </span>
                  )}
                </span>
                <span className="w-full text-center text-[0.625rem] leading-tight wrap-anywhere">
                  {t(labelKey)}
                </span>
              </NavLink>
            </li>
          ))}
          <li>
            <details
              ref={moreMenuRef}
              onBlur={(event) => {
                if (!event.currentTarget.contains(event.relatedTarget)) event.currentTarget.open = false;
              }}
              onKeyDown={(event) => {
                if (event.key === "Escape" && event.currentTarget.open) {
                  event.currentTarget.open = false;
                  event.currentTarget.querySelector("summary")?.focus();
                }
              }}
            >
              <summary className={`flex min-h-14 cursor-pointer list-none flex-col items-center justify-center gap-1 rounded-xl px-1 text-[0.625rem] leading-tight [&::-webkit-details-marker]:hidden ${
                moreIsActive ? "bg-primary/10 text-primary" : "text-base-content/60"
              }`}>
                <Ellipsis aria-hidden="true" className="size-5 shrink-0" />
                {t("home.navigation.more")}
              </summary>
              <ul className="absolute inset-x-2 bottom-full mx-auto mb-2 grid max-h-[60dvh] max-w-md gap-1 overflow-y-auto rounded-xl border border-base-content/10 bg-base-200 p-2 shadow-xl">
                {moreItems.map(({ labelKey, icon: Icon, path }) => (
                  <li key={path}>
                    <NavLink
                      to={path}
                      className={({ isActive }) => `flex min-h-11 items-center gap-3 rounded-lg px-3 py-2 text-sm wrap-anywhere ${
                        isActive ? "bg-primary/10 text-primary" : "hover:bg-base-300"
                      }`}
                      onClick={() => { if (moreMenuRef.current) moreMenuRef.current.open = false; }}
                    >
                      <Icon aria-hidden="true" className="size-5 shrink-0" />
                      {t(labelKey)}
                    </NavLink>
                  </li>
                ))}
              </ul>
            </details>
          </li>
        </ul>
      </nav>
    </>
  );
}

export default AppHeader;
