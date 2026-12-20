import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";

import {
  AppleIcon,
  ChromeIcon,
  DownloadIcon,
  EdgeIcon,
  FirefoxIcon,
  GitHubIcon,
  GooglePlayIcon,
} from "@/components/BrandIcons";

export const metadata: Metadata = {
  title: "Projects",
  description: "Two apps and a browser extension I've built: Magpie, Writer and Still.",
  openGraph: {
    images: [{ url: `${process.env.WEBSITE_URL}/api/og?title=Projects` }],
  },
};

const MEDIA = "/media/projects";

// The Writer download link follows its newest GitHub release, checked at most hourly.
export const revalidate = 3600;

const WRITER_RELEASES = "https://github.com/HenryDashwood/writer/releases/latest";

/** The newest Writer disk image, or the latest release page if GitHub can't be reached. */
async function getWriterDownload(): Promise<string> {
  try {
    const res = await fetch("https://api.github.com/repos/HenryDashwood/writer/releases/latest", {
      headers: { Accept: "application/vnd.github+json" },
      next: { revalidate: 3600 },
    });
    if (!res.ok) return WRITER_RELEASES;
    const release: { assets?: { name: string; browser_download_url: string }[] } = await res.json();
    return release.assets?.find((asset) => asset.name.endsWith(".dmg"))?.browser_download_url ?? WRITER_RELEASES;
  } catch {
    return WRITER_RELEASES;
  }
}

/** A link shown as a mark and a word; `detail` finishes the name for screen readers ("iOS" → "iOS App Store"). */
type ProjectLink = {
  href: string;
  label: string;
  icon: (props: { className?: string }) => React.ReactNode;
  detail: string;
};

type Project = {
  id: string;
  name: string;
  kind: string;
  summary: string;
  features: string[];
  links: ProjectLink[];
  icon: { src: string; alt: string };
  /** Colours taken from each project's own icon and store art. */
  theme: { section: string; kind: string; body: string; list: string; link: string };
};

const MAGPIE: Project = {
  id: "magpie",
  name: "Magpie",
  kind: "Podcast and RSS reader for iPhone and Android",
  summary: "Plays podcast episodes and reads articles and newsletters aloud, all in one queue.",
  features: [
    "Shared speed, sleep timer and progress for podcasts and articles",
    "Voice commands, plus Siri and Shortcuts on iPhone",
    "Newsletters arrive at your own Magpie address",
    "Downloads play offline",
  ],
  links: [
    { href: "https://apps.apple.com/app/id6800969346", label: "iOS", icon: AppleIcon, detail: "App Store" },
    {
      href: "https://play.google.com/apps/testing/com.henrydashwood.magpie",
      label: "Android",
      icon: GooglePlayIcon,
      detail: "on Google Play",
    },
    { href: "https://github.com/HenryDashwood/audio-reader", label: "Source", icon: GitHubIcon, detail: "on GitHub" },
  ],
  icon: { src: `${MEDIA}/magpie-icon.jpg`, alt: "Magpie app icon: a black and white magpie with a bright blue tail" },
  theme: {
    section: "bg-[#121212] text-[#f3ede1]",
    kind: "text-[#9fd2ff]",
    body: "text-[#e2dbcd]",
    list: "text-[#c9c2b4]",
    link: "text-[#9fd2ff]! hover:text-white!",
  },
};

const WRITER: Project = {
  id: "writer",
  name: "Writer",
  kind: "Markdown and MDX editor for Mac",
  summary:
    "An editor that keeps you the author. In Craft mode the AI asks questions and leaves margin notes, but never rewrites your prose.",
  features: [
    "Suggested edits show inline, word by word",
    "Editing commands as Markdown files: /proofread, /tighten, /critique",
    "Live preview of maths, tables and React components",
  ],
  links: [{ href: "https://github.com/HenryDashwood/writer", label: "Source", icon: GitHubIcon, detail: "on GitHub" }],
  icon: { src: `${MEDIA}/writer-icon.jpg`, alt: "Writer app icon: an illuminated monk thinking at a laptop" },
  theme: {
    section: "bg-[#14206b] text-[#f6ecd2]",
    kind: "text-[#f0cf7a]",
    body: "text-[#e9e0c8]",
    list: "text-[#d6cdb4]",
    link: "text-[#f0cf7a]! hover:text-white!",
  },
};

const STILL: Project = {
  id: "still",
  name: "Still",
  kind: "Browser extension for Chrome, Edge, Firefox and Safari",
  summary:
    "Blocks the scrolling video viewers on Facebook, X, Instagram and YouTube, and leaves the rest of each site alone.",
  features: [
    "Reels, Shorts and the Watch feed go back to Home",
    "Optional friends-and-following-only feeds",
    "Separate settings for each site",
  ],
  links: [
    {
      href: "https://chromewebstore.google.com/detail/still/jncfgobacikapelknnllgmjgmpjcckbj",
      label: "Chrome",
      icon: ChromeIcon,
      detail: "Web Store",
    },
    {
      href: "https://microsoftedge.microsoft.com/addons/detail/still/fpmcldomenddfippbaopgninfmgaakdi",
      label: "Edge",
      icon: EdgeIcon,
      detail: "Add-ons",
    },
    {
      href: "https://addons.mozilla.org/en-US/firefox/addon/still-feed-control/",
      label: "Firefox",
      icon: FirefoxIcon,
      detail: "Add-ons",
    },
    {
      href: "https://apps.apple.com/app/still-feed-control/id6848100632",
      label: "iOS",
      icon: AppleIcon,
      detail: "App Store",
    },
    {
      href: "https://apps.apple.com/app/still-feed-control/id6848100632?platform=mac",
      label: "Mac",
      icon: AppleIcon,
      detail: "App Store",
    },
    { href: "https://github.com/HenryDashwood/still", label: "Source", icon: GitHubIcon, detail: "on GitHub" },
  ],
  icon: { src: `${MEDIA}/still-icon.png`, alt: "Still icon: two green bars above a wave" },
  theme: {
    section: "bg-[#e6f3ec] text-[#0f3b2e]",
    kind: "text-[#136b52]",
    body: "text-[#1f4a3c]",
    list: "text-[#2c5546]",
    link: "text-[#0f5c46]! hover:text-[#0f3b2e]!",
  },
};

function ProjectText({ project }: { project: Project }) {
  const { theme } = project;
  return (
    <div className="flex min-w-0 flex-[1_1_300px] flex-col gap-4">
      <div className="flex items-center gap-4">
        <Image
          src={project.icon.src}
          alt={project.icon.alt}
          width={64}
          height={64}
          className="size-16 shrink-0 rounded-[15px] bg-transparent!"
        />
        <div className="flex min-w-0 flex-col gap-0.5">
          <h2 id={`${project.id}-heading`} className="m-0! text-[1.75rem]! leading-tight!">
            {project.name}
          </h2>
          <p className={`m-0! font-mallory-book text-[0.9375rem] leading-snug ${theme.kind}`}>{project.kind}</p>
        </div>
      </div>
      <p className={`m-0! leading-relaxed ${theme.body}`}>{project.summary}</p>
      <ul className={`m-0! flex flex-col gap-1.5 pl-5! font-mallory-book text-[0.9375rem] leading-snug ${theme.list}`}>
        {project.features.map((feature) => (
          <li key={feature}>{feature}</li>
        ))}
      </ul>
      <ul className="m-0! flex list-none! flex-wrap gap-x-5 pl-0! font-mallory-book text-[0.9375rem]">
        {project.links.map(({ href, label, icon: Icon, detail }) => (
          <li key={href}>
            <Link
              href={href}
              className={`inline-flex min-h-11 items-center gap-2 no-underline! hover:underline! ${theme.link}`}
            >
              <Icon className="size-4 shrink-0" />
              {label}
              <span className="sr-only"> {detail}</span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}

function Phone({ src, alt, offset, ring }: { src: string; alt: string; offset?: boolean; ring: string }) {
  return (
    <Image
      src={src}
      alt={alt}
      width={600}
      height={1304}
      sizes="150px"
      className={`aspect-[600/1304] h-auto! max-w-[150px] min-w-0 flex-1 rounded-[20px] bg-transparent! object-cover ${ring} ${
        offset ? "sm:mt-6" : ""
      }`}
    />
  );
}

export default async function ProjectsPage() {
  const writer: Project = {
    ...WRITER,
    links: [
      { href: await getWriterDownload(), label: "Download", icon: DownloadIcon, detail: "the latest Mac disk image" },
      ...WRITER.links,
    ],
  };

  return (
    <div className="max-w-[1040px]!">
      <h1 className="mb-8!">Things I’ve built</h1>

      <div className="flex flex-col gap-8">
        <section
          id={MAGPIE.id}
          aria-labelledby={`${MAGPIE.id}-heading`}
          className={`flex scroll-mt-8 flex-wrap items-center gap-8 overflow-hidden rounded-2xl p-6 ring-1 ring-white/10 sm:gap-10 sm:p-10 ${MAGPIE.theme.section}`}
        >
          <ProjectText project={MAGPIE} />
          <div className="flex min-w-0 flex-[2_1_480px] items-start justify-center gap-3 sm:gap-4 sm:pb-6">
            <Phone
              src={`${MEDIA}/magpie-01-following.jpg`}
              alt="Magpie's Following screen listing four feeds"
              ring="shadow-[0_0_0_4px_#262626]"
            />
            <Phone
              src={`${MEDIA}/magpie-02-latest.jpg`}
              alt="Magpie's Latest screen with a newsletter waiting for approval"
              ring="shadow-[0_0_0_4px_#262626]"
              offset
            />
            <Phone
              src={`${MEDIA}/magpie-04-issue.jpg`}
              alt="Magpie reading an article aloud"
              ring="shadow-[0_0_0_4px_#262626]"
            />
            <Phone
              src={`${MEDIA}/magpie-05-settings.jpg`}
              alt="Magpie's settings for playback speed and voice"
              ring="shadow-[0_0_0_4px_#262626]"
              offset
            />
          </div>
        </section>

        <section
          id={WRITER.id}
          aria-labelledby={`${WRITER.id}-heading`}
          className={`flex scroll-mt-8 flex-wrap items-center gap-8 overflow-hidden rounded-2xl p-6 sm:gap-10 sm:p-10 ${WRITER.theme.section}`}
        >
          <ProjectText project={writer} />
          <Image
            src={`${MEDIA}/writer-shot.jpg`}
            alt="Writer editing a note on self-attention, with the attention formula rendered in place"
            width={1383}
            height={868}
            sizes="(min-width: 1040px) 600px, 100vw"
            className="h-auto! w-full min-w-0 flex-[2_1_480px] rounded-lg bg-transparent! shadow-[0_0_0_1px_rgba(255,255,255,0.12),0_16px_32px_rgba(4,8,40,0.45)]"
          />
        </section>

        <section
          id={STILL.id}
          aria-labelledby={`${STILL.id}-heading`}
          className={`relative flex scroll-mt-8 flex-wrap items-start gap-8 overflow-hidden rounded-2xl p-6 pb-20 sm:gap-10 sm:p-10 sm:pb-24 ${STILL.theme.section}`}
        >
          <ProjectText project={STILL} />
          <div className="relative flex min-w-0 flex-[2_1_480px] items-end gap-4">
            <div className="grid min-w-0 flex-1 grid-cols-2 gap-3">
              {[
                ["still-facebook.jpg", "Still's settings for Facebook"],
                ["still-instagram.jpg", "Still's settings for Instagram"],
                ["still-x.jpg", "Still's settings for X"],
                ["still-youtube.jpg", "Still's settings for YouTube"],
              ].map(([file, alt]) => (
                <Image
                  key={file}
                  src={`${MEDIA}/${file}`}
                  alt={alt}
                  width={1280}
                  height={800}
                  sizes="(min-width: 1040px) 230px, 45vw"
                  className="h-auto! w-full rounded-lg bg-transparent!"
                />
              ))}
            </div>
            <Image
              src={`${MEDIA}/still-iphone.jpg`}
              alt="Still running in Safari on iPhone"
              width={600}
              height={1304}
              sizes="110px"
              className="hidden h-auto! w-[110px] shrink-0 rounded-[18px] bg-transparent! shadow-[0_0_0_4px_#0f3b2e] sm:block"
            />
          </div>
          <svg
            aria-hidden="true"
            viewBox="0 0 1200 120"
            preserveAspectRatio="none"
            className="absolute inset-x-0 bottom-0 h-16 w-full"
          >
            <path d="M0 60 C 200 10, 400 10, 600 55 S 1000 110, 1200 50 L 1200 120 L 0 120 Z" fill="#17876a" />
          </svg>
        </section>
      </div>
    </div>
  );
}
