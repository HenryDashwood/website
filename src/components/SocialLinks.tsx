import Link from "next/link";

import { GitHubIcon } from "@/components/BrandIcons";

const linkClass =
  "inline-flex size-8 items-center justify-center rounded-md text-foreground/65! transition-colors hover:bg-foreground/[0.06] hover:text-foreground! hover:no-underline!";

/** Monochrome single-ink links to profiles elsewhere and the RSS feed. */
export default function SocialLinks() {
  return (
    <nav aria-label="Elsewhere" className="flex w-full items-center justify-between">
      <Link href="https://github.com/HenryDashwood" target="_blank" aria-label="GitHub" className={linkClass}>
        <GitHubIcon />
      </Link>
      <Link
        href="https://www.linkedin.com/in/henry-dashwood-42497969"
        target="_blank"
        aria-label="LinkedIn"
        className={linkClass}
      >
        <svg viewBox="0 0 24 24" className="size-5 fill-current" aria-hidden="true">
          <path d="M20.45 20.45h-3.56v-5.57c0-1.33-.02-3.04-1.85-3.04-1.85 0-2.14 1.45-2.14 2.94v5.67H9.35V9h3.41v1.56h.05c.48-.9 1.64-1.85 3.37-1.85 3.6 0 4.27 2.37 4.27 5.46v6.28ZM5.34 7.43a2.06 2.06 0 1 1 0-4.12 2.06 2.06 0 0 1 0 4.12ZM7.12 20.45H3.56V9h3.56v11.45ZM22.22 0H1.77C.79 0 0 .77 0 1.73v20.54C0 23.23.79 24 1.77 24h20.45c.98 0 1.78-.77 1.78-1.73V1.73C24 .77 23.2 0 22.22 0Z" />
        </svg>
      </Link>
      <Link href="https://twitter.com/hcndashwood" target="_blank" aria-label="Twitter" className={linkClass}>
        <svg viewBox="64 96 384 320" className="size-5 fill-current" aria-hidden="true">
          <path d="M437 152a72 72 0 01-40 12 72 72 0 0032-40 72 72 0 01-45 17 72 72 0 00-122 65 200 200 0 01-145-74 72 72 0 0022 94 72 72 0 01-32-7 72 72 0 0056 69 72 72 0 01-32 1 72 72 0 0067 50 200 200 0 01-105 29 200 200 0 00309-179 200 200 0 0035-37Z" />
        </svg>
      </Link>
      <Link
        href="https://bsky.app/profile/hcndashwood.bsky.social"
        target="_blank"
        aria-label="Bluesky"
        className={linkClass}
      >
        <svg viewBox="0 0 600 530" className="size-5 fill-current" aria-hidden="true">
          <path d="m135.72 44.03c66.496 49.921 138.02 151.14 164.28 205.46 26.262-54.316 97.782-155.54 164.28-205.46 47.98-36.021 125.72-63.892 125.72 24.795 0 17.712-10.155 148.79-16.111 170.07-20.703 73.984-96.144 92.854-163.25 81.433 117.3 19.964 147.14 86.092 82.697 152.22-122.39 125.59-175.91-31.511-189.63-71.766-2.514-7.3797-3.6904-10.832-3.7077-7.8964-0.0174-2.9357-1.1937 0.51669-3.7077 7.8964-13.714 40.255-67.233 197.36-189.63 71.766-64.444-66.128-34.605-132.26 82.697-152.22-67.108 11.421-142.55-7.4491-163.25-81.433-5.9562-21.282-16.111-152.36-16.111-170.07 0-88.687 77.742-60.816 125.72-24.795z" />
        </svg>
      </Link>
      <Link href="/feed.xml" target="_blank" aria-label="RSS feed" className={linkClass}>
        <svg viewBox="0 0 24 24" className="size-5 fill-current" aria-hidden="true">
          <circle cx="6.18" cy="17.82" r="2.18" />
          <path d="M4 4.44v2.83c7.03 0 12.73 5.7 12.73 12.73h2.83c0-8.59-6.97-15.56-15.56-15.56Zm0 5.66v2.83c3.9 0 7.07 3.17 7.07 7.07h2.83c0-5.47-4.43-9.9-9.9-9.9Z" />
        </svg>
      </Link>
    </nav>
  );
}
