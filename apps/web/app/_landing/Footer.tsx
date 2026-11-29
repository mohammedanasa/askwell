import { APP_NAME } from "@askwell/shared";
import { Container } from "../../components/Container";

const links = [
  { href: "#how-it-works", label: "How it works" },
  { href: "#pricing", label: "Pricing" },
  { href: "#install", label: "Install" },
];

export function Footer() {
  return (
    <footer id="footer" className="border-t border-line py-8 text-sm text-muted">
      <Container className="flex flex-col items-center justify-between gap-4 sm:flex-row">
        <p>{APP_NAME}: AI support chat for any website.</p>
        <nav aria-label="Footer" className="flex flex-wrap justify-center gap-x-6">
          {links.map((link) => (
            <a key={link.href} href={link.href} className="py-2 hover:text-fg">
              {link.label}
            </a>
          ))}
        </nav>
      </Container>
    </footer>
  );
}
