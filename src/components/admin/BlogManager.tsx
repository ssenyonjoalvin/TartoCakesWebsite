"use client";

import { useMemo } from "react";
import Link from "next/link";
import AdminPageHeader from "@/components/admin/AdminPageHeader";
import CopyBlogPromptButton from "@/components/admin/CopyBlogPromptButton";
import AdminTable, { recordLink, StatusBadge } from "@/components/admin/table/AdminTable";
import RowMenu from "@/components/admin/table/RowMenu";
import TablePagination from "@/components/admin/TablePagination";
import { useTablePagination } from "@/components/admin/useTablePagination";
import {
  deleteBlogPost,
  toggleBlogStatus,
} from "@/app/admin/(dashboard)/blog/actions";
import { matchesSearch, useAdminSearch } from "@/components/admin/AdminSearch";

export type BlogRow = {
  id: string;
  title: string;
  slug: string;
  thumbnail: string | null;
  category: string;
  status: "DRAFT" | "PUBLISHED";
  authorName: string;
  dateLabel: string;
};

type Props = {
  posts: BlogRow[];
};

function PlaceholderThumb() {
  return (
    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#F0F0F0] text-[#B0B0B0]">
      <svg viewBox="0 0 24 24" className="h-4 w-4 fill-none stroke-current stroke-1.5" aria-hidden>
        <rect x="3" y="5" width="18" height="14" rx="2" />
        <circle cx="8.5" cy="10" r="1.5" />
        <path d="m21 16-5.5-5.5L8 18" />
      </svg>
    </div>
  );
}

export default function BlogManager({ posts }: Props) {
  const { query } = useAdminSearch();
  const visible = useMemo(
    () =>
      posts.filter((post) =>
        matchesSearch(
          query,
          post.title,
          post.slug,
          post.category,
          post.authorName,
          post.status
        )
      ),
    [posts, query]
  );
  const pagination = useTablePagination(visible, query);

  return (
    <div>
      <AdminPageHeader
        title="Blog Management"
        description="Manage your bakery's stories, recipes, and news."
        actions={
          <>
            <CopyBlogPromptButton />
            <Link
              href="/admin/blog/new"
              className="rounded-xl bg-tarto-red px-4 py-2.5 text-sm font-bold text-white hover:bg-tarto-red/90"
            >
              + Create New Post
            </Link>
          </>
        }
      />

      <AdminTable
        className="mt-6"
        headings={["Post", "Category", "Author", "Date", { label: "Actions", hidden: true }]}
        empty={
          pagination.total > 0 ? null : query.trim() ? (
            "No posts match this search."
          ) : (
            <>
              No blog posts yet.{" "}
              <Link href="/admin/blog/new" className="font-semibold text-tarto-red hover:underline">
                Create your first post
              </Link>
              .
            </>
          )
        }
        footer={
          <TablePagination
            page={pagination.page}
            totalPages={pagination.totalPages}
            total={pagination.total}
            from={pagination.from}
            to={pagination.to}
            onPageChange={pagination.setPage}
            label="posts"
          />
        }
      >
        {pagination.items.map((post) => {
          const published = post.status === "PUBLISHED";
          return (
            <tr key={post.id}>
              <td className="min-w-64">
                <div className="flex items-center gap-3">
                  {post.thumbnail ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={post.thumbnail} alt="" className="h-9 w-9 shrink-0 rounded-lg bg-[#F3F3F3] object-cover" />
                  ) : (
                    <PlaceholderThumb />
                  )}
                  <Link href={`/admin/blog/${post.id}/edit`} className={recordLink}>{post.title}</Link>
                  <StatusBadge tone={published ? "good" : "muted"}>{published ? "Published" : "Draft"}</StatusBadge>
                </div>
              </td>
              <td className="whitespace-nowrap">{post.category}</td>
              <td className="whitespace-nowrap">{post.authorName}</td>
              <td className="whitespace-nowrap">{post.dateLabel}</td>
              <td>
                <RowMenu
                  label={post.title}
                  actions={[
                    { label: "Edit", href: `/admin/blog/${post.id}/edit` },
                    { label: published ? "Unpublish" : "Publish", action: toggleBlogStatus, fields: { id: post.id } },
                    {
                      label: "Delete",
                      danger: true,
                      action: deleteBlogPost,
                      fields: { id: post.id },
                      confirm: `Delete "${post.title}"? This cannot be undone.`,
                    },
                  ]}
                />
              </td>
            </tr>
          );
        })}
      </AdminTable>
    </div>
  );
}
