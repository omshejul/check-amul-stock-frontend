"use client";

import * as React from "react";
import { Moon, Sun, Monitor } from "lucide-react";
import { useTheme } from "next-themes";
import posthog from 'posthog-js';

import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

export function ThemeOptions() {
  const { setTheme } = useTheme();

  return (["light", "dark", "system"] as const).map((theme) => {
    const Icon = { light: Sun, dark: Moon, system: Monitor }[theme];
    return (
      <DropdownMenuItem
        key={theme}
        onSelect={() => {
          setTheme(theme);
          posthog.capture("theme_changed", { theme });
        }}
      >
        <Icon className="mr-2 h-4 w-4" />
        <span className="capitalize">{theme}</span>
      </DropdownMenuItem>
    );
  });
}

export function ThemeToggle() {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="outline" size="icon">
          <Sun className="h-[1.2rem] w-[1.2rem] rotate-0 scale-100 transition-all dark:-rotate-90 dark:scale-0" />
          <Moon className="absolute h-[1.2rem] w-[1.2rem] rotate-90 scale-0 transition-all dark:rotate-0 dark:scale-100" />
          <span className="sr-only">Toggle theme</span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <ThemeOptions />
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
