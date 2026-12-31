import { Shell } from "@/components/ui/Shell";
import { StyleGallery } from "@/components/styles/StyleGallery";
import { MY_STYLES } from "@/lib/styles/styleGallery";

export default async function Styles({ searchParams }: { searchParams: Promise<{ group?: string }> }) {
  const group = (await searchParams).group === MY_STYLES ? MY_STYLES : "All";
  return (
    <Shell title="Styles" subtitle="Preview a style and use it in a new video.">
      <StyleGallery key={group} initialGroup={group} />
    </Shell>
  );
}
