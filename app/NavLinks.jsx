"use client";
import { usePathname } from "next/navigation";
// The four primary links. Client-side only so the current page can be marked; counts come from the server Nav.
const ITEMS = [["/discover", "Discover"], ["/around", "People"], ["/inbox", "Inbox"], ["/matches", "My Coffees"], ["/profile", "Profile"]];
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
