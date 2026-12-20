import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { LegalNotice } from "./legal-notice";

const config = vi.hoisted(() => ({ legal: { terms: "", privacy: "" } }));
vi.mock("~/configs/site-config", () => ({ siteConfig: config }));

describe("LegalNotice", () => {
  it("renders plain text, not dead links, until URLs are configured", () => {
    config.legal = { terms: "", privacy: "" };
    render(<LegalNotice />);
    expect(screen.queryAllByRole("link")).toHaveLength(0);
    expect(screen.getByText(/Terms of Service/u)).toBeInTheDocument();
    expect(screen.getByText(/Privacy Policy/u)).toBeInTheDocument();
  });

  it("links each document once its URL is set", () => {
    config.legal = { terms: "/terms", privacy: "" };
    render(<LegalNotice />);
    expect(
      screen.getByRole("link", { name: "Terms of Service" })
    ).toHaveAttribute("href", "/terms");
    expect(screen.queryByRole("link", { name: "Privacy Policy" })).toBeNull();
  });
});
