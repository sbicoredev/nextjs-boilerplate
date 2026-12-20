"use client";

import { Moon, Sun } from "lucide-react";
import { flushSync } from "react-dom";

import { Button } from "~/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "~/components/ui/dropdown-menu";
import type { ThemeMode } from "~/constants/theme";
import { useThemeCustomizerStore } from "~/contexts/theme-context";
import { useCircularTransition } from "~/hooks/use-circular-transition";

type Props = {
  variant?: "outline" | "ghost" | "secondary" | "link";
  size?: "sm" | "lg" | "icon" | "icon-sm";
};

export const DashboardThemeToggle = ({ variant, size }: Props) => {
  const setThemeMode = useThemeCustomizerStore((s) => s.setThemeMode);
  // flushSync so the new class is on <html> before the view transition
  // captures its "after" frame.
  const { trigger } = useCircularTransition((mode: ThemeMode) =>
    flushSync(() => setThemeMode(mode))
  );

  return (
    <DropdownMenu>
      <Button
        className="mode-toggle-button"
        render={<DropdownMenuTrigger />}
        size={size}
        variant={variant}
      >
        <Sun className="h-[1.2rem] w-[1.2rem] scale-100 rotate-0 transition-all dark:scale-0 dark:-rotate-90" />
        <Moon className="absolute h-[1.2rem] w-[1.2rem] scale-0 rotate-90 transition-all dark:scale-100 dark:rotate-0" />
        <span className="sr-only">Toggle theme</span>
      </Button>
      <DropdownMenuContent align="end">
        <DropdownMenuItem onClick={(e) => trigger(e, "dark")}>
          Dark
        </DropdownMenuItem>
        <DropdownMenuItem onClick={(e) => trigger(e, "light")}>
          Light
        </DropdownMenuItem>
        <DropdownMenuItem onClick={(e) => trigger(e, "system")}>
          System
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
};
