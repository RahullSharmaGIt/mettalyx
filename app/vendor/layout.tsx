import { auth } from "@/auth";
import prisma from "@/lib/prisma";
import { UserRole } from "@prisma/client";
import { redirect } from "next/navigation";
import { IndustrialLayoutWrapper } from "@/components/vendor/industrial-layout-wrapper";
import { VendorSocketProvider } from "@/components/vendor/vendor-socket-provider";

//Pass session.user.id to the socket initializer.


export default async function VendorLayout({
    children,
}: {
    children: React.ReactNode;
}) {
    const session = await auth();

    if (
    !session ||
    session.user.role !== UserRole.VENDOR ||
    !session.user.id
) {
    redirect("/auth/login");
}

    const user = await prisma.user.findUnique({
        where: { id: session.user.id },
        select: { companyName: true, name: true }
    });

    const vendorName = user?.companyName || user?.name || "Vendor";

    return (
        <VendorSocketProvider userId={session.user.id}>
            <IndustrialLayoutWrapper vendorName={vendorName}>
                {children}
            </IndustrialLayoutWrapper>
        </VendorSocketProvider>
    );
}
