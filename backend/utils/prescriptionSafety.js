const { decryptList } = require("./fieldCrypto");

const normalize = (value = "") => String(value).toLowerCase().replace(/[^a-z0-9 ]/g, " ").replace(/\s+/g, " ").trim();

const getJson = async (url) => {
  const response = await fetch(url, { signal: AbortSignal.timeout(5000) });
  if (!response.ok) throw new Error("Lookup unavailable");
  return response.json();
};

// Only medicine names are sent to RxNav. Never send prescription text or patient details.
const lookupMedicine = async (name) => {
  const query = String(name || "").trim();
  if (!/^[a-zA-Z][a-zA-Z0-9 ()/-]{1,79}$/.test(query)) return { status: "unverified" };
  try {
    // RxNorm often indexes the US generic name. Preserve the original name in the UI.
    const alias = /^paracetamol$/i.test(query) ? "acetaminophen" : query;
    const withoutForm = alias.replace(/^(?:tab(?:let)?|cap(?:sule)?|syrup|inj(?:ection)?)\.?\s+/i, "")
      .replace(/\s+\d+(?:\.\d+)?\s*(?:mg|mcg|ml|g|iu)\b.*$/i, "").trim();
    const terms = [...new Set([alias, withoutForm, /^paracetamol$/i.test(withoutForm) ? "acetaminophen" : withoutForm])];
    let concepts = [];
    for (const term of terms) {
      if (!term) continue;
      const url = new URL("https://rxnav.nlm.nih.gov/REST/rxcui.json");
      url.searchParams.set("name", term);
      url.searchParams.set("search", "2");
      const data = await getJson(url);
      const ids = (data.idGroup?.rxnormId || []).filter((id) => /^\d+$/.test(id)).slice(0, 3);
      if (!ids.length) continue;
      concepts = await Promise.all(ids.map(async (rxcui) => {
        const result = await getJson(`https://rxnav.nlm.nih.gov/REST/rxcui/${rxcui}/properties.json`);
        return { rxcui, name: result.properties?.name || term, tty: result.properties?.tty };
      }));
      break;
    }
    const ingredients = new Set();
    if (concepts.length === 1) {
      if (["IN", "PIN"].includes(concepts[0].tty)) ingredients.add(concepts[0].name);
      else try {
        const related = await getJson(`https://rxnav.nlm.nih.gov/REST/rxcui/${concepts[0].rxcui}/related.json?tty=IN+PIN`);
        for (const group of related.relatedGroup?.conceptGroup || []) {
          for (const item of group.conceptProperties || []) if (item.name) ingredients.add(item.name);
        }
      } catch { /* Name lookup succeeded even if ingredient lookup failed. */ }
    }
    return concepts.length
      ? { status: "name found", matches: concepts.slice(0, 3).map(({ name, rxcui }) => ({ name, rxcui })), ingredients: [...ingredients] }
      : { status: "not found" };
  } catch {
    return { status: "lookup unavailable" };
  }
};

const getLabelReview = async (ingredient) => {
  if (!/^[a-zA-Z][a-zA-Z -]{1,70}$/.test(ingredient)) return null;
  try {
    const url = new URL("https://api.fda.gov/drug/label.json");
    url.searchParams.set("search", `openfda.generic_name.exact:"${ingredient}"`);
    url.searchParams.set("limit", "1");
    const data = await getJson(url);
    const label = data.results?.[0];
    if (!label) return null;
    return { ingredient, id: label.id, interactionText: (label.drug_interactions || []).join(" "),
      warningAvailable: Boolean(label.warnings?.length || label.boxed_warning?.length) };
  } catch { return null; }
};

const addSafetyChecks = async (analysis, profile, allowLookup = false) => {
  const allergies = decryptList(profile?.allergies || []);
  const current = decryptList(profile?.currentMedications || []);
  const seen = new Set();
  const warnings = [];
  const seenIngredients = new Set();
  const labels = new Map();
  const currentIngredients = new Set();
  if (allowLookup && profile) {
    // Restrict external queries to short medicine-name entries from the authorized profile.
    const lookups = await Promise.all(current.slice(0, 20)
      .filter((medication) => /^[a-zA-Z][a-zA-Z -]{1,60}$/.test(medication)).map(lookupMedicine));
    for (const lookup of lookups) {
      for (const ingredient of lookup.ingredients || []) currentIngredients.add(normalize(ingredient));
    }
  }
  const medicines = await Promise.all((analysis.medicines || []).slice(0, 20).map(async (medicine) => {
    const name = normalize(medicine.name);
    const lookup = allowLookup ? await lookupMedicine(medicine.name) : { status: "lookup not enabled" };
    // Exact textual matches only. A negative match cannot rule out an allergy or interaction.
    const ingredientNames = [name, ...(lookup.ingredients || []).map(normalize)];
    for (const ingredient of lookup.ingredients || []) {
      const key = normalize(ingredient);
      if (currentIngredients.has(key)) warnings.push(`Possible duplicate with a current medicine containing ${ingredient}. Confirm with a pharmacist.`);
      if (seenIngredients.has(key)) warnings.push(`Possible duplicate active ingredient: ${ingredient}. Confirm with a pharmacist.`);
      seenIngredients.add(key);
      if (!labels.has(key)) labels.set(key, getLabelReview(ingredient));
    }
    for (const allergy of allergies) {
      const term = normalize(allergy);
      if (term && ingredientNames.some((item) => (` ${item} `).includes(` ${term} `))) {
        warnings.push(`Possible allergy match for ${medicine.name}: ${allergy}. Confirm with a pharmacist before taking it.`);
      }
    }
    if (seen.has(name)) warnings.push(`Possible duplicate medicine: ${medicine.name}. Confirm with a pharmacist.`);
    seen.add(name);
    for (const medication of current) {
      const term = normalize(medication);
      if (term && ingredientNames.some((item) => item === term)) warnings.push(`Possible duplicate with current medicine ${medication}. Confirm with a pharmacist.`);
    }
    return { ...medicine, lookup, confidence: lookup.status === "name found" ? "Name found in RxNorm; prescription still needs confirmation" : "Needs confirmation" };
  }));
  const labelResults = (await Promise.all(labels.values())).filter(Boolean);
  for (const label of labelResults) {
    const text = ` ${normalize(label.interactionText)} `;
    for (const other of new Set([...seenIngredients, ...currentIngredients])) {
      if (other !== normalize(label.ingredient) && text.includes(` ${other} `)) {
        warnings.push(`An FDA label for ${label.ingredient} mentions ${other} in its interaction section. Ask a pharmacist to assess relevance.`);
      }
    }
  }
  return { ...analysis, medicines, safetyWarnings: [...new Set([...warnings, ...(analysis.safetyWarnings || [])])],
    labelReviews: labelResults.map(({ ingredient, id, warningAvailable }) => ({ ingredient, id, warningAvailable })),
    profileChecked: Boolean(profile), safetyCheckNote: "Name matching is limited and cannot rule out allergies, duplicate ingredients or drug interactions. A pharmacist should review all medicines." };
};

module.exports = { addSafetyChecks, lookupMedicine };
