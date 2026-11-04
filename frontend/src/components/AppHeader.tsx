import type { LucideIcon } from "lucide-react";
import {
  CalendarDays,
  House,
  LogOut,
  MessageCircle,
  Settings,
  UserRound,
  Users,
} from "lucide-react";
import { useTranslation } from "react-i18next";
import { NavLink, useNavigate } from "react-router";
import { logoutApi } from "../api/auth";
import { peerlyIcon } from "../assets";
import LanguageSwitcher from "./LanguageSwitcher";

type NavigationItem = {
  labelKey: string;
  icon: LucideIcon;
  path?: string;
};

const navigationItems: NavigationItem[] = [
  { labelKey: "home.navigation.home", icon: House, path: "/" },
  { labelKey: "home.navigation.friends", icon: Users, path: "/friends" },
  { labelKey: "home.navigation.chat", icon: MessageCircle, path: "/chat" },
  { labelKey: "home.navigation.planner", icon: CalendarDays, path: "/planner" },
  { labelKey: "home.navigation.profile", icon: UserRound, path: "/profile" },
  { labelKey: "home.navigation.settings", icon: Settings, path: "/settings" },
];

function AppHeader() {
  const { t } = useTranslation();
  const navigate = useNavigate();

  const handleLogout = async () => {
    try {
      await logoutApi();
    } finally {
      navigate("/login", { replace: true });
    }
  };

  return (
    <header className="sticky top-0 z-30 border-b border-base-content/10 bg-base-200/95 backdrop-blur">
      <div className="mx-auto flex max-w-7xl flex-col gap-3 px-4 py-3 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between gap-4">
          <NavLink
            to="/"
            className="flex items-center gap-3"
            aria-label="Peerly"
          >
            <img src={peerlyIcon} alt="" className="size-11 object-contain" />
            <span className="heading text-2xl">Peerly</span>
          </NavLink>
          <div className="flex items-center gap-2">
            <LanguageSwitcher />
            <button type="button" onClick={handleLogout} className="btn btn-ghost">
              <LogOut aria-hidden="true" className="size-5" />
              <span>{t("home.navigation.logout")}</span>
            </button>
          </div>
        </div>

        <nav
          aria-label={t("home.navigation.label")}
          className=""

        >
          <ul className="flex min-w-max items-center gap-1">
            {navigationItems.map(({ labelKey, icon: Icon, path }) => (
              <li key={labelKey}>
                {path ? (
                  <NavLink
                    to={path}
                    aria-current="page"
                    className={({ isActive }) =>
					`btn btn-ghost ${
						isActive
						? "bg-primary/10 text-primary hover:bg-primary/20"
						: "text-base-content hover:bg-base-300"
					}`}
                  >
                    <Icon aria-hidden="true" className="size-5" />
                    <span>{t(labelKey)}</span>
                  </NavLink>
                ) : (
                  <button
                    type="button"
                    disabled
                    title={t("home.navigation.comingSoon")}
                    className="btn btn-ghost disabled:text-base-content/45"
                  >
                    <Icon aria-hidden="true" className="size-5" />
                    <span>{t(labelKey)}</span>
                  </button>
                )}
              </li>
            ))}
          </ul>
        </nav>
      </div>
    </header>
  );
}

export default AppHeader;
