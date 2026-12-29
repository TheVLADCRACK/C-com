import { loadFront, type FrontParams } from "@/components/store/ctx";
import { Site } from "@/components/store/site";

export default async function StoreHome({ params, searchParams }: FrontParams & { searchParams: Promise<{ apercu?: string }> }) {
  const { store, base, data } = await loadFront(params);
  return <Site sections={store.sections} data={data} base={base} live={(await searchParams).apercu === "1"} />;
}
