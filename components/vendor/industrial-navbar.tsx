"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Search, Bell, HelpCircle, Menu, CheckCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useVendorSocket } from "@/components/vendor/vendor-socket-provider";
import { cn } from "@/lib/utils";

export const IndustrialNavbar = ({
    onMenuClick,
    vendorName
}: {
    onMenuClick: () => void;
    vendorName: string;
}) => {
    const router = useRouter();
    const { notifications, unreadCount, markAsRead, markAllAsRead } = useVendorSocket();
    const [isNotifOpen, setIsNotifOpen] = useState(false);

    const handleNotificationClick = (jobId: string) => {
        markAsRead(jobId);
        setIsNotifOpen(false);
        router.push("/vendor/jobs");
    };
    return (
        <header className="h-16 bg-white border-b border-slate-200 flex items-center justify-between px-8 sticky top-0 z-[40]">
            <div className="flex items-center gap-6 flex-1 max-w-2xl">
                {/* Mobile Menu Toggle */}
                <Button
                    variant="ghost"
                    size="icon"
                    onClick={onMenuClick}
                    className="lg:hidden border border-slate-200 bg-white rounded-lg hover:bg-slate-100 transition-all h-10 w-10"
                >
                    <Menu className="h-5 w-5 text-slate-700" />
                </Button>

                {/* Search Bar */}
                <div className="relative flex-1 hidden md:block group">
                    <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400 group-focus-within:text-slate-900 transition-colors" />
                    <Input
                        placeholder="Search orders, bids, RFQs..."
                        className="pl-10 h-10 border border-slate-200 rounded-lg bg-slate-50 focus-visible:ring-1 focus-visible:ring-slate-900 focus-visible:bg-white transition-all text-sm placeholder:text-slate-400 font-normal"
                    />
                </div>
            </div>

            <div className="flex items-center gap-4">
                <div className="flex items-center gap-1 relative">
                    <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => setIsNotifOpen((prev) => !prev)}
                        className="h-9 w-9 text-slate-600 hover:bg-slate-100 rounded-lg relative"
                        aria-label="Notifications"
                    >
                        <Bell className="h-5 w-5" />
                        {unreadCount > 0 && (
                            <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 bg-emerald-600 text-white text-[10px] font-bold rounded-full flex items-center justify-center">
                                {unreadCount > 9 ? "9+" : unreadCount}
                            </span>
                        )}
                    </Button>

                    {isNotifOpen && (
                        <div className="absolute right-0 top-12 w-80 rounded-xl border border-slate-200 bg-white shadow-lg z-50 overflow-hidden">
                            <div className="flex items-center justify-between px-4 py-3 border-b border-slate-100">
                                <span className="text-xs font-semibold uppercase tracking-wider text-slate-700">
                                    Job Notifications
                                </span>
                                {unreadCount > 0 && (
                                    <button
                                        type="button"
                                        onClick={markAllAsRead}
                                        className="text-xs text-emerald-700 hover:text-emerald-800 font-medium flex items-center gap-1"
                                    >
                                        <CheckCheck className="h-3.5 w-3.5" />
                                        Mark all read
                                    </button>
                                )}
                            </div>
                            <div className="max-h-72 overflow-y-auto divide-y divide-slate-100">
                                {notifications.length === 0 ? (
                                    <div className="px-4 py-6 text-center text-xs text-slate-500">
                                        No new notifications yet.
                                    </div>
                                ) : (
                                    notifications.map((notif) => (
                                        <button
                                            key={notif.jobId}
                                            type="button"
                                            onClick={() => handleNotificationClick(notif.jobId)}
                                            className={cn(
                                                "w-full text-left px-4 py-3 hover:bg-slate-50 transition-colors flex items-start justify-between gap-2",
                                                !notif.read && "bg-emerald-50/50"
                                            )}
                                        >
                                            <div>
                                                <div className="text-sm font-medium text-slate-900">
                                                    {notif.title || "New RFQ Posted"}
                                                </div>
                                                <div className="text-xs font-mono text-slate-500 mt-0.5">
                                                    {notif.jobId}
                                                </div>
                                            </div>
                                            {!notif.read && (
                                                <span className="h-2 w-2 rounded-full bg-emerald-600 mt-1.5 shrink-0" />
                                            )}
                                        </button>
                                    ))
                                )}
                            </div>
                        </div>
                    )}

                    <Button variant="ghost" size="icon" className="h-9 w-9 text-slate-600 hover:bg-slate-100 rounded-lg">
                        <HelpCircle className="h-5 w-5" />
                    </Button>
                </div>

                <div className="h-8 w-px bg-slate-200 hidden sm:block" />

                <div className="flex items-center gap-3 group cursor-pointer">
                    <div className="flex flex-col items-end hidden sm:flex">
                        <span className="text-sm font-semibold text-slate-900 leading-tight">{vendorName}</span>
                        <span className="text-xs font-medium text-slate-500">Verified Vendor</span>
                    </div>
                    <div className="h-10 w-10 border border-slate-200 bg-slate-100 rounded-full overflow-hidden transition-all">
                        <img
                            src="https://api.dicebear.com/7.x/avataaars/svg?seed=SteelForge"
                            alt="Profile"
                            className="h-full w-full object-cover"
                        />
                    </div>
                </div>
            </div>
        </header>
    );
};
