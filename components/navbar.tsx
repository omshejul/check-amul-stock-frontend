"use client";

import Link from "next/link";
import { useLayoutEffect, useRef, useState } from "react";
import { Ellipsis, Mail, PackageSearch } from "lucide-react";
import posthog from "posthog-js";
import { signOut, useSession } from "next-auth/react";
import { ThemeOptions, ThemeToggle } from "@/components/theme-toggle";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

export function Navbar() {
  const { data: session } = useSession();
  const nav = useRef<HTMLElement>(null);
  const contact = useRef<HTMLAnchorElement>(null);
  const account = useRef<HTMLDivElement>(null);
  const more = useRef<HTMLButtonElement>(null);
  const [overflow, setOverflow] = useState<"none" | "contact" | "both">("both");

  useLayoutEffect(() => {
    const bar = nav.current!;
    const mail = contact.current!;
    const user = account.current!;
    const menu = more.current!;

    // The theme and overflow triggers are both icon buttons of the same size.
    function measure() {
      const gap = parseFloat(getComputedStyle(bar).columnGap);
      const room = bar.clientWidth - user.offsetWidth - menu.offsetWidth - 2 * gap;
      setOverflow(room >= mail.offsetWidth ? "none" : room >= menu.offsetWidth ? "contact" : "both");
    }

    measure();
    const observer = new ResizeObserver(measure);
    [bar, mail, user, menu].forEach((element) => observer.observe(element));
    return () => observer.disconnect();
  }, [overflow]);

  return (
    <header className="sticky top-0 z-50 flex w-full justify-center border-b bg-background/95 px-4 backdrop-blur supports-[backdrop-filter]:bg-background/60">
      <div className="mx-auto flex min-h-14 w-full max-w-6xl items-center gap-2">
        <Link href="/" className="flex min-w-0 items-center gap-2" aria-label="Amul Stock Checker home">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary text-primary-foreground">
            <PackageSearch className="h-4 w-4" aria-hidden="true" />
          </span>
          <span className="font-bold leading-tight">Amul Stock Checker</span>
        </Link>

        {/* Only the account and menu buttons may force the brand to wrap. */}
        <nav
          ref={nav}
          aria-label="Account and appearance"
          className={`relative flex flex-1 items-center justify-end gap-1 ${overflow === "both" ? "" : "min-w-0"}`}
        >
          <Button
            asChild
            variant="ghost"
            className={overflow === "none" ? "" : "invisible absolute transition-none"}
          >
            <a ref={contact} href="mailto:amul@omshejul.com">
              <Mail aria-hidden="true" />
              Contact
            </a>
          </Button>
          {overflow !== "both" && <ThemeToggle />}

          <div ref={account} className="flex shrink-0">
            {session?.user ? (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button
                    variant="ghost"
                    className="relative h-8 w-8 rounded-full"
                    aria-label="Open account menu"
                  >
                    <Avatar className="h-8 w-8">
                      <AvatarImage
                        src={session.user.image || ""}
                        alt={session.user.name || "User"}
                      />
                      <AvatarFallback>
                        {session.user.name?.charAt(0)?.toUpperCase() || "U"}
                      </AvatarFallback>
                    </Avatar>
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent className="w-56" align="end" forceMount>
                  <DropdownMenuLabel className="font-normal">
                    <div className="flex flex-col space-y-1">
                      <p className="text-sm font-medium leading-none">{session.user.name}</p>
                      <p className="break-all text-xs leading-none text-muted-foreground">
                        {session.user.email}
                      </p>
                    </div>
                  </DropdownMenuLabel>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem asChild>
                    <Link href="/#stock-monitor" className="cursor-pointer">
                      My alerts
                    </Link>
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem
                    onClick={() => {
                      posthog.capture("user-signed-out");
                      signOut();
                    }}
                    className="cursor-pointer text-destructive focus:text-destructive"
                  >
                    Sign out
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            ) : (
              <Button
                asChild
                variant="ghost"
                className="px-2 text-primary"
                onClick={() => posthog.capture("sign-in-clicked", { location: "navbar" })}
              >
                <Link href="/auth/signin">Sign in</Link>
              </Button>
            )}
          </div>
          <DropdownMenu key={overflow}>
            <DropdownMenuTrigger asChild>
              <Button
                ref={more}
                variant="ghost"
                size="icon"
                aria-label="More options"
                className={overflow === "none" ? "invisible absolute" : ""}
              >
                <Ellipsis aria-hidden="true" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem asChild>
                <a href="mailto:amul@omshejul.com">
                  <Mail aria-hidden="true" />
                  Contact
                </a>
              </DropdownMenuItem>
              {overflow === "both" && (
                <>
                  <DropdownMenuSeparator />
                  <DropdownMenuLabel>Theme</DropdownMenuLabel>
                  <ThemeOptions />
                </>
              )}
            </DropdownMenuContent>
          </DropdownMenu>
        </nav>
      </div>
    </header>
  );
}
