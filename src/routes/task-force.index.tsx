import { createFileRoute } from "@tanstack/react-router";
import { TaskForceList } from "@/components/TaskForceList";

export const Route = createFileRoute("/task-force/")({
  head: () => ({
    meta: [
      { title: "Task Force Follow Up Case" },
      {
        name: "description",
        content:
          "Daftar Task Force Follow Up Case: nomor order, marketplace, brand, kategori case, dan jawaban Tim Operasional.",
      },
      { property: "og:title", content: "Task Force Follow Up Case" },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      {
        property: "og:description",
        content: "Kelola follow up case antara Customer Service dan Tim Operasional dalam satu halaman.",
      },
    ],
  }),
  component: TaskForceList,
});
