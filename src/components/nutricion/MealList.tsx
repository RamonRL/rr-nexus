import { RecipeDialog } from "@/components/nutricion/RecipeDialog";
import type { Meal } from "@/lib/meal-plan";

/** Las comidas de un día, en columna de hora. La alternativa de cantina va debajo del plato de casa. */
export function MealList({ meals }: { meals: Meal[] }) {
  return (
    <ol className="flex flex-col gap-4">
      {meals.map((m) => (
        <li key={m.slot} className="flex gap-4">
          <span className="tabular w-11 shrink-0 pt-0.5 font-mono text-[0.6rem] tracking-[0.08em] text-muted-foreground">
            {m.time}
          </span>
          <div className="flex min-w-0 flex-col gap-1">
            <span className="font-mono text-[0.52rem] uppercase tracking-[0.2em] text-muted-foreground">
              {m.slot}
            </span>
            <p className="font-editorial text-sm leading-snug text-foreground/90">
              {m.cantina ? <span className="text-muted-foreground">En casa · </span> : null}
              {m.recipe ? <RecipeDialog label={m.dish} recipe={m.recipe} /> : m.dish}
            </p>
            {m.cantina ? (
              <p className="font-editorial text-sm leading-snug text-foreground/90">
                <span className="text-muted-foreground">En la cantina · </span>
                {m.cantina}
              </p>
            ) : null}
            {m.note ? (
              <p className="font-editorial text-xs leading-snug text-muted-foreground/80">{m.note}</p>
            ) : null}
          </div>
        </li>
      ))}
    </ol>
  );
}
