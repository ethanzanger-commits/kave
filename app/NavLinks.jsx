"use client";
import { usePathname } from "next/navigation";
// Primary navigation: make sharing a first-class action, not a secondary menu item.
const ITEMS = [["/discover", "Discover"], ["/around", "People"], ["/inbox", "Inbox"], ["/matches", "My Coffee"], ["/profile", "Profile"], ["/invite", "Share"]];
export default function NavLinks({ pending = 0, upcoming = 0, unread = 0 }) {
  const path = usePathname() || "";
  return (
    <div className="links">
      {ITEMS.map(([href, label]) => (
        <a key={href} href={href} {...(path === href || path.startsWith(href + "/") ? { "aria-current": "page" } : {})}>
          {label}
          {href === "/inbox" && unread > 0 && <span className="dot" aria-label={`${unread} unread messages`}>{unread}</span>}{href === "/matches" && pending > 0 && <span className="dot" aria-label={`${pending} waiting for you`}>{pending}</span>}
          {href === "/matches" && pending === 0 && upcoming > 0 && <span className="dot soft" aria-label={`${upcoming} upcoming`}>{upcoming}</span>}
        </a>
      ))}
    </div>
  );
}
