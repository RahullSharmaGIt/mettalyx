import { NextResponse } from "next/server";
import { auth } from "@/auth";
import prisma from "@/lib/prisma";
import { JobStatus, UserRole } from "@prisma/client";

export async function GET(
  _req: Request,
  context: { params: Promise<{ jobId: string }> }
) {
  const session = await auth();

  if (!session || session.user.role !== UserRole.VENDOR || !session.user.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { jobId } = await context.params;

  if (!jobId) {
    return NextResponse.json({ error: "Job ID is required" }, { status: 400 });
  }

  const job = await prisma.job.findFirst({
    where: {
      id: jobId,
      status: JobStatus.OPEN,
    },
    select: {
      id: true,
      title: true,
      description: true,
      material: true,
      materialGrade: true,
      quantity: true,
      tolerance: true,
      surfaceFinish: true,
      deadline: true,
      location: true,
      status: true,
      createdAt: true,
    },
  });

  if (!job) {
    return NextResponse.json({ error: "Job not found" }, { status: 404 });
  }

  return NextResponse.json({ job });
}
