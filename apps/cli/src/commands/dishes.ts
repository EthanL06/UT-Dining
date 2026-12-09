import {
  type DishRenameCandidate,
  dishLinkMessage,
  type LinkedDish,
  linkedLine,
  normalizeDishName,
  renameNewLine,
  renameOldLine,
  renameScoreLine,
  toDishLinkResult,
} from '@ut-dining/core';
import {
  arg,
  type Command,
  type Context,
  check,
  checkMaybe,
  commit,
  type Plan,
  required,
} from '../context.ts';
import { CliError, table } from '../output.ts';

type Dish = { id: number; key: string; name: string; linked_to: number | null };

const findDish = async (ctx: Context, query: string): Promise<Dish> => {
  const trimmed = query.trim();
  const byId = /^\d+$/.test(trimmed);
  const request = ctx.db.from('dishes').select('id, key, name, linked_to');
  const rows = checkMaybe(
    await (byId
      ? request.eq('id', Number(trimmed))
      : request.eq('key', normalizeDishName(trimmed))
    ).limit(1),
  );
  const dish = rows?.[0];
  if (!dish) throw new CliError(`No dish matches "${trimmed}". Use its name or its id.`);
  return dish;
};

const candidates = async (ctx: Context): Promise<DishRenameCandidate[]> =>
  checkMaybe(await ctx.db.rpc('admin_dish_rename_candidates')) ?? [];

const linked = async (ctx: Context): Promise<LinkedDish[]> =>
  checkMaybe(await ctx.db.rpc('admin_linked_dishes')) ?? [];

type Rpc = PromiseLike<{ data: unknown; error: { message: string } | null }>;

const runAction = (
  ctx: Context,
  plan: Plan,
  call: () => Rpc,
  names: { dish: string; other?: string },
) =>
  commit(
    ctx,
    plan,
    async () => toDishLinkResult(check(await call())),
    (result) => (result ? dishLinkMessage(result, names) : ''),
  );

const linkDish = (ctx: Context, dish: Dish, target: Dish) =>
  runAction(
    ctx,
    {
      action: `show the score of ${target.name} for ${dish.name}`,
      before: dish.linked_to,
      after: target.id,
    },
    () => ctx.db.rpc('admin_link_dish', { p_dish_id: dish.id, p_to_dish_id: target.id }),
    { dish: dish.name, other: target.name },
  );

export const dishCommands: Command[] = [
  {
    path: ['dishes', 'renames'],
    summary: 'List possible renames: a new dish name that reuses the UT recipe of a rated dish',
    usage: 'dishes renames',
    details:
      'Only suggestions where the older dish has votes. Confirm one with `dishes link`, or hide it for good with `dishes dismiss`.',
    run: async (ctx) => {
      const rows = await candidates(ctx);
      ctx.out.result(rows, () =>
        table(
          rows.map((row) => ({
            id: row.dish_id,
            new_name: row.dish_name,
            served: renameNewLine(row),
            might_be: `${row.other_name} (${row.other_dish_id})`,
            before: renameOldLine(row),
            score: renameScoreLine(row),
            recipe: row.recipe,
          })),
        ),
      );
    },
  },
  {
    path: ['dishes', 'linked'],
    summary: 'List dish names that show another dish’s score',
    usage: 'dishes linked',
    run: async (ctx) => {
      const rows = await linked(ctx);
      ctx.out.result(rows, () =>
        table(
          rows.map((row) => ({
            id: row.dish_id,
            name: row.dish_name,
            shows_score_of: `${row.linked_to_name} (${row.linked_to})`,
            linked: linkedLine(row),
          })),
        ),
      );
    },
  },
  {
    path: ['dishes', 'link'],
    summary: 'Same Dish: a renamed dish keeps the older dish’s score',
    usage: 'dishes link <dish> --to <older dish>',
    details:
      'Each dish is a name or an id from `dishes renames`. Votes keep the name they were cast under, so `dishes unlink` undoes it. Scores stay per hall. The app shows the change after its next menu refresh.',
    examples: ['dishes link "Diced Chicken" --to "Diced Chicken Breast"'],
    options: { to: { type: 'string' } },
    write: true,
    run: async (ctx, args, opts) => {
      const dish = await findDish(ctx, arg(args, 0, 'dish'));
      const target = await findDish(ctx, required(opts, 'to'));
      await linkDish(ctx, dish, target);
    },
  },
  {
    path: ['dishes', 'unlink'],
    summary: 'Undo a link: the dish gets its own score again',
    usage: 'dishes unlink <dish>',
    write: true,
    run: async (ctx, args) => {
      const dish = await findDish(ctx, arg(args, 0, 'dish'));
      if (dish.linked_to === null) throw new CliError(`${dish.name} isn't linked.`);
      await runAction(
        ctx,
        { action: `unlink ${dish.name}`, before: dish.linked_to, after: null },
        () => ctx.db.rpc('admin_unlink_dish', { p_dish_id: dish.id }),
        { dish: dish.name },
      );
    },
  },
  {
    path: ['dishes', 'dismiss'],
    summary: 'Different Dish: hide a rename suggestion for good',
    usage: 'dishes dismiss <dish> --from <older dish>',
    options: { from: { type: 'string' } },
    write: true,
    run: async (ctx, args, opts) => {
      const dish = await findDish(ctx, arg(args, 0, 'dish'));
      const other = await findDish(ctx, required(opts, 'from'));
      await runAction(
        ctx,
        { action: `stop suggesting ${dish.name} as a rename of ${other.name}` },
        () =>
          ctx.db.rpc('admin_dismiss_dish_rename', {
            p_dish_id: dish.id,
            p_other_dish_id: other.id,
          }),
        { dish: dish.name, other: other.name },
      );
    },
  },
];
