// Adapter for the Travel Advisor v2 list endpoints (restaurants / hotels / attractions v2 list).
// v2 returns a UI-presentation tree (sections -> cards), not plain records, and carries NO coordinates.

const DYNAMIC_PHOTO = { width: 600, height: 400 };

function photoUrl(card) {
  const tpl = card.cardPhoto?.sizes?.urlTemplate;
  return tpl ? tpl.replace('{width}', DYNAMIC_PHOTO.width).replace('{height}', DYNAMIC_PHOTO.height) : null;
}

/** "(1,513)" -> 1513 */
function parseCount(text) {
  const n = Number(String(text ?? '').replace(/[^\d]/g, ''));
  return Number.isFinite(n) ? n : 0;
}

/** "$$ - $$$ • Bar • Cafe" -> { price: "$$ - $$$", tags: ["Bar", "Cafe"] } */
function parsePrimaryInfo(text) {
  const parts = String(text ?? '').split('•').map((p) => p.trim()).filter(Boolean);
  const priceIdx = parts.findIndex((p) => /^[$€£¥₹]/.test(p));
  const price = priceIdx >= 0 ? parts.splice(priceIdx, 1)[0] : null;
  return { price, tags: parts };
}

export function normalizeV2Card(card) {
  const id = card?.saveId?.id ?? card?.cardLink?.route?.typedParams?.contentId;
  const title = card?.cardTitle?.string;
  if (!id || !title) return null;

  const { price, tags } = parsePrimaryInfo(card.primaryInfo?.text);
  return {
    id: String(id),
    name: title.replace(/^\d+\.\s*/, '').trim(), // titles come numbered: "1. Feast"
    lat: null, // v2 list responses contain no coordinates
    lng: null,
    rating: Number(card.bubbleRating?.rating) || 0,
    reviews: parseCount(card.bubbleRating?.numberReviews?.string),
    price,
    ranking: card.secondaryInfo?.text || null,
    photo: photoUrl(card),
    address: null,
    phone: null,
    cuisines: tags.slice(0, 4),
    webUrl: null,
    website: null,
  };
}

/** Pull place cards out of a v2 list response. Throws if the payload isn't the expected shape. */
export function parseV2List(json) {
  const root = json?.data?.AppPresentation_queryAppListV2?.[0];
  if (!root) throw new Error('Unexpected response from the places API.');
  return (root.sections ?? []).map((s) => normalizeV2Card(s.listSingleCardContent)).filter(Boolean);
}
