import type { Metadata } from "next";
import Home from "@/components/Home";
import { Game } from "@/lib/game";

type PageProps = {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
};

// ?game=birthright shows Birthright; anything else (or nothing) shows Conquest
async function readGame(searchParams: PageProps['searchParams']): Promise<Game> {
  const { game } = await searchParams;
  return game === 'birthright' ? 'birthright' : 'conquest';
}

// the tab title is right from the first draw, too
export async function generateMetadata({ searchParams }: PageProps): Promise<Metadata> {
  const game = await readGame(searchParams);
  return { title: game === 'birthright' ? 'FE Birthright' : 'FE Conquest' };
}

// Read the game on the server, so the page is drawn as that game straight away.
// Everything interactive is in components/Home.tsx.
export default async function Page({ searchParams }: PageProps) {
  return <Home initialGame={await readGame(searchParams)} />;
}
