export function serializeUpload(fileDoc) {
  if (!fileDoc || typeof fileDoc !== 'object' || !fileDoc._id) return null;
  const id = fileDoc._id.toString();
  return {
    id,
    evidenceType: fileDoc.evidenceType || 'ITEM_PHOTO',
    originalFilename: fileDoc.originalFilename || 'photo',
    mimeType: fileDoc.mimeType || 'image/jpeg',
    url: `/api/v1/uploads/${id}`,
    createdAt: fileDoc.createdAt,
  };
}

export function serializeDonation(doc) {
  const obj = typeof doc.toObject === 'function' ? doc.toObject() : { ...doc };
  const files = (obj.evidenceFileIds || []).map(serializeUpload).filter(Boolean);
  const itemPhotos = files.filter((f) => f.evidenceType === 'ITEM_PHOTO');
  const pickupProofPhotos = files.filter((f) => f.evidenceType === 'PICKUP_PROOF');
  const deliveryProofPhotos = files.filter((f) => f.evidenceType === 'DELIVERY_PROOF');
  const distributionProofPhotos = files.filter((f) => f.evidenceType === 'DISTRIBUTION_PROOF');

  const activeAssignment =
    (obj.assignments || []).find((a) => !['CANCELLED', 'FAILED'].includes(a.status)) ||
    (obj.assignments || [])[obj.assignments.length - 1] ||
    null;

  return {
    ...obj,
    id: obj._id?.toString?.() ?? obj.id,
    evidenceFiles: files,
    itemPhotos,
    pickupProofPhotos,
    deliveryProofPhotos,
    distributionProofPhotos,
    photoUrls: itemPhotos.map((p) => p.url),
    activeAssignment,
  };
}
