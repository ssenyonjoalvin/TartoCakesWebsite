/** Helpers for the card that WhatsApp and social apps show for a link. */

const CLOUDINARY_UPLOAD = /^(https:\/\/res\.cloudinary\.com\/[^/]+\/image\/upload\/)(v\d+\/.+)$/;

/**
 * Admin photos can be 5 MB, which preview tools may skip. Cloudinary can
 * resize through the URL, so ask it for a JPEG of at most 1200px. The photo
 * isn't cropped: cakes are tall, and a wide crop would cut them off.
 */
export function previewImage(url: string) {
  return url.replace(CLOUDINARY_UPLOAD, "$1c_limit,w_1200,h_1200,q_auto,f_jpg/$2");
}

/** Title and photo for a comparison, or null when there is nothing to compare. */
export function comparisonPreview(cakes: { name: string; image: string }[]) {
  if (cakes.length < 2) return null;
  const cover = cakes.find((cake) => cake.image);
  return {
    title: cakes.map((cake) => cake.name).join(" vs "),
    image: cover ? { url: previewImage(cover.image), alt: cover.name } : null,
  };
}
