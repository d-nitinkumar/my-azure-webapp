import type { ReactNode } from "react";
import { Shell } from "./shell";
import {
  Avatar as AvatarRoot,
  AvatarFallback,
  AvatarImage,
} from "./ui/avatar";

export function PortalShell({ children }: { children: ReactNode }) {
  return <Shell>{children}</Shell>;
}

export function Avatar({
  name,
  image,
  size = "md",
}: {
  name: string;
  image?: string | null;
  size?: "md" | "lg";
}) {
  const initials = name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0])
    .join("")
    .toUpperCase();

  return (
    <AvatarRoot className={size === "lg" ? "h-16 w-16" : "h-10 w-10"}>
      {image && <AvatarImage src={image} alt={name} />}
      <AvatarFallback className="bg-primary/10 font-semibold text-primary">
        {initials || "M"}
      </AvatarFallback>
    </AvatarRoot>
  );
}

export function PageHeading({
  eyebrow,
  title,
  description,
  action,
}: {
  eyebrow: string;
  title: string;
  description: string;
  action?: ReactNode;
}) {
  return (
    <header className="mb-8 flex flex-wrap items-end justify-between gap-4">
      <div>
        <p className="font-mono-app text-[10px] uppercase tracking-[.18em] text-primary">
          {eyebrow}
        </p>
        <h1 className="mt-2 font-display text-4xl font-bold tracking-[-.05em] text-primary">
          {title}
        </h1>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-muted-foreground">
          {description}
        </p>
      </div>
      {action}
    </header>
  );
}

export function StatPill({ children }: { children: ReactNode }) {
  return (
    <span className="inline-flex items-center rounded-full bg-secondary px-3 py-2 text-xs font-semibold">
      {children}
    </span>
  );
}
