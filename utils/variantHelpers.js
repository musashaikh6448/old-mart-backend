const normalizeText = (value) => String(value ?? "").trim();

export const cleanVariantAttributes = (rawAttributes) => {
  if (!rawAttributes || typeof rawAttributes !== "object" || Array.isArray(rawAttributes)) {
    return {};
  }
  const cleaned = {};
  for (const [key, val] of Object.entries(rawAttributes)) {
    const cleanKey = normalizeText(key);
    const cleanVal = normalizeText(val);
    if (cleanKey && cleanVal) {
      cleaned[cleanKey] = cleanVal;
    }
  }
  return cleaned;
};

export const buildVariantLabel = (rawLabel, attributes = {}, fallbackIndex = 0) => {
  const trimmed = normalizeText(rawLabel);
  if (trimmed) return trimmed;
  const attrValues = Object.values(attributes).filter(Boolean);
  if (attrValues.length > 0) {
    return attrValues.join(" / ");
  }
  return `Option ${fallbackIndex + 1}`;
};

export const buildVariantId = (rawId, label, fallbackIndex = 0) => {
  const trimmed = normalizeText(rawId);
  if (trimmed) return trimmed;
  const slug = String(label || "")
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "");
  return slug ? `VAR_${slug}_${fallbackIndex + 1}` : `VAR_${fallbackIndex + 1}`;
};

export const normalizeVariant = (rawVariant = {}, index = 0, fallbackProduct = {}) => {
  const attributes = cleanVariantAttributes(rawVariant.attributes);
  const label = buildVariantLabel(rawVariant.label, attributes, index);
  const variantId = buildVariantId(rawVariant.variantId, label, index);

  const parsedPrice = Number(
    rawVariant.price ?? rawVariant.offerPrice ?? fallbackProduct.offerPrice ?? 0
  );
  const price = Number.isFinite(parsedPrice) && parsedPrice >= 0 ? parsedPrice : 0;

  const parsedMrp = Number(rawVariant.mrp ?? fallbackProduct.mrp ?? price);
  const mrp = Number.isFinite(parsedMrp) && parsedMrp >= price ? parsedMrp : price;

  const parsedStock = Number(rawVariant.stock ?? rawVariant.availableStockQty ?? 0);
  const stock = Number.isFinite(parsedStock) && parsedStock >= 0 ? Math.floor(parsedStock) : 0;

  const enabled =
    rawVariant.enabled !== false &&
    String(rawVariant.enabled ?? "true").toLowerCase().trim() !== "false";

  const sku = normalizeText(rawVariant.sku);

  return {
    variantId,
    label,
    attributes,
    price,
    mrp,
    stock,
    enabled,
    ...(sku ? { sku } : {}),
  };
};

export const parseVariantsInput = (rawVariants, fallbackProduct = {}) => {
  let list = rawVariants;
  if (typeof rawVariants === "string") {
    const trimmed = rawVariants.trim();
    if (!trimmed) return [];
    try {
      list = JSON.parse(trimmed);
    } catch {
      return [];
    }
  }

  if (!Array.isArray(list)) {
    return [];
  }

  const seenIds = new Set();
  const normalized = [];

  list.forEach((entry, idx) => {
    if (!entry || typeof entry !== "object") return;
    const norm = normalizeVariant(entry, idx, fallbackProduct);
    let uniqueId = norm.variantId;
    let suffix = 2;
    while (seenIds.has(uniqueId)) {
      uniqueId = `${norm.variantId}_${suffix}`;
      suffix += 1;
    }
    seenIds.add(uniqueId);
    normalized.push({ ...norm, variantId: uniqueId });
  });

  return normalized;
};

/**
 * Extracts perfume size (ml) decant pricing and optional sealed bottle variant
 * from the perfume's description when explicit variants aren't supplied yet.
 */
export const parsePerfumeVariantsFromDescription = (product = {}) => {
  const desc = normalizeText(product.description);
  if (!desc) return [];

  const bulkMatch = desc.match(/Bulk\s+volume\s+remaining:\s*(\d+(?:\.\d+)?)\s*ml/i);
  const bulkMl = bulkMatch
    ? Math.max(0, Number(bulkMatch[1]) || 0)
    : Math.max(0, Number(product.availableStockQty) || 0);

  const sealedStockMatch = desc.match(/Retail\s+sealed\s+stock:\s*(\d+)/i);
  const sealedStock = sealedStockMatch ? Math.max(0, Number(sealedStockMatch[1]) || 0) : 0;

  const sealedPriceMatch = desc.match(/Retail\s+sealed\s+price:\s*₹?\s*(\d+(?:\.\d+)?)/i);
  const sealedPrice = sealedPriceMatch
    ? Number(sealedPriceMatch[1]) || 0
    : Number(product.offerPrice) || 0;

  const decantSectionMatch = desc.match(/Decant\s+pricing:\s*([^\n.]*)/i);
  const variants = [];
  const seenLabels = new Set();

  if (decantSectionMatch && decantSectionMatch[1]) {
    const pairRegex = /(\d+(?:\.\d+)?)\s*ml\s*:\s*₹?\s*(\d+(?:\.\d+)?)/gi;
    let match;
    while ((match = pairRegex.exec(decantSectionMatch[1])) !== null) {
      const mlNum = Number(match[1]);
      const priceVal = Number(match[2]);
      if (!Number.isFinite(mlNum) || mlNum <= 0 || !Number.isFinite(priceVal) || priceVal < 0) {
        continue;
      }
      const sizeLabel = `${mlNum}ml`;
      if (seenLabels.has(sizeLabel)) continue;
      seenLabels.add(sizeLabel);

      const decantStock = bulkMl >= mlNum ? Math.floor(bulkMl / mlNum) : 0;
      variants.push({
        variantId: `VAR_${sizeLabel.toUpperCase()}`,
        label: sizeLabel,
        attributes: { size: sizeLabel },
        price: priceVal,
        mrp: priceVal,
        stock: decantStock,
        enabled: true,
      });
    }
  }

  if (sealedStock > 0 && sealedPrice > 0) {
    variants.push({
      variantId: "VAR_SEALED_BOTTLE",
      label: "Sealed Bottle",
      attributes: { size: "Sealed Bottle" },
      price: sealedPrice,
      mrp: Number(product.mrp) >= sealedPrice ? Number(product.mrp) : sealedPrice,
      stock: sealedStock,
      enabled: true,
    });
  }

  return variants;
};

export const getEnabledProductVariants = (product) => {
  if (!product || !Array.isArray(product.variants)) return [];
  return product.variants.filter((v) => v && v.enabled !== false);
};

export const resolveMatchingVariant = (product, { variantId, variantLabel } = {}) => {
  const allVariants = Array.isArray(product?.variants) ? product.variants : [];
  if (allVariants.length === 0) {
    return { hasVariants: false, variant: null };
  }

  const enabledVariants = allVariants.filter((v) => v && v.enabled !== false);
  const reqId = normalizeText(variantId);
  const reqLabel = normalizeText(variantLabel).toLowerCase();

  let matched = null;
  if (reqId) {
    matched = allVariants.find(
      (v) =>
        normalizeText(v.variantId) === reqId ||
        (v._id && String(v._id) === reqId)
    );
  } else if (reqLabel) {
    matched = allVariants.find((v) => normalizeText(v.label).toLowerCase() === reqLabel);
  }

  return {
    hasVariants: enabledVariants.length > 0,
    variant: matched || null,
  };
};
