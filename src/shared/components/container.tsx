import { mergeProps } from "@base-ui/react/merge-props";
import { useRender } from "@base-ui/react/use-render";
import { cn } from "cn";
import type React from "react";

type ContainerProps = useRender.ComponentProps<"div">;

const Container = ({ className, render, ...props }: ContainerProps) => {
  const containerClasses = cn("mx-auto max-w-7xl p-4 lg:p-6", className);

  return useRender({
    defaultTagName: "div",
    render,
    props: mergeProps<"div">(
      // `data-*` is valid in JSX but not in a typed object literal.
      {
        className: containerClasses,
        "data-slot": "container",
      } as React.ComponentProps<"div">,
      props
    ),
  });
};

export { Container };
