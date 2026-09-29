"use client";

import { ChefHat } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Eyebrow } from "@/components/patterns/Eyebrow";
import type { Recipe } from "@/lib/meal-plan";

/** El plato como botón: abre la receta con cantidades para una ración. */
export function RecipeDialog({ label, recipe }: { label: string; recipe: Recipe }) {
  return (
    <Dialog>
      <DialogTrigger className="group inline text-left underline decoration-border decoration-dotted underline-offset-4 outline-none transition-colors duration-150 hover:text-accent hover:decoration-accent focus-visible:ring-2 focus-visible:ring-accent">
        {label}
        <ChefHat className="ml-1.5 inline size-3.5 -translate-y-px text-muted-foreground transition-colors duration-150 group-hover:text-accent" />
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <Eyebrow>Receta · {recipe.minutes} min · 1 ración</Eyebrow>
          <DialogTitle>{recipe.name}</DialogTitle>
          <DialogDescription>Cantidades ya ajustadas a la carga de ese día.</DialogDescription>
        </DialogHeader>

        <div className="flex flex-col gap-6">
          <ul className="flex flex-col gap-2 border-y border-border py-4">
            {recipe.ingredients.map((ing) => (
              <li key={ing.item} className="flex gap-4 font-editorial text-sm">
                <span className="w-32 shrink-0 text-foreground">{ing.qty}</span>
                <span className="text-foreground/80">{ing.item}</span>
              </li>
            ))}
          </ul>

          <ol className="flex flex-col gap-3">
            {recipe.steps.map((step, i) => (
              <li key={step} className="flex gap-3 font-editorial text-sm leading-relaxed">
                <span className="tabular w-5 shrink-0 font-mono text-[0.6rem] leading-6 text-muted-foreground">
                  {i + 1}
                </span>
                <span className="text-foreground/90">{step}</span>
              </li>
            ))}
          </ol>

          {recipe.tip ? (
            <p className="rounded-md border border-dashed border-border px-4 py-3 font-editorial text-xs leading-relaxed text-muted-foreground">
              {recipe.tip}
            </p>
          ) : null}
        </div>
      </DialogContent>
    </Dialog>
  );
}
