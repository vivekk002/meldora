import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { redirect, notFound } from "next/navigation";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import DocumentEditor from "@/components/documents/editor";

export default async function DocumentPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const session = await auth();
  if (!session?.user?.id) {
    redirect("/login");
  }

  const { id } = await params;

  const document = await prisma.document.findFirst({
    where: {
      id,
      workspace: { members: { some: { userId: session.user.id } } },
    },
  });

  if (!document) {
    notFound();
  }

  return (
    <div className="flex flex-col gap-4">
      <Link
        href="/dashboard/documents"
        className="text-sm text-muted-foreground hover:text-primary inline-flex items-center gap-1 w-fit"
      >
        <ArrowLeft className="h-4 w-4" /> Back to documents
      </Link>
      <DocumentEditor
        documentId={document.id}
        initialTitle={document.title}
        initialContent={document.content}
      />
    </div>
  );
}
