import { createFileRoute } from "@tanstack/react-router";
import { TaskForceList } from "@/components/TaskForceList";

export const Route = createFileRoute("/follow-up-dispatched")({
  head: () => ({
    meta: [
      { title: "Follow Up Dispatched — Provio Care" },
      { name: "description", content: "Daftar case Follow Up Dispatched, dari request Customer Care hingga jawaban petugas Dispatched." },
      { property: "og:title", content: "Follow Up Dispatched — Provio Care" },
      { property: "og:description", content: "Pantau kategori Checked, In Dispatch, Dispatched, dan Sudah Kirim." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: () => <TaskForceList dispatchedFollowUp />,
});