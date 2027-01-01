import { BREWS } from "./brew";

export const routes = {
  "/health": () => new Response("warm"),
  "/brews": () => Response.json(BREWS),
  "/coffee": () => new Response("Coffee is not available", { status: 200 }),
};
