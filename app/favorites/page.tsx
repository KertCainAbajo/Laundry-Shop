import type { Metadata } from "next";
import { FavoritesView } from "./FavoritesView";

export const metadata: Metadata = {
  title: "Favorites & saved places",
  description: "Your saved laundry shops and places, stored on this device.",
  robots: { index: false },
};

export default function FavoritesPage() {
  return <FavoritesView />;
}
