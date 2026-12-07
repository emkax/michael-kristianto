import { getSiteView } from "@/content";
import { renderLlmsFullTxt } from "@/lib/llms";

export const dynamic = "force-static";

export function GET() {
  const view = getSiteView();
  return new Response(renderLlmsFullTxt(view), {
    headers: {
      "Content-Type": "text/markdown; charset=utf-8",
      "Cache-Control": "public, max-age=3600, s-maxage=86400",
    },
  });
}
