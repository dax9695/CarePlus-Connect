import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "CarePlus Connect | Hospital Admin Console",
  description:
    "Internal hospital operations, doctor schedule controls, diagnostic queues, PDF report AI ingestion, and database administration for CarePlus Connect Hospital, Ahmedabad.",
};

export default function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <div className="min-h-screen">{children}</div>;
}
