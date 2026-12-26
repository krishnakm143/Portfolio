import {notFound} from "./http.js";
import {flag, line, number, oneOf, parse, price, z} from "./validate.js";

const fields = {
  name: line(60, "Plan ka naam likhein."),
  unit: oneOf(["month", "day"], "Mahina ya din chunein."),
  count: number(1, 730, "1 se 730 tak likhein."),
  price,
  active: flag
};
const newPlan = z.object({...fields, active: flag.default(true)});
const changes = z.object(fields).partial();
const COLUMNS = "id, name, unit, count, price, active";

export async function listPlans(ctx) {
  const {rows} = await ctx.db.query(`select ${COLUMNS} from plans order by active desc, unit, count, price, id`);
  return {plans: rows};
}

export async function addPlan(ctx) {
  const values = parse(newPlan, ctx.body);
  const {rows: [plan]} = await ctx.db.query(
    `insert into plans (name, unit, count, price, active) values ($1, $2, $3, $4, $5) returning ${COLUMNS}`,
    [values.name, values.unit, values.count, values.price, values.active]
  );
  return {plan};
}

export async function changePlan(ctx) {
  const values = parse(changes, ctx.body);
  const {rows: [plan]} = await ctx.db.query(
    `update plans set name = coalesce($2, name), unit = coalesce($3, unit), count = coalesce($4, count),
       price = coalesce($5, price), active = coalesce($6, active) where id = $1 returning ${COLUMNS}`,
    [ctx.params.id, values.name ?? null, values.unit ?? null, values.count ?? null, values.price ?? null, values.active ?? null]
  );
  if (!plan) throw notFound("Yeh plan nahi mila.");
  return {plan};
}
