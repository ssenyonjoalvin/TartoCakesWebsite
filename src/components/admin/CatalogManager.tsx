"use client";

import { useActionState, useMemo, useState } from "react";
import AdminDialog from "@/components/admin/AdminDialog";
import AdminPageHeader from "@/components/admin/AdminPageHeader";
import AdminTable, { StatusBadge } from "@/components/admin/table/AdminTable";
import RowMenu from "@/components/admin/table/RowMenu";
import TablePagination from "@/components/admin/TablePagination";
import { useTablePagination } from "@/components/admin/useTablePagination";
import {
  createCatalogItem,
  updateCatalogItem,
  deleteCatalogItem,
  toggleCatalogItem,
  type CatalogFormState,
  type CatalogKind,
} from "@/app/admin/(dashboard)/settings/catalog-actions";
import { matchesSearch, useAdminSearch } from "@/components/admin/AdminSearch";

export type CatalogRow = {
  id: string;
  name: string;
  description: string | null;
  active: boolean;
  sortOrder: number;
  servings?: number | null;
  slug?: string;
};

type Props = {
  kind: CatalogKind;
  title: string;
  description: string;
  singular: string;
  items: CatalogRow[];
  showServings?: boolean;
};

const initialState: CatalogFormState = {};

const inputClass =
  "mt-1.5 w-full rounded-xl border border-[#E0E0E0] bg-[#F7F7F7] px-3 py-2.5 text-sm outline-none focus:border-tarto-red/40 focus:bg-white";

function CatalogFormFields({
  kind,
  singular,
  showServings,
  item,
}: {
  kind: CatalogKind;
  singular: string;
  showServings: boolean;
  item?: CatalogRow | null;
}) {
  return (
    <>
      {item ? <input type="hidden" name="id" value={item.id} /> : null}

      <div>
        <label htmlFor="name" className="text-sm font-semibold text-[#333]">
          Name
        </label>
        <input
          id="name"
          name="name"
          required
          defaultValue={item?.name ?? ""}
          className={inputClass}
          placeholder={
            showServings
              ? 'e.g. 8"'
              : kind === "occasions"
                ? "e.g. Birthday"
                : "e.g. Red Velvet"
          }
        />
      </div>

      <div>
        <label htmlFor="description" className="text-sm font-semibold text-[#333]">
          Description
        </label>
        <textarea
          id="description"
          name="description"
          rows={2}
          defaultValue={item?.description ?? ""}
          className={inputClass}
        />
      </div>

      {showServings ? (
        <div>
          <label htmlFor="servings" className="text-sm font-semibold text-[#333]">
            Servings (optional)
          </label>
          <input
            id="servings"
            name="servings"
            type="number"
            min={1}
            defaultValue={item?.servings ?? ""}
            className={inputClass}
          />
        </div>
      ) : null}

      {item ? (
        <label className="flex items-center gap-2 text-sm text-[#555]">
          <input
            type="checkbox"
            name="active"
            defaultChecked={item.active}
            className="h-4 w-4 accent-tarto-red"
          />
          Active — shown when choosing cake options
        </label>
      ) : null}

      <p className="sr-only">{singular}</p>
    </>
  );
}

export default function CatalogManager({
  kind,
  title,
  description,
  singular,
  items,
  showServings = false,
}: Props) {
  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState<CatalogRow | null>(null);

  const createAction = createCatalogItem.bind(null, kind);
  const updateAction = updateCatalogItem.bind(null, kind);
  const deleteAction = deleteCatalogItem.bind(null, kind);
  const toggleAction = toggleCatalogItem.bind(null, kind);

  const [createState, createFormAction, createPending] = useActionState(
    createAction,
    initialState
  );
  const [updateState, updateFormAction, updatePending] = useActionState(
    updateAction,
    initialState
  );

  const { query } = useAdminSearch();
  const visible = useMemo(
    () =>
      items.filter((item) =>
        matchesSearch(query, item.name, item.description, item.slug)
      ),
    [items, query]
  );
  const pagination = useTablePagination(visible, query);

  return (
    <div>
      <AdminPageHeader
        title={title}
        description={description}
        actions={
          <button
            type="button"
            onClick={() => {
              setAdding(true);
              setEditing(null);
            }}
            className="rounded-xl bg-tarto-red px-4 py-2.5 text-sm font-bold text-white hover:bg-tarto-red/90"
          >
            + Add {singular}
          </button>
        }
      />

      <AdminDialog
        open={adding}
        title={`Add ${singular}`}
        description={`Create a new ${singular} for products and quotes.`}
        onClose={() => setAdding(false)}
      >
        <form action={createFormAction} className="mt-5 space-y-4">
          <CatalogFormFields
            kind={kind}
            singular={singular}
            showServings={showServings}
          />
          {createState.error ? (
            <p className="rounded-md bg-tarto-red/10 px-3 py-2 text-sm text-tarto-red">
              {createState.error}
            </p>
          ) : null}
          <div className="flex gap-3 pt-1">
            <button
              type="submit"
              disabled={createPending}
              className="rounded-xl bg-tarto-red px-4 py-2.5 text-sm font-bold text-white disabled:opacity-70"
            >
              {createPending ? "Adding..." : `Add ${singular}`}
            </button>
            <button
              type="button"
              onClick={() => setAdding(false)}
              className="text-sm font-semibold text-[#777] hover:text-tarto-red"
            >
              Cancel
            </button>
          </div>
        </form>
      </AdminDialog>

      <AdminDialog
        open={Boolean(editing)}
        title={`Edit ${singular}`}
        description={`Update this ${singular}.`}
        onClose={() => setEditing(null)}
      >
        {editing ? (
          <form
            key={editing.id}
            action={updateFormAction}
            className="mt-5 space-y-4"
          >
            <CatalogFormFields
              kind={kind}
              singular={singular}
              showServings={showServings}
              item={editing}
            />
            {updateState.error ? (
              <p className="rounded-md bg-tarto-red/10 px-3 py-2 text-sm text-tarto-red">
                {updateState.error}
              </p>
            ) : null}
            <div className="flex gap-3 pt-1">
              <button
                type="submit"
                disabled={updatePending}
                className="rounded-xl bg-tarto-red px-4 py-2.5 text-sm font-bold text-white disabled:opacity-70"
              >
                {updatePending ? "Saving..." : "Save changes"}
              </button>
              <button
                type="button"
                onClick={() => setEditing(null)}
                className="text-sm font-semibold text-[#777] hover:text-tarto-red"
              >
                Cancel
              </button>
            </div>
          </form>
        ) : null}
      </AdminDialog>

      <AdminTable
        className="mt-6"
        headings={["Name", "Description", ...(showServings ? ["Servings"] : []), { label: "Actions", hidden: true }]}
        empty={
          visible.length > 0
            ? null
            : query.trim()
              ? `No ${title.toLowerCase()} match this search.`
              : `No ${title.toLowerCase()} yet. Add your first ${singular}.`
        }
        footer={
          <TablePagination
            page={pagination.page}
            totalPages={pagination.totalPages}
            total={pagination.total}
            from={pagination.from}
            to={pagination.to}
            onPageChange={pagination.setPage}
            label={title.toLowerCase()}
          />
        }
      >
        {pagination.items.map((item) => (
          <tr key={item.id}>
            <td className="min-w-40">
              <span className="mr-2.5 font-semibold text-[#2B2B2B]">{item.name}</span>
              <StatusBadge tone={item.active ? "good" : "muted"}>{item.active ? "Active" : "Hidden"}</StatusBadge>
            </td>
            <td className="max-w-xs truncate">{item.description || "—"}</td>
            {showServings ? <td>{item.servings ?? "—"}</td> : null}
            <td>
              <RowMenu
                label={item.name}
                actions={[
                  {
                    label: "Edit",
                    onSelect: () => {
                      setEditing(item);
                      setAdding(false);
                    },
                  },
                  {
                    label: item.active ? "Hide" : "Show",
                    action: toggleAction,
                    fields: { id: item.id, active: String(item.active) },
                  },
                  {
                    label: "Delete",
                    danger: true,
                    action: deleteAction,
                    fields: { id: item.id },
                    confirm: `Delete ${singular} "${item.name}"? This cannot be undone.`,
                  },
                ]}
              />
            </td>
          </tr>
        ))}
      </AdminTable>
    </div>
  );
}
