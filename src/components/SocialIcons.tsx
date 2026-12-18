import { contactInfo, socialLinks } from "@/data/contact";

type Props = {
  variant?: "light" | "dark";
};

const icons = {
  WhatsApp: (
    <svg viewBox="0 0 24 24" className="h-6 w-6 fill-current" aria-hidden>
      <path d="M20.5 3.5A11.8 11.8 0 0 0 1.9 17.7L.3 23.5l6-1.6A11.8 11.8 0 0 0 20.5 3.5ZM12 21a9.6 9.6 0 0 1-4.9-1.3l-.4-.2-3.5.9.9-3.4-.2-.4A9.7 9.7 0 1 1 12 21Zm5.3-7.3c-.3-.1-1.7-.8-2-.9-.2-.1-.4-.1-.6.2l-.9 1.1c-.2.2-.3.2-.6.1-1.7-.8-2.8-1.5-3.9-3.4-.3-.5.3-.5.8-1.5.1-.2 0-.4 0-.5l-.9-2c-.2-.5-.5-.4-.7-.4H8c-.2 0-.5.1-.7.3-.3.3-1 1-1 2.4s1 2.8 1.2 3c.1.2 2 3.1 4.9 4.3 1.8.8 2.5.9 3.4.8.6-.1 1.7-.7 1.9-1.4.2-.7.2-1.3.2-1.4-.1-.2-.3-.3-.6-.4Z" />
    </svg>
  ),
  Facebook: (
    <svg viewBox="0 0 24 24" className="h-4 w-4 fill-current" aria-hidden>
      <path d="M14 9h3V6h-3c-2.2 0-4 1.8-4 4v2H8v3h2v7h3v-7h2.6L16 12h-3V10c0-.6.4-1 1-1z" />
    </svg>
  ),
  Instagram: (
    <svg viewBox="0 0 24 24" className="h-4 w-4 fill-current" aria-hidden>
      <path d="M7.5 3h9A4.5 4.5 0 0 1 21 7.5v9A4.5 4.5 0 0 1 16.5 21h-9A4.5 4.5 0 0 1 3 16.5v-9A4.5 4.5 0 0 1 7.5 3zm0 2A2.5 2.5 0 0 0 5 7.5v9A2.5 2.5 0 0 0 7.5 19h9a2.5 2.5 0 0 0 2.5-2.5v-9A2.5 2.5 0 0 0 16.5 5h-9zM12 8a4 4 0 1 1 0 8 4 4 0 0 1 0-8zm0 2a2 2 0 1 0 0 4 2 2 0 0 0 0-4zm5.2-2.7a.9.9 0 1 1 0 1.8.9.9 0 0 1 0-1.8z" />
    </svg>
  ),
  TikTok: (
    <svg viewBox="0 0 24 24" className="h-4 w-4 fill-current" aria-hidden>
      <path d="M14.2 3h2.6c.2 1.5 1.1 2.8 2.4 3.6V9c-1.2-.05-2.3-.4-3.2-1v6.3A5.3 5.3 0 1 1 10 9.1v2.4a2.9 2.9 0 1 0 2.2 2.8V3z" />
    </svg>
  ),
  X: (
    <svg viewBox="0 0 24 24" className="h-4 w-4 fill-current" aria-hidden>
      <path d="M18.9 2H22l-6.8 7.8L23.2 22h-6.3L12 14.6 5.5 22H2.3l7.9-9L1.8 2h6.5l4.5 6.7L18.9 2ZM17.8 20h1.7L7.4 3.9H5.6L17.8 20Z" />
    </svg>
  ),
};

export default function SocialIcons({ variant = "light" }: Props) {
  const styles = {
    Facebook: "bg-[#1877F2] text-white",
    Instagram: "bg-linear-to-tr from-[#FCAF45] via-[#DD2A7B] to-[#8134AF] text-white",
    TikTok: "bg-[#111111] text-white",
    WhatsApp: "bg-[#25D366] text-white",
    X: "bg-black text-white",
  };
  const links = [
    ...socialLinks,
    { name: "WhatsApp" as const, href: `https://wa.me/256${contactInfo.phones[0].slice(1)}` },
  ];

  return (
    <div className="flex flex-wrap items-center gap-3" role="group" aria-label="Follow Tarto Cakes">
      {links.map((social) => (
        <a
          key={social.name}
          href={social.href}
          aria-label={social.name}
          title={social.name}
          target="_blank"
          rel="noopener noreferrer"
          className={`inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full shadow-sm ring-1 ring-inset ring-white/15 transition-[transform,box-shadow,filter] duration-200 hover:brightness-110 hover:shadow-md motion-safe:hover:-translate-y-1 motion-reduce:transition-none focus-visible:outline-2 focus-visible:outline-offset-4 [&_svg]:h-[22px] [&_svg]:w-[22px] ${variant === "dark" ? "focus-visible:outline-white" : "focus-visible:outline-tarto-ink"} ${styles[social.name]}`}
        >
          {icons[social.name]}
        </a>
      ))}
    </div>
  );
}
