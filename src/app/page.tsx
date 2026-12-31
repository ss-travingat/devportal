import { loadChangelog } from "@/lib/changelog";
import { formatReleased } from "@/lib/changelog-filter";
import { HomeView } from "./HomeView";

export default function HomePage() {
  const newest = loadChangelog().releases[0];
  return (
    <HomeView
      release={newest && { href: `/changelog/${newest.slug}`, version: newest.version, released: formatReleased(newest.released), summary: newest.summary }}
    />
  );
}
