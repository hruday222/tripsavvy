/**
 * Adapter for the Travel Advisor (RapidAPI) v2 list responses.
 * v2 returns UI-presentation JSON (cards inside `sections`), not plain records, and it carries NO coordinates,
 * so places parsed here have lat/lng = null and cannot be pinned on the map.
 */

export function cardToPlace(card) {
  const id = card?.cardLink?.route?.typedParams?.contentId ?? card?.saveId?.id;
  const rawTitle = card?.cardTitle?.string;
  if (!id || !rawTitle) return null;

  // primaryInfo looks like "$$ - $$$ • Bar • Cafe • Gluten free options"
  const info = (card.primaryInfo?.text ?? '').split('•').map((s) => s.trim()).filter(Boolean);
  const price = info.length > 0 && info[0].startsWith('$') ? info.shift() : null;

  const template = card.cardPhoto?.sizes?.urlTemplate;

  return {
    id: String(id),
    name: rawTitle.replace(/^\d+\.\s*/, '').trim(), // titles come numbered: "1. Name"
    lat: null,
    lng: null,
    rating: Number(card.bubbleRating?.rating) || 0,
    reviews: Number((card.bubbleRating?.numberReviews?.string ?? '').replace(/\D/g, '')) || 0, // "(1,513)"
    price,
    ranking: null,
    photo: template ? template.replace('{width}', '480').replace('{height}', '360') : null,
    address: null,
    phone: null,
    cuisines: info,
    webUrl: null,
    website: null,
  };
}

export function parseListV2(json) {
  const root = json?.data?.AppPresentation_queryAppListV2?.[0];
  if (!root) throw new Error('Unexpected response from the places API.');
  return (root.sections ?? []).map((s) => s.listSingleCardContent).filter(Boolean).map(cardToPlace).filter(Boolean);
}
