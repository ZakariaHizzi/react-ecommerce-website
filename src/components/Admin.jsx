import { NavLink, Outlet, useLocation } from "react-router-dom";
import {
  FaBoxOpen,
  FaClipboardList,
  FaUserShield,
  FaUsers,
} from "react-icons/fa";
import Header from "./header";
import Pagetransition from "./pagetransition";

const TABS = [
  {
    to: "/admin/users",
    label: "Users",
    icon: FaUsers,
    title: "User Management",
    description:
      "Every new account starts as a regular user. Only customer accounts are listed here; promote trusted members to admin below.",
  },
  {
    to: "/admin/products",
    label: "Products",
    icon: FaBoxOpen,
    title: "Product Management",
    description:
      "Add new products to your store catalog, search existing items, and remove products you no longer sell.",
  },
  {
    to: "/admin/orders",
    label: "Orders",
    icon: FaClipboardList,
    title: "Customer Orders",
    description:
      "See what customers have bought and confirm or reject each order.",
  },
];

export default function Admin() {
  const location = useLocation();
  const activeTab =
    TABS.find((tab) => location.pathname.startsWith(tab.to)) ?? TABS[0];

  return (
    <>
      <Header />
      <Pagetransition>
        <div className="min-h-screen pb-[70px] pt-[130px] max-[750px]:pt-[96px]">
          <div className="site-container">
            <div className="mb-[26px] flex flex-wrap items-end justify-between gap-6">
              <div>
                <span className="mb-3 inline-flex items-center gap-2 rounded-full bg-brand/10 px-3 py-1.5 text-xs font-bold uppercase tracking-[0.6px] text-brand">
                  <FaUserShield /> Admin Panel
                </span>
                <h1 className="mb-2 text-[34px] font-bold text-heading max-[750px]:text-[28px]">
                  {activeTab.title}
                </h1>
                <p className="max-w-[620px] text-[15px] leading-relaxed text-muted">
                  {activeTab.description}
                </p>
              </div>
            </div>

            <nav
              className="mb-6 flex w-fit max-w-full flex-wrap items-center gap-2 rounded-2xl border border-line bg-white p-1.5 shadow-[0_8px_24px_rgba(0,0,0,0.03)] max-[750px]:w-full max-[750px]:justify-center"
              aria-label="Admin sections"
            >
              {TABS.map((tab) => {
                const Icon = tab.icon;
                return (
                  <NavLink
                    key={tab.to}
                    to={tab.to}
                    className={({ isActive }) =>
                      `inline-flex items-center gap-2 whitespace-nowrap rounded-xl px-[18px] py-2.5 text-sm font-semibold no-underline transition max-[750px]:flex-1 max-[750px]:justify-center max-[750px]:px-3 max-[750px]:py-2 max-[750px]:text-[13px] ${
                        isActive
                          ? "bg-brand text-white"
                          : "text-heading hover:bg-brand/10 hover:text-brand"
                      }`
                    }
                  >
                    <Icon className="text-[13px]" /> {tab.label}
                  </NavLink>
                );
              })}
            </nav>

            <Outlet />
          </div>
        </div>
      </Pagetransition>
    </>
  );
}
