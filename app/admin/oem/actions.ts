"use server";

import { auth } from "@/auth";
import prisma from "@/lib/prisma";
import { UserRole } from "@prisma/client";
import { revalidatePath } from "next/cache";
import { emitNewJob } from "@/lib/socket-emitter";
import { findEligibleVendorIds } from "@/lib/vendor-matching";

export const approveJob = async (jobId: string, targetPrice: number, minFloor: number) => {
  const session = await auth();

  if (!session || session.user.role !== UserRole.ADMIN) {
    throw new Error("Unauthorized");
  }

  const job = await prisma.job.update({
    where: { id: jobId },
    data: {
      status: "OPEN",
      targetVendorPrice: targetPrice,
      minPriceFloor: minFloor,
    },
    select: {
      id: true,
      title: true,
      description: true,
      material: true,
      surfaceFinish: true,
    },
  });

  // Notify eligible vendors only after Admin approves the job
  const eligibleVendorIds = await findEligibleVendorIds(job);

  if (eligibleVendorIds.length > 0) {
    await prisma.vendorNotification.createMany({
      data: eligibleVendorIds.map((vendorId) => ({
        vendorId,
        jobId: job.id,
      })),
      skipDuplicates: true,
    });
  }

  await emitNewJob(job.id, eligibleVendorIds);

  revalidatePath("/admin/oem");
};

export const rejectJob = async (jobId: string) => {
  const session = await auth();

  if (!session || session.user.role !== UserRole.ADMIN) {
    throw new Error("Unauthorized");
  }

  await prisma.job.update({
    where: { id: jobId },
    data: { status: "CANCELLED" },
  });

  revalidatePath("/admin/oem");
};

export const unlockBid = async (bidId: string) => {
  const session = await auth();

  if (!session || session.user.role !== UserRole.ADMIN) {
    throw new Error("Unauthorized");
  }

  await prisma.bid.update({
    where: { id: bidId },
    data: {
      isLocked: false,
      unlockRequested: false,
      updateCount: 0 // Reset the counter to allow one more free edit
    }
  });

  revalidatePath("/admin/oem");
};
