import prisma from "@/lib/prisma";
import { VendorStatus } from "@prisma/client";

interface MatchableJob {
  title: string;
  description?: string | null;
  material: string;
  surfaceFinish?: string | null;
}

/**
 * Returns userIds of verified, onboarded vendors whose capabilities match the job.
 * Falls back to all verified, onboarded vendors if no capability keyword matches
 * so RFQs without explicit process keywords in title/description still reach vendors.
 */
export async function findEligibleVendorIds(
  job: MatchableJob
): Promise<string[]> {
  const verifiedVendors = await prisma.vendorProfile.findMany({
    where: {
      status: VendorStatus.VERIFIED,
      isOnboarded: true,
    },
    select: {
      userId: true,
      capabilities: {
        select: {
          capabilities: true,
        },
      },
    },
  });

  if (verifiedVendors.length === 0) {
    return [];
  }

  const jobSearchText = [
    job.title,
    job.description ?? "",
    job.material,
    job.surfaceFinish ?? "",
  ]
    .join(" ")
    .toLowerCase();

  const matchedIds = verifiedVendors
    .filter((vendor) => {
      const caps = vendor.capabilities?.capabilities ?? [];
      if (caps.length === 0) return false;

      return caps.some((cap) => {
        const normalizedCap = cap.trim().toLowerCase();
        if (!normalizedCap) return false;

        // Match full capability phrase or any significant token (>= 3 chars)
        if (jobSearchText.includes(normalizedCap)) return true;

        const tokens = normalizedCap
          .split(/[\s/,_-]+/)
          .filter((t) => t.length >= 3);
        return tokens.some((token) => jobSearchText.includes(token));
      });
    })
    .map((vendor) => vendor.userId);

  if (matchedIds.length > 0) {
    return matchedIds;
  }

  return verifiedVendors.map((vendor) => vendor.userId);
}
