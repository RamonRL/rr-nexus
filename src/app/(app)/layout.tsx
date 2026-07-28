import { redirect } from "next/navigation";
import { Toaster } from "sonner";
import { AppShell } from "@/components/AppShell";
import { getCurrentUser } from "@/lib/auth-server";
import { externalLinks } from "@/lib/bridges/links";

/**
 * Layout de todo lo autenticado. La comprobación de sesión está duplicada
 * respecto a `proxy.ts` a propósito: si algún día el matcher del proxy se toca
 * mal, estas páginas siguen protegidas.
 */
export default async function AppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");

  return (
    <>
      <AppShell username={user.username} externalUrls={externalLinks()}>
        {children}
      </AppShell>
      <Toaster
        theme="dark"
        position="bottom-right"
        toastOptions={{
          classNames: {
            toast:
              "!bg-surface !border !border-border !text-foreground !rounded-md !font-sans !shadow-[var(--shadow-elev-2)]",
            title: "!font-sans !text-sm",
            description: "!font-editorial !text-muted-foreground",
            actionButton: "!bg-primary !text-primary-foreground !font-mono !text-[0.6rem] !uppercase !tracking-[0.16em]",
            cancelButton: "!bg-surface-2 !text-muted-foreground",
            error: "!text-danger",
            success: "!text-success",
          },
        }}
      />
    </>
  );
}
