const FIELD_LABELS = {
  fullName: 'Full name',
  email: 'Email address',
  mobile: 'Mobile number',
  password: 'Password',
  newPassword: 'New password',
  identifier: 'Email or mobile',
  organizationName: 'Organization name',
  registrationNumber: 'Registration number',
  location: 'Location',
  description: 'Description',
  addressLine: 'Address',
  city: 'City',
  state: 'State',
  pincode: 'Pincode',
  amountInr: 'Donation amount',
  ngoId: 'Selected NGO',
  pickerId: 'Selected picker',
  pickupDate: 'Pickup date',
  pickupTimeSlot: 'Pickup time slot',
  latitude: 'Latitude',
  longitude: 'Longitude',
  upiId: 'UPI ID',
  title: 'Title',
  beneficiarySummary: 'Beneficiary summary',
  story: 'Incident story',
  goalAmountInr: 'Goal amount',
};

function formatFieldName(rawPath) {
  if (!rawPath) return 'Input';
  if (FIELD_LABELS[rawPath]) return FIELD_LABELS[rawPath];
  const last = String(rawPath).split('.').pop() || rawPath;
  if (FIELD_LABELS[last]) return FIELD_LABELS[last];
  return last
    .replace(/([A-Z])/g, ' $1')
    .replace(/_/g, ' ')
    .replace(/^\w/, (c) => c.toUpperCase())
    .trim();
}

export function errorHandler(err, _req, res, _next) {
  if (err?.type === 'entity.parse.failed' || (err instanceof SyntaxError && err?.status === 400)) {
    return res.status(400).json({
      statusCode: 400,
      message: 'Malformed JSON payload. Please check your request format.',
    });
  }

  if (err?.code === 11000) {
    const duplicateKey = Object.keys(err?.keyPattern || err?.keyValue || {})[0];
    const label = duplicateKey ? formatFieldName(duplicateKey) : 'Value';
    return res.status(409).json({
      statusCode: 409,
      message: `${label} already exists. Please use a different ${label.toLowerCase()}.`,
      ...(duplicateKey ? { fieldErrors: { [duplicateKey]: `${label} is already registered.` } } : {}),
    });
  }

  if (err?.name === 'CastError') {
    return res.status(400).json({
      statusCode: 400,
      message: 'Invalid identifier format.',
    });
  }

  if (err?.name === 'ValidationError' && err?.errors) {
    const fieldErrors = {};
    for (const [key, val] of Object.entries(err.errors)) {
      fieldErrors[key] = val?.message || 'Invalid value.';
    }
    const firstKey = Object.keys(fieldErrors)[0];
    return res.status(400).json({
      statusCode: 400,
      message: firstKey
        ? `${formatFieldName(firstKey)}: ${fieldErrors[firstKey]}`
        : 'Validation failed. Please review highlighted fields.',
      fieldErrors,
    });
  }

  if (err?.name === 'ZodError') {
    const fieldErrors = {};
    const formattedIssues = (err.issues || []).map((issue) => {
      const pathKey = issue.path?.length ? issue.path.join('.') : 'form';
      const label = formatFieldName(pathKey);
      const cleanMessage = issue.message || 'Invalid value.';
      const combined = pathKey === 'form' ? cleanMessage : `${label}: ${cleanMessage}`;
      if (!fieldErrors[pathKey]) {
        fieldErrors[pathKey] = cleanMessage;
      }
      return { field: pathKey, label, message: cleanMessage, display: combined };
    });
    return res.status(400).json({
      statusCode: 400,
      message: formattedIssues[0]?.display ?? 'Validation failed. Please review your form entries.',
      fieldErrors,
      issues: formattedIssues,
    });
  }

  if (err?.name === 'MulterError') {
    const msg =
      err.code === 'LIMIT_FILE_SIZE'
        ? 'Uploaded file exceeds the maximum allowed size (5 MB).'
        : err.message || 'File upload failed.';
    return res.status(400).json({ statusCode: 400, message: msg });
  }

  const status = err?.statusCode || err?.status || 500;
  return res.status(status).json({
    statusCode: status,
    message: err?.message || 'Internal server error.',
  });
}
