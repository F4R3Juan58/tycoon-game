import Dexie from "dexie";

export const db = new Dexie("TycoonDB");

db.version(1).stores({
  progreso: "id, dinero, produccion, compras",
});
