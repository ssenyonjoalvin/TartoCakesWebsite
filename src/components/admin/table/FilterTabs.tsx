"use client";

export default function FilterTabs<Id extends string>({
  label,
  items,
  active,
  onChange,
}: {
  label: string;
  items: readonly { id: Id; label: string; count?: number }[];
  active: Id;
  onChange: (id: Id) => void;
}) {
  return (
    <div role="group" aria-label={label} className="flex w-fit max-w-full gap-0.5 overflow-x-auto rounded-xl bg-[#E8E8EB] p-1">
      {items.map((item) => (
        <button
          key={item.id}
          type="button"
          aria-pressed={active === item.id}
          onClick={() => onChange(item.id)}
          className={`whitespace-nowrap rounded-lg px-3 py-1.5 text-sm font-semibold transition ${
            active === item.id
              ? "bg-white text-tarto-red shadow-[0_1px_3px_rgba(0,0,0,0.12)]"
              : "text-[#555] hover:text-[#2B2B2B]"
          }`}
        >
          {item.label}
          {item.count === undefined ? null : (
            <>
              {/* A real space, so a screen reader does not say "All12". */}
              {" "}
              <span className="ml-0.5 font-normal text-[#6B6B6B]">{item.count.toLocaleString("en-UG")}</span>
            </>
          )}
        </button>
      ))}
    </div>
  );
}
