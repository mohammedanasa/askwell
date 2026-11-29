import { Button } from "../../components/Button";
import { GlassPanel } from "../../components/GlassPanel";
import { Section } from "../../components/Section";
import { PLAN_LIMITS } from "./pricing-mock";

type Plan = (typeof PLAN_LIMITS)["free"];

const count = (value: number) => value.toLocaleString("en-US");
const unlocked = (plan: Plan, pro: string, free: string) => (plan.customize ? pro : free);

const rows: Array<{ label: string; value: (plan: Plan) => string }> = [
  { label: "Projects", value: (p) => count(p.projects) },
  { label: "Messages / month (per project)", value: (p) => count(p.messagesPerMonth) },
  { label: "Knowledge sources (per project)", value: (p) => count(p.knowledgeSources) },
  { label: "Button color", value: (p) => unlocked(p, "Any", "Default") },
  { label: "Button position", value: (p) => unlocked(p, "Any corner", "Bottom right") },
  { label: "Button label", value: (p) => unlocked(p, "Custom", "Default") },
  { label: "Open animation", value: (p) => unlocked(p, "Fade / slide / scale", "Fade") },
  { label: "Header text", value: (p) => unlocked(p, "Custom", "Default") },
  { label: "“Powered by” badge", value: (p) => unlocked(p, "Hidden", "Shown") },
];

const cell = "px-3 py-3 align-top sm:px-6";

export function Pricing() {
  return (
    <Section id="pricing" title="Pricing" intro="Start free. Upgrade to Pro when you need more.">
      <GlassPanel className="overflow-hidden">
        <table className="w-full table-fixed text-left text-sm">
          <caption className="sr-only">Free and Pro plans compared</caption>
          <thead>
            <tr className="border-b border-line text-base">
              <th scope="col" className={`${cell} w-2/5`}>
                <span className="sr-only">Feature</span>
              </th>
              <th scope="col" className={cell}>
                Free
              </th>
              <th scope="col" className={`${cell} bg-glass`}>
                Pro
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {rows.map((row) => (
              <tr key={row.label}>
                <th scope="row" className={`${cell} font-normal text-muted`}>
                  {row.label}
                </th>
                <td className={cell}>{row.value(PLAN_LIMITS.free)}</td>
                <td className={`${cell} bg-glass`}>{row.value(PLAN_LIMITS.pro)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </GlassPanel>
      <div className="mt-8 text-center">
        <Button href="/sign-up">Start free</Button>
      </div>
    </Section>
  );
}
