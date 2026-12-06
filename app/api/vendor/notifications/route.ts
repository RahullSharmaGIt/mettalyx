import { NextResponse } from "next/server";
import { auth } from "@/auth";
import prisma from "@/lib/prisma";
import { UserRole } from "@prisma/client";

export async function GET() {
  const session = await auth();

  if (!session || session.user.role !== UserRole.VENDOR || !session.user.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const rows = await prisma.vendorNotification.findMany({
    where: { vendorId: session.user.id },
    include: {
      job: {
        select: {
          id: true,
          title: true,
        },
      },
    },
    orderBy: { createdAt: "desc" },
    take: 20,
  });

  const notifications = rows.map((row) => ({
    jobId: row.jobId,
    title: row.job.title,
    receivedAt: row.createdAt.toISOString(),
    read: row.isRead,
  }));

  return NextResponse.json({ notifications });
}

export async function PATCH(req: Request) {
  const session = await auth();

  if (!session || session.user.role !== UserRole.VENDOR || !session.user.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = (await req.json().catch(() => ({}))) as {
    jobId?: string;
    markAll?: boolean;
  };

  if (body.markAll) {
    await prisma.vendorNotification.updateMany({
      where: {
        vendorId: session.user.id,
        isRead: false,
      },
      data: {
        isRead: true,
        readAt: new Date(),
      },
    });
    return NextResponse.json({ updated: true });
  }

  if (!body.jobId || typeof body.jobId !== "string") {
    return NextResponse.json({ error: "jobId is required" }, { status: 400 });
  }

  await prisma.vendorNotification.updateMany({
    where: {
      vendorId: session.user.id,
      jobId: body.jobId,
      isRead: false,
    },
    data: {
      isRead: true,
      readAt: new Date(),
    },
  });

  return NextResponse.json({ updated: true, jobId: body.jobId });
}
