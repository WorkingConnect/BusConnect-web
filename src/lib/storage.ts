import { validateUploadFile } from '@/lib/validate-upload';

const API_BASE = process.env.NEXT_PUBLIC_API_BASE_URL ?? 'http://localhost:3000/api';

/**
 * Uploads go browser -> R2 directly (not proxied through BusConnect-api's
 * own request handling), same "server never sees the bytes" shape the old
 * direct-to-Supabase-Storage uploads had — just a presigned PUT URL instead
 * of RLS-gated Storage credentials. The server always derives the path's
 * `${userId}/` prefix from the caller's own access token (see
 * UploadsController), never from a client-supplied value, closing off the
 * one thing the old RLS "own folder" policy actually checked.
 *
 * Paths for single-image entities (logo, avatar, id document, pilot photo,
 * route/offer/bus photos) are stable rather than timestamped, so a
 * re-upload overwrites the previous object in place instead of leaving it
 * behind. Public-URL callers get a `?v=` cache-buster appended so
 * browsers/CDNs don't keep serving the pre-overwrite bytes under the
 * now-unchanged URL.
 *
 * Every upload's content-type comes from validateUploadFile (sniffed from
 * the file's actual bytes), not the browser-reported `file.type`.
 */

function withCacheBuster(url: string): string {
  return `${url}?v=${Date.now()}`;
}

type UploadBucket =
  | 'operator-logos'
  | 'operator-documents'
  | 'bus-images'
  | 'pilot-photos'
  | 'route-images'
  | 'passenger-photos'
  | 'bus-hire-photos'
  | 'offer-images'
  | 'payout-slips';

async function uploadViaPresign(
  accessToken: string,
  bucket: UploadBucket,
  path: string,
  file: File,
  contentType: string,
): Promise<{ path: string; publicUrl: string }> {
  const res = await fetch(`${API_BASE}/uploads/presign`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${accessToken}` },
    body: JSON.stringify({ bucket, path, contentType }),
  });
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body.message ?? `Could not get an upload URL (${res.status}).`);
  }
  const { uploadUrl, path: finalPath, publicUrl } = await res.json();

  const putRes = await fetch(uploadUrl, {
    method: 'PUT',
    headers: { 'Content-Type': contentType },
    body: file,
  });
  if (!putRes.ok) throw new Error(`Upload failed (${putRes.status}).`);

  return { path: finalPath, publicUrl };
}

export async function uploadOperatorLogo(accessToken: string, file: File): Promise<string> {
  const contentType = await validateUploadFile(file);
  const { publicUrl } = await uploadViaPresign(accessToken, 'operator-logos', 'logo', file, contentType);
  return withCacheBuster(publicUrl);
}

/** Private bucket — returns a storage PATH (not a public URL); viewed later via a signed URL. */
export async function uploadOperatorIdDocument(accessToken: string, file: File): Promise<string> {
  const contentType = await validateUploadFile(file, { allowPdf: true });
  const { path } = await uploadViaPresign(accessToken, 'operator-documents', 'id-document', file, contentType);
  return path;
}

/**
 * Public bucket — bus registration photos (front/side/interior/seat-layout).
 * `busId` is only known once the bus exists, so registration (no id yet)
 * still gets a one-off path; every later edit passes it so a re-upload
 * overwrites that bus's own slot instead of piling up a new object each time.
 */
export async function uploadBusImage(accessToken: string, file: File, kind: string, busId?: string): Promise<string> {
  const contentType = await validateUploadFile(file);
  const subPath = busId ? `bus/${busId}/${kind}` : `${kind}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  const { publicUrl } = await uploadViaPresign(accessToken, 'bus-images', subPath, file, contentType);
  return withCacheBuster(publicUrl);
}

/**
 * Private bucket — pilot profile photo; returns a storage PATH, viewed later
 * via a signed URL. `pilotId` is unknown at registration (no id yet); pass
 * it on later edits so a re-upload overwrites in place.
 */
export async function uploadPilotPhoto(accessToken: string, file: File, pilotId?: string): Promise<string> {
  const contentType = await validateUploadFile(file);
  const subPath = pilotId ? `pilot/${pilotId}/photo` : `photo-${Date.now()}`;
  const { path } = await uploadViaPresign(accessToken, 'pilot-photos', subPath, file, contentType);
  return path;
}

/**
 * Private bucket — payout transfer slip (admin-only; the server enforces
 * this via UploadsController#presign's assertAdmin check). Keyed by trip so
 * each trip's slip is easy to find. Returns a storage PATH; viewed later via
 * a signed URL from BusConnect-api. Deliberately left timestamped, unlike
 * the helpers above — a payout can be reopened and re-slipped
 * (admin.service.ts reopenPayout()), and each slip is a financial record
 * worth keeping distinct rather than overwritten.
 */
export async function uploadPayoutSlip(accessToken: string, tripId: string, file: File): Promise<string> {
  const contentType = await validateUploadFile(file, { allowPdf: true });
  const ext = file.name.split('.').pop() ?? 'jpg';
  const subPath = `${tripId}/slip-${Date.now()}.${ext}`;
  const { path } = await uploadViaPresign(accessToken, 'payout-slips', subPath, file, contentType);
  return path;
}

/** Public bucket — a passenger's own profile photo. */
export async function uploadPassengerPhoto(accessToken: string, file: File): Promise<string> {
  const contentType = await validateUploadFile(file);
  const { publicUrl } = await uploadViaPresign(accessToken, 'passenger-photos', 'avatar', file, contentType);
  return withCacheBuster(publicUrl);
}

/**
 * Public bucket — admin-uploaded route photo, shown on passenger-facing
 * route cards. `routeCardId` is unknown until the route card exists — same
 * create-vs-edit split as uploadBusImage.
 */
export async function uploadRouteImage(accessToken: string, file: File, routeCardId?: string): Promise<string> {
  const contentType = await validateUploadFile(file);
  const subPath = routeCardId
    ? `route/${routeCardId}`
    : `route-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  const { publicUrl } = await uploadViaPresign(accessToken, 'route-images', subPath, file, contentType);
  return withCacheBuster(publicUrl);
}

/**
 * Public bucket, folder-per-uploader — the uploader's own uid, not the
 * listing's poster, so this works whether a passenger or an admin (editing
 * the listing) is the one uploading. Unlike every other helper here, each
 * photo is one of several in a listing's gallery rather than a single slot
 * being replaced, so it deliberately keeps a unique path per upload —
 * removing one from the gallery must go through deleteHireListingPhoto
 * below instead of relying on overwrite.
 */
export async function uploadHireListingPhoto(accessToken: string, file: File): Promise<string> {
  const contentType = await validateUploadFile(file);
  const ext = file.name.split('.').pop() ?? 'jpg';
  const subPath = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}.${ext}`;
  const { publicUrl } = await uploadViaPresign(accessToken, 'bus-hire-photos', subPath, file, contentType);
  return publicUrl;
}

/**
 * Public bucket — admin-uploaded offer artwork (e.g. a bank/operator logo),
 * shown on the promo card. `offerId` is unknown until the offer exists —
 * same create-vs-edit split as uploadBusImage.
 */
export async function uploadOfferImage(accessToken: string, file: File, offerId?: string): Promise<string> {
  const contentType = await validateUploadFile(file);
  const subPath = offerId
    ? `offer/${offerId}`
    : `offer-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  const { publicUrl } = await uploadViaPresign(accessToken, 'offer-images', subPath, file, contentType);
  return withCacheBuster(publicUrl);
}

/**
 * Removes one hire-listing photo from storage given its public URL (as
 * returned by uploadHireListingPhoto / stored in listing.images) — recovers
 * the object path from the URL itself, since that's all callers have on
 * hand. Best-effort: swallow failures so a storage hiccup never blocks
 * removing the photo from the listing's own `images` array.
 */
export async function deleteHireListingPhoto(accessToken: string, url: string): Promise<void> {
  const marker = '/bus-hire-photos/';
  const idx = url.indexOf(marker);
  if (idx === -1) return;
  const path = decodeURIComponent(url.slice(idx + marker.length).split('?')[0]);
  try {
    await fetch(`${API_BASE}/uploads?bucket=bus-hire-photos&path=${encodeURIComponent(path)}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${accessToken}` },
    });
  } catch {
    // best-effort
  }
}
