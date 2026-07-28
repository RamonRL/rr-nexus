/**
 * cn — the class merge helper every rr-design component uses.
 * clsx for conditional classes + tailwind-merge to resolve conflicts.
 *
 *   npm i clsx tailwind-merge
 */
import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}
