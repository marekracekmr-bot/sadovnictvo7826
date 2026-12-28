import vzdyzeleneKry from "../src/data/plants/vzdyzelene_kry.js";
import popinaveRastliny from "../src/data/plants/popinave_rastliny.js";
import buriny from "../src/data/plants/buriny.js";
import ihlicnany from "../src/data/plants/ihlicnany.js";
import opadaveStromy from "../src/data/plants/opadave_stromy.js";
import opadaveKry from "../src/data/plants/opadave_kry.js";
import crepKvetOkrasneListom from "../src/data/plants/crep_kvet_okrasne_listom.js";
import crepKvetOkrasneKvetom from "../src/data/plants/crep_kvet_okrasne_kvetom.js";

export default function handler(req, res) {
  res.setHeader("Access-Control-Allow-Origin", "*");

  const allPlants = [
    ...vzdyzeleneKry,
    ...popinaveRastliny,
    ...buriny,
    ...ihlicnany,
    ...opadaveStromy,
    ...opadaveKry,
    ...crepKvetOkrasneListom,
    ...crepKvetOkrasneKvetom
  ];

  res.status(200).json({ plants: allPlants });
}