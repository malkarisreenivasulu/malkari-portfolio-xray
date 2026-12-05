import { mkdirSync, writeFileSync } from "node:fs";
import { demoDataset, scenarios } from "../demo/data.js";
import { datasetJSON, toCSV } from "../dist/malkari-portfolio.js";
mkdirSync("examples", { recursive: true });
for (const scenario of scenarios)
  writeFileSync(
    `examples/${scenario.id}.json`,
    datasetJSON(demoDataset(scenario.id)) + "\n",
  );
const data = demoDataset();
for (const kind of ["positions", "fundHoldings", "valuations", "cashFlows"])
  writeFileSync(`examples/${kind}.csv`, toCSV(kind, data[kind]) + "\r\n");
console.log("Generated synthetic examples from demo/data.js.");
