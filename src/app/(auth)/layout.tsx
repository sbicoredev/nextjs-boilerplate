import { PublicHtml } from "~/components/public-html";

export default function AuthLayout({ children }: React.PropsWithChildren) {
  return (
    <PublicHtml>
      <div className="flex min-h-screen flex-col">
        <main className="grid grow">{children}</main>
      </div>
    </PublicHtml>
  );
}
