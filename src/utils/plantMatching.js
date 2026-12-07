// =========================================
// POMOCNÉ FUNKCIE PRE KATEGÓRIE A DRUHY
// =========================================

/**
 * Rozparsuje kategórie z DB hodnoty (môže byť jedna kategória alebo zoznam oddelený čiarkou).
 */
export function parseCategories(categoryValue) {
  if (!categoryValue) {
    return [];
  }

  if (Array.isArray(categoryValue)) {
    return categoryValue.filter(Boolean);
  }

  return String(categoryValue)
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);
}

/**
 * Normalizuje latinský názov na tokeny bez hybridného znaku "×" / "x" a bez kultivaru v úvodzovkách.
 */
function getLatinTokens(latinName) {
  if (!latinName) {
    return [];
  }

  const withoutCultivar = String(latinName)
    .replace(/['"][^'"]*['"]/g, " ")
    .trim();

  return withoutCultivar
    .split(/\s+/)
    .map((token) => token.trim().toLowerCase())
    .filter((token) => token && token !== "×" && token !== "x");
}

/**
 * Vráti rod rastliny (prvé slovo latinského názvu, napr. "acer").
 */
export function getPlantGenus(plant) {
  const tokens = getLatinTokens(plant?.latin);
  return tokens[0] || "";
}

/**
 * Vráti druh rastliny (prvé dve slová latinského názvu, napr. "acer platanoides").
 */
export function getPlantSpecies(plant) {
  const tokens = getLatinTokens(plant?.latin);
  if (tokens.length >= 2) {
    return `${tokens[0]} ${tokens[1]}`;
  }
  return tokens[0] || "";
}

function shuffleArray(items) {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

/**
 * Vyberie možnosti odpovede pre zadanú rastlinu s prioritou:
 * 1. Rovnaký druh (napr. všetky Acer platanoides)
 * 2. Rovnaký rod (napr. iný Acer)
 * 3. Iná rastlina z vybraných kategórií
 */
export function pickSmartOptions(correctPlant, pool, totalOptions = 4) {
  if (!correctPlant) {
    return [];
  }

  const neededWrong = Math.max(0, totalOptions - 1);
  const candidates = (pool || []).filter(
    (plant) => String(plant.id) !== String(correctPlant.id)
  );

  const targetSpecies = getPlantSpecies(correctPlant);
  const targetGenus = getPlantGenus(correctPlant);

  const sameSpecies = [];
  const sameGenus = [];
  const others = [];

  for (const plant of candidates) {
    const species = getPlantSpecies(plant);
    const genus = getPlantGenus(plant);

    if (targetSpecies && species === targetSpecies) {
      sameSpecies.push(plant);
    } else if (targetGenus && genus === targetGenus) {
      sameGenus.push(plant);
    } else {
      others.push(plant);
    }
  }

  const pickedWrong = [
    ...shuffleArray(sameSpecies),
    ...shuffleArray(sameGenus),
    ...shuffleArray(others)
  ].slice(0, neededWrong);

  return shuffleArray([correctPlant, ...pickedWrong]);
}
