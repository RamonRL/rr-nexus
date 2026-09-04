import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { Checklist } from "@/components/colecciones/Checklist";
import { getCollection } from "@/db/collection-queries";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const data = await getCollection(slug);
  return { title: data ? `${data.collection.name} · Colecciones` : "Colección" };
}

export default async function ColeccionPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const data = await getCollection(slug);
  if (!data) notFound();

  return (
    <div className="flex flex-col gap-8">
      <div>
        <Link
          href="/colecciones"
          className="inline-flex items-center gap-1.5 font-mono text-[0.6rem] uppercase tracking-[0.2em] text-muted-foreground outline-none transition-colors duration-150 hover:text-accent focus-visible:ring-2 focus-visible:ring-accent"
        >
          <ArrowLeft className="size-3.5" />
          Colecciones
        </Link>

        {/* La imagen oficial del álbum manda: es la identidad de la colección y
            se reconoce antes de leer nada. El título va debajo y no encima,
            porque encima sería tapar la portada con su propio nombre. */}
        {data.collection.banner ? (
          <div className="relative mt-4 aspect-[6/1] w-full overflow-hidden rounded-lg border border-border">
            <Image
              src={data.collection.banner}
              alt={data.collection.name}
              fill
              priority
              sizes="(min-width: 1024px) 64rem, 100vw"
              className="object-cover"
            />
          </div>
        ) : null}

        <h1 className="mt-4 font-display text-4xl sm:text-5xl">{data.collection.name}</h1>
        <p className="mt-2 font-mono text-[0.58rem] uppercase tracking-[0.24em] text-muted-foreground">
          {data.collection.publisher} · {data.collection.season}
        </p>
      </div>

      <Checklist items={data.items} owned={data.owned} />
    </div>
  );
}
