import Link from "next/link";
import { redirect } from "next/navigation";
import QRCode from "qrcode";
import { createClient } from "@/lib/supabase/server";
import { listMyBookings, type MyBooking } from "@/lib/api";
import { TicketsList, type TicketBooking } from "./tickets-list";

export default async function TicketsPage() {
  const supabase = await createClient();
  const {
    data: { session },
  } = await supabase.auth.getSession();

  if (!session) {
    redirect("/login?next=/tickets");
  }

  // Unpaid bookings (pending/reserved_unpaid) never surface here — a booking
  // only belongs in "my tickets" once it's confirmed or explicitly cancelled.
  // hidden_by_passenger excludes cancelled/refunded bookings the passenger
  // has removed from their list (see TicketsList's delete action). Arrived+
  // boarded bookings are no longer auto-hidden (see reviews feature) — they
  // stay visible as trip history with a "Rate this trip" prompt.
  const rows: MyBooking[] = await listMyBookings(session.access_token).catch(() => []);

  // Pre-render the QR (the signed Ed25519 token itself, so a conductor's
  // scanner verifies authenticity fully offline) for confirmed bookings.
  const bookings: TicketBooking[] = await Promise.all(
    rows.map(async (b) => {
      const ticket = b.tickets?.[0];
      const qrDataUrl =
        b.status === "confirmed" && ticket?.qr_signature
          ? await QRCode.toDataURL(ticket.qr_signature, {
              width: 320,
              margin: 1,
              color: { dark: "#0b1b3f", light: "#ffffff" },
            })
          : null;
      return {
        id: b.id,
        code: b.id.slice(0, 6).toUpperCase(),
        seats: b.seats,
        amount: Number(b.amount),
        refundedSeats: b.refunded_seats ?? [],
        refundedAmount: Number(b.refunded_amount ?? 0),
        status: b.status,
        createdAt: b.created_at,
        departAt: b.trip?.depart_at ?? null,
        routeName: b.trip?.route?.name ?? null,
        operatorName: b.trip?.bus?.operator?.name ?? "Trip",
        operatorLogo: b.trip?.bus?.operator?.logo_url ?? null,
        busType: b.trip?.bus?.bus_type?.name ?? null,
        busClass: b.trip?.bus?.bus_type?.class ?? null,
        regNo: b.trip?.bus?.reg_no ?? null,
        qrDataUrl,
        ticketStatus: ticket?.status ?? null,
        tripId: b.trip?.id ?? null,
        tripStatus: b.trip?.status ?? null,
      };
    }),
  );

  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-12 sm:px-6 lg:px-8 lg:py-16">
      <div>
        <h1 className="font-heading text-3xl font-bold tracking-tight sm:text-4xl">My tickets</h1>
        <p className="ui mt-2 text-sm text-slate-500 dark:text-zinc-400">Your bookings &amp; QR codes for boarding</p>
      </div>

      {bookings.length === 0 ? (
        <div className="card mt-10 p-12 text-center">
          <p className="text-slate-600 dark:text-zinc-400">You haven&apos;t booked any trips yet.</p>
          <Link href="/" className="btn-primary mt-4">
            Search buses
          </Link>
        </div>
      ) : (
        <TicketsList bookings={bookings} />
      )}
    </div>
  );
}
