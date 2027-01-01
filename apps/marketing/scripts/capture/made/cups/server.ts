export default {
  schema: ["CREATE TABLE days (day TEXT PRIMARY KEY, cups INTEGER NOT NULL)"],
  actions: {
    set_cups: {
      description: "How many cups there were on a day",
      input: { day: { type: "string" }, cups: { type: "number" } },
      run({ day, cups }: { day: string; cups: number }, { db }: any) {
        db.run("INSERT INTO days (day, cups) VALUES (?, ?) ON CONFLICT (day) DO UPDATE SET cups = excluded.cups", [day, cups]);
      },
    },
    days: {
      description: "Every day with cups, the oldest first",
      input: {},
      run(_: object, { db }: any) {
        return db.all("SELECT day, cups FROM days ORDER BY day");
      },
    },
  },
};
