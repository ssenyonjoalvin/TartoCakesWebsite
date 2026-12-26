import type { CompareCake } from "@/lib/compare";
import { sizeLabel } from "@/lib/compare";

export type Picks = { size: string; flavor: string };

type Props = {
  cake: CompareCake;
  picks: Picks;
  onPick: (key: keyof Picks, value: string) => void;
};

/** Size and flavour choices for one cake. They go along with its request. */
export default function CompareOptions({ cake, picks, onPick }: Props) {
  const fields = [
    { key: "size", label: "Size", options: cake.sizes },
    { key: "flavor", label: "Flavour", options: cake.flavors },
  ] as const;

  return fields.map(({ key, label, options }) =>
    options.length === 0 ? null : (
      <label key={key} className="mb-2 block text-xs font-semibold text-tarto-ink/70">
        {label}
        <span className="sr-only"> for {cake.name}</span>
        {/* 16px text on phones: iOS zooms the page when a smaller field is focused. */}
        <select
          value={picks[key]}
          onChange={(e) => onPick(key, e.target.value)}
          className="mt-1 min-h-10 w-full rounded-lg border border-black/15 bg-white px-1.5 text-base text-tarto-ink outline-none focus:border-tarto-red focus:ring-2 focus:ring-tarto-red/25 sm:px-2.5 sm:text-sm"
        >
          <option value="">Choose…</option>
          {options.map((option) => (
            <option key={option} value={option}>
              {key === "size" ? sizeLabel(option, cake.sizeServings) : option}
            </option>
          ))}
        </select>
      </label>
    )
  );
}
