import vzdyzeleneKry from "../src/data/plants/vzdyzelene_kry.js";
import popinaveRastliny from "../src/data/plants/popinave_rastliny.js";
import buriny from "../src/data/plants/buriny.js";
import ihlicnany from "../src/data/plants/ihlicnany.js";
import opadaveStromy from "../src/data/plants/opadave_stromy.js";
import opadaveKry from "../src/data/plants/opadave_kry.js";
import crepKvetOkrasneListom from "../src/data/plants/crep_kvet_okrasne_listom.js";
import crepKvetOkrasneKvetom from "../src/data/plants/crep_kvet_okrasne_kvetom.js";
import trvalky from "../src/data/plants/trvalky.js";
import letnicky from "../src/data/plants/letnicky.js";
import dvojrocky from "../src/data/plants/dvojrocky.js";
import cibuloviny from "../src/data/plants/cibuloviny.js";
import bylinky from "../src/data/plants/bylinky.js";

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
    ...crepKvetOkrasneKvetom,
    ...trvalky,
    ...letnicky,
    ...dvojrocky,
    ...cibuloviny,
    ...bylinky
  ];

  res.status(200).json({ plants: allPlants });
}