import Link from "next/link";

const TABS = [
  { href: "/", label: "Today", icon: "◉" },
  { href: "/library/", label: "Library", icon: "▤" },
  { href: "/review/", label: "Review", icon: "↻" },
  { href: "/progress/", label: "Progress", icon: "▲" },
] as const;

export default function TabBar({ active }: { active: (typeof TABS)[number]["label"] }) {
  return (
    <nav className="tabbar" aria-label="Main">
      {TABS.map((t) => (
        <Link key={t.href} href={t.href} className={t.label === active ? "tab on" : "tab"} aria-current={t.label === active ? "page" : undefined}>
          <span aria-hidden>{t.icon}</span>
          {t.label}
        </Link>
      ))}
    </nav>
  );
}
