// Rastlina môže patriť do viacerých kategórií:
// category = hlavná kategória, alsoIn = ďalšie kategórie, kde sa tiež ukáže.
// battleCategory (len pre hru) = za ktorú kategóriu rastlina bojuje vo Výprave.
export function isInCategory(plant, category) {
  return plant.category === category || Boolean(plant.alsoIn?.includes(category));
}

export function isInAnyCategory(plant, categories) {
  return categories.some((category) => isInCategory(plant, category));
}
