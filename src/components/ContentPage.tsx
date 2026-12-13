import Link from "next/link";

import Date from "@/components/Date";
import ResearchNoteList from "@/components/ResearchNoteList";
import { RESEARCH_SEQUENCES } from "@/config/researchOrder";
import {
  ContentHeading,
  ContentItem,
  getBacklinks,
  getChildItems,
  getHeadings,
  getNavNode,
  importContent,
  ResearchNavNode,
} from "@/lib/content";

function RailSection({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="font-mallory-book text-sm">
      <h2 className="mt-0! mb-2! border-0! font-mallory-book! text-xs! font-semibold tracking-wider text-chart-muted uppercase">
        {title}
      </h2>
      {children}
    </section>
  );
}

function OnThisPage({ headings }: { headings: ContentHeading[] }) {
  if (headings.length < 2) return null;
  return (
    <RailSection title="On this page">
      <ul className="m-0 list-none! pl-0!">
        {headings.map((heading) => (
          <li key={heading.id} className={heading.depth === 3 ? "pl-3" : ""}>
            <a href={`#${heading.id}`} className="block py-1 leading-snug text-text-muted! hover:text-foreground!">
              {heading.text}
            </a>
          </li>
        ))}
      </ul>
    </RailSection>
  );
}

/** The notes of a folder that is read in order, numbered, with the current one marked. */
function Sequence({ folder, current }: { folder: ResearchNavNode; current: string }) {
  const notes = folder.children.filter((node) => node.kind === "note");
  return (
    <nav aria-label={`${folder.title} in order`} className="mt-14 border-t-2 border-foreground pt-4 font-mallory-book">
      <h2 className="mt-0! mb-2!">
        <Link href={folder.href} className="text-foreground!">
          {folder.title}
        </Link>
      </h2>
      <ol className="m-0! list-none! pl-0!">
        {notes.map((note, i) => {
          const isCurrent = note.href === current;
          return (
            <li key={note.slug} className="border-b border-foreground/12 last:border-b-0">
              <Link
                href={note.href}
                aria-current={isCurrent ? "page" : undefined}
                className={`flex items-center gap-3.5 py-2.5 text-foreground! ${isCurrent ? "font-bold" : ""}`}
              >
                <span
                  aria-hidden="true"
                  className={`flex size-[22px] shrink-0 items-center justify-center rounded-full border border-foreground/35 text-xs font-normal ${
                    isCurrent ? "bg-nav-background text-[#2d2a24]" : ""
                  }`}
                >
                  {i + 1}
                </span>
                {note.title}
              </Link>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

export default async function ContentPage({ item }: { item: ContentItem }) {
  const parentSlug = item.path.slice(0, -1).join("/");
  const [{ default: Markdown }, backlinks, children, sequence] = await Promise.all([
    importContent(item.slug),
    getBacklinks(item.href),
    item.inResearchTree ? getChildItems(item.slug) : Promise.resolve([]),
    RESEARCH_SEQUENCES.has(parentSlug) ? getNavNode(parentSlug) : Promise.resolve(null),
  ]);
  const headings = getHeadings(item.slug);

  return (
    <div className="2xl:grid 2xl:max-w-none! 2xl:grid-cols-[minmax(0,800px)_200px] 2xl:justify-center 2xl:gap-10">
      <article className="min-w-0">
        <h1>{item.title}</h1>
        {item.published && (
          <div className="mb-6 font-mallory-book text-sm text-text-muted">
            <Date dateString={item.published} />
          </div>
        )}

        <Markdown />

        {children.length > 0 && (
          <section className="mt-10">
            <h2>Notes inside this one</h2>
            <ResearchNoteList notes={children} />
          </section>
        )}

        {sequence && <Sequence folder={sequence} current={item.href} />}

        {(backlinks.length > 0 || item.log.length > 0) && (
          <div className="mt-12 grid gap-6 border-t-2 border-nav-background pt-6 sm:grid-cols-2">
            {backlinks.length > 0 && (
              <RailSection title="Linked from">
                <ul className="m-0 list-none! pl-0!">
                  {backlinks.map((source) => (
                    <li key={source.slug} className="py-1">
                      <Link href={source.href} className="text-foreground! hover:underline!">
                        {source.title}
                      </Link>
                    </li>
                  ))}
                </ul>
              </RailSection>
            )}
            {item.log.length > 0 && (
              <RailSection title="Revision log">
                <ol className="m-0 list-none! pl-0!">
                  {item.log.map((entry) => (
                    <li key={`${entry.date}-${entry.note}`} className="py-1">
                      <Date dateString={entry.date} />
                      <span className="block text-foreground">{entry.note}</span>
                    </li>
                  ))}
                </ol>
              </RailSection>
            )}
          </div>
        )}

        {item.tags.length > 0 && (
          <p className="mt-6 font-mallory-book text-sm text-text-muted">Tags: {item.tags.join(", ")}</p>
        )}
      </article>

      <aside className="hidden 2xl:block 2xl:pt-16">
        <div className="sticky top-8 flex max-h-[calc(100vh-4rem)] flex-col gap-8 overflow-y-auto pb-8">
          <OnThisPage headings={headings} />
        </div>
      </aside>
    </div>
  );
}
