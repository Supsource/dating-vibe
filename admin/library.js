import { categories } from "../utils/onboarding.ts";

export function registerLibrary(app, db, storage) {
  const query = async (sql, args = []) =>
    (await db.transaction((tx) => tx.query(sql, args))).rows;
  app.get("/memes", async () =>
    query(
      "select id,caption,tags,removed,edits from giggle.memes where asset is not null order by id desc",
    ),
  );
  app.get("/memes/:id/image", async (req, res) => {
    const [row] = await query(
      "select asset from giggle.memes where id=$1 and asset is not null",
      [req.params.id],
    );
    if (!row) return res.code(404).send({ error: "Upload unavailable." });
    return res.redirect(await storage.url(row.asset, 240));
  });
  app.route({
    method: ["PATCH", "DELETE", "PUT"],
    url: "/memes/:id",
    handler: async (req, res) => {
      const { tags, edits } = req.body ?? {};
      const edit = req.method === "PATCH";
      if (
        !Number.isSafeInteger(edits) ||
        !/^\d{1,9}$/.test(req.params.id) ||
        (edit &&
          (!Array.isArray(tags) ||
            tags.length !== 2 ||
            tags[0] === tags[1] ||
            !tags.every((t) => categories.includes(t))))
      )
        return res
          .code(400)
          .send({ error: "Choose two different categories." });
      const [row] = await query(
        `update giggle.memes set ${edit ? "tags" : "removed"}=$1,edits=edits+1 where id=$2 and edits=$3 and asset is not null returning id,caption,tags,removed,edits`,
        [edit ? tags : req.method === "DELETE", req.params.id, edits],
      );
      if (!row)
        return res
          .code(409)
          .send({
            error: "This upload changed. Close and reopen it to try again.",
          });
      return row;
    },
  });
}
