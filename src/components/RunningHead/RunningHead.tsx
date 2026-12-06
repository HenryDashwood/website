import { RESEARCH_SEQUENCES } from "@/config/researchOrder";
import { getResearchNav, getStandalonePosts } from "@/lib/content";

import RunningHeadClient from "./RunningHeadClient";

/** The bar at the top of every page except the home page: where you are, and what sits beside it. */
export default async function RunningHead() {
  const [research, posts] = await Promise.all([getResearchNav(), getStandalonePosts()]);
  return (
    <RunningHeadClient
      research={research}
      posts={posts.map(({ href, title }) => ({ href, title }))}
      sequences={[...RESEARCH_SEQUENCES]}
    />
  );
}
