import type { Metadata } from "next";
import { Search } from "lucide-react";
import { EntryList } from "@/components/diario/EntryList";
import { moduleItems } from "@/components/nav-config";
import { getJournal } from "@/db/journal-queries";
import { EmptyState } from "@/rr-design/components/EmptyState";
import { today } from "@/lib/today";

export const metadata: Metadata = {
  title: "Diario · Historial",
  description: "Buscar y releer todo lo escrito.",
};

const MODULES = moduleItems.map(({ href, label, colorVar }) => ({ href, label, colorVar }));

export default async function HistorialPage() {
  const entries = await getJournal();

  if (entries.length === 0) {
    return (
      <EmptyState
        icon={<Search className="size-5" />}
        title="Nada escrito todavía"
        description="Aquí se busca y se relee. En cuanto haya entradas, esta es la pantalla que justifica escribirlas: una palabra, un tipo, un módulo, y ver qué decías de esto hace medio año."
      />
    );
  }

  return <EntryList entries={entries} today={today()} modules={MODULES} />;
}
